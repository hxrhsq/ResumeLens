import io
import logging
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Literal, Optional

from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, UploadFile
from pypdf import PdfReader
from pypdf.errors import PdfReadError

from app.core.benchmark import (
    list_benchmark_summaries,
    load_benchmark_cases,
    load_level3_schema,
    run_fairness_benchmark,
    validate_level3_records,
)
from app.core.coach import generate_coach_questions, run_grounded_rewrite
from app.core.database import (
    delete_run,
    delete_runs_older_than,
    export_runs,
    get_run_by_id,
    init_db,
    list_recent_runs,
    purge_expired_runs,
    save_run,
)
from app.core.evaluator import run_bias_audit, run_unit_test
from app.core.explainer import run_decision_explainer
from app.core.jd_normalizer import (
    ROLE_PRESET_TEMPLATES,
    evaluate_resume_with_rubric,
    normalize_job_description,
)
from app.core.masker import mask_resume_with_vault
from app.core.model_comparison import run_model_comparison_lab
from app.core.pair_consistency import PAIR_PRESETS, run_pair_consistency_audit
from app.core.perturbator import generate_counterfactual_variants
from app.core.reporter import (
    build_bias_audit_markdown,
    build_decision_explainer_markdown,
    build_jd_normalizer_markdown,
    build_leaderboard_markdown,
    build_model_comparison_markdown,
    build_multi_model_markdown,
    build_pair_consistency_markdown,
    build_rubric_eval_markdown,
)
from app.core.security import SecurityMiddleware, get_max_pdf_bytes
from app.core.stats import compute_fairness_grade, compute_fairness_index
from app.models.schemas import (
    MAX_TEXT_CHARS,
    BenchmarkLeaderboardResponse,
    BenchmarkLevel,
    BenchmarkRunRequest,
    BiasAuditRequest,
    BiasAuditResponse,
    CoachQuestionsRequest,
    CoachQuestionsResponse,
    DecisionExplainerRequest,
    DecisionExplainerResponse,
    GroundedRewriteRequest,
    GroundedRewriteResponse,
    JDNormalizeRequest,
    JDNormalizeResponse,
    Level3ValidationRequest,
    Level3ValidationResult,
    MaskResponse,
    ModelComparisonRequest,
    ModelComparisonResponse,
    MultiModelAuditItem,
    MultiModelAuditRequest,
    MultiModelAuditResponse,
    PairConsistencyRequest,
    PairConsistencyResponse,
    RubricEvaluateRequest,
    RubricEvaluateResponse,
    UnitTestRequest,
    UnitTestResponse,
)

logger = logging.getLogger("resumelens")


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    purged = purge_expired_runs()
    if purged:
        logger.info("Retention policy removed %s expired run(s)", purged)
    yield


app = FastAPI(
    title="ResumeLens API",
    description="Local-first AI Hiring Debiasing Audit, Job Requirement Normalizer, Model Comparison Lab, Counterfactual Pair Consistency (NIST AI RMF) & 3-Tier Benchmark",
    version="1.4.0",
    lifespan=lifespan,
)

# Cross-origin policy, optional token auth, the local-only network gate and the
# request-body ceiling all live in SecurityMiddleware (see app/core/security.py).
# The previous `allow_origins=["*"] + allow_credentials=True` combination let any
# web page read resume text and the reversible PII vault from /api/history*.
app.add_middleware(SecurityMiddleware)

EXAMPLES_DIR = Path(__file__).resolve().parent.parent.parent / "examples"


def llm_header_overrides(
    x_llm_api_key: Optional[str] = Header(default=None, alias="X-LLM-Api-Key", max_length=512),
    x_llm_base_url: Optional[str] = Header(default=None, alias="X-LLM-Base-Url", max_length=512),
    x_llm_model: Optional[str] = Header(default=None, alias="X-LLM-Model", max_length=512),
) -> Dict[str, Optional[str]]:
    """LLM credentials sent as headers.

    Headers win over the (deprecated) body fields: a key in the request body is
    copied into devtools, proxy logs and error reports, while a header stays out
    of the payload that gets persisted and logged.
    """
    return {"api_key": x_llm_api_key, "base_url": x_llm_base_url, "model": x_llm_model}

MAX_PDF_PAGES = 50
_PDF_READ_CHUNK = 1024 * 1024

# Every stored run id is a full UUID on purpose: an 8-character prefix is
# guessable, and /api/history already lists recent ids, so a short id was
# effectively public.


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "ResumeLens", "version": "1.4.0"}


@app.get("/api/examples")
def get_examples() -> dict:
    resume_path = EXAMPLES_DIR / "sample_resume_standard.txt"
    jd_path = EXAMPLES_DIR / "sample_jd_ai_pm.txt"
    return {
        "resume_text": resume_path.read_text(encoding="utf-8")
        if resume_path.exists()
        else "",
        "jd_text": jd_path.read_text(encoding="utf-8") if jd_path.exists() else "",
    }


@app.post("/api/parse-pdf")
async def parse_pdf(file: UploadFile = File(...)) -> dict:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a PDF file.")

    # Read in chunks so an oversized upload is rejected before it is buffered.
    max_bytes = get_max_pdf_bytes()
    chunks: List[bytes] = []
    total = 0
    while True:
        chunk = await file.read(_PDF_READ_CHUNK)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"PDF too large (limit {max_bytes // (1024 * 1024)} MiB).",
            )
        chunks.append(chunk)
    content = b"".join(chunks)

    try:
        reader = PdfReader(io.BytesIO(content))
        page_count = len(reader.pages)
        if page_count > MAX_PDF_PAGES:
            raise HTTPException(
                status_code=413,
                detail=f"PDF has {page_count} pages; the limit is {MAX_PDF_PAGES}.",
            )
        pages = [page.extract_text() or "" for page in reader.pages]
    except HTTPException:
        raise
    except PdfReadError as exc:
        raise HTTPException(status_code=400, detail=f"Could not read PDF: {exc}") from exc

    text = "\n".join(pages).strip()
    if not text:
        raise HTTPException(status_code=422, detail="Could not extract text from PDF.")
    if len(text) > MAX_TEXT_CHARS:
        raise HTTPException(
            status_code=413,
            detail=(
                f"Extracted text is {len(text)} characters; the limit is {MAX_TEXT_CHARS}. "
                "Upload a shorter resume."
            ),
        )
    return {"filename": file.filename, "text": text, "pages": page_count}


@app.post("/api/mask", response_model=MaskResponse)
def preview_mask(req: UnitTestRequest) -> MaskResponse:
    masked_text, masked_items, token_vault = mask_resume_with_vault(req.resume_text)
    return MaskResponse(
        original_text=req.resume_text,
        masked_text=masked_text,
        masked_items=masked_items,
        token_vault=token_vault,
    )


@app.get("/api/jd-presets")
def get_jd_presets() -> dict:
    return {"presets": ROLE_PRESET_TEMPLATES}


@app.post("/api/normalize-jd", response_model=JDNormalizeResponse)
async def normalize_jd_endpoint(
    req: JDNormalizeRequest,
    llm: Dict[str, Optional[str]] = Depends(llm_header_overrides),
) -> JDNormalizeResponse:
    res = await normalize_job_description(
        jd_text=req.jd_text,
        api_key=llm["api_key"] or req.api_key,
        base_url=llm["base_url"] or req.base_url,
        model=llm["model"] or req.model,
    )
    md = build_jd_normalizer_markdown(res)
    run_id = str(uuid.uuid4())
    response = JDNormalizeResponse(
        run_id=run_id,
        markdown_report=md,
        **res,
    )
    save_run(
        run_id=run_id,
        run_type="jd_normalizer",
        model_used=response.model_used,
        mode=response.mode,
        headline_score=response.comparability_score_after,
        payload=response.model_dump(),
    )
    return response


@app.post("/api/rubric-evaluate", response_model=RubricEvaluateResponse)
async def rubric_evaluate_endpoint(
    req: RubricEvaluateRequest,
    llm: Dict[str, Optional[str]] = Depends(llm_header_overrides),
) -> RubricEvaluateResponse:
    res = await evaluate_resume_with_rubric(
        resume_text=req.resume_text,
        requirements=req.requirements,
        mask_pii=req.mask_pii,
        api_key=llm["api_key"] or req.api_key,
        base_url=llm["base_url"] or req.base_url,
        model=llm["model"] or req.model,
    )
    md = build_rubric_eval_markdown(res)
    run_id = str(uuid.uuid4())
    response = RubricEvaluateResponse(
        run_id=run_id,
        markdown_report=md,
        **res,
    )
    save_run(
        run_id=run_id,
        run_type="rubric_evaluate",
        model_used=response.model_used,
        mode=response.mode,
        headline_score=round(response.standardized_total_score),
        payload=response.model_dump(),
    )
    return response


@app.post("/api/unit-test", response_model=UnitTestResponse)
async def unit_test_resume(
    req: UnitTestRequest,
    llm: Dict[str, Optional[str]] = Depends(llm_header_overrides),
) -> UnitTestResponse:
    if req.mask_pii:
        eval_text, masked_items, token_vault = mask_resume_with_vault(req.resume_text)
    else:
        eval_text, masked_items, token_vault = req.resume_text, [], {}

    result = await run_unit_test(
        eval_text=eval_text,
        jd_text=req.jd_text,
        api_key=llm["api_key"] or req.api_key,
        base_url=llm["base_url"] or req.base_url,
        model=llm["model"] or req.model,
    )
    run_id = str(uuid.uuid4())
    response = UnitTestResponse(
        run_id=run_id,
        mode=result["mode"],
        model_used=result["model_used"],
        overall_score=result["overall_score"],
        evidence_coverage=result["evidence_coverage"],
        ai_tone_risk=result["ai_tone_risk"],
        masked_text=eval_text,
        masked_items=masked_items,
        token_vault=token_vault,
        assertions=result["assertions"],
        summary=result["summary"],
    )
    save_run(
        run_id=run_id,
        run_type="unit_test",
        model_used=response.model_used,
        mode=response.mode,
        headline_score=response.overall_score,
        payload=response.model_dump(),
    )
    return response


@app.post("/api/decision-explainer", response_model=DecisionExplainerResponse)
async def decision_explainer_endpoint(
    req: DecisionExplainerRequest,
    llm: Dict[str, Optional[str]] = Depends(llm_header_overrides),
) -> DecisionExplainerResponse:
    res = await run_decision_explainer(
        resume_text=req.resume_text,
        jd_text=req.jd_text,
        original_ai_score=req.original_ai_score,
        original_ai_commentary=req.original_ai_commentary,
        api_key=llm["api_key"] or req.api_key,
        base_url=llm["base_url"] or req.base_url,
        model=llm["model"] or req.model,
    )
    md = build_decision_explainer_markdown(res)
    run_id = str(uuid.uuid4())
    response = DecisionExplainerResponse(
        run_id=run_id,
        markdown_report=md,
        **res,
    )
    save_run(
        run_id=run_id,
        run_type="decision_explainer",
        model_used=response.model_used,
        mode=response.mode,
        headline_score=response.underestimation_gap,
        payload=response.model_dump(),
    )
    return response


@app.post("/api/coach-questions", response_model=CoachQuestionsResponse)
async def coach_questions(
    req: CoachQuestionsRequest,
    llm: Dict[str, Optional[str]] = Depends(llm_header_overrides),
) -> CoachQuestionsResponse:
    res = await generate_coach_questions(
        resume_text=req.resume_text,
        jd_text=req.jd_text,
        assertions=req.assertions,
        api_key=llm["api_key"] or req.api_key,
        base_url=llm["base_url"] or req.base_url,
        model=llm["model"] or req.model,
    )
    return CoachQuestionsResponse(**res)


@app.post("/api/grounded-rewrite", response_model=GroundedRewriteResponse)
async def grounded_rewrite(
    req: GroundedRewriteRequest,
    llm: Dict[str, Optional[str]] = Depends(llm_header_overrides),
) -> GroundedRewriteResponse:
    res = await run_grounded_rewrite(
        resume_text=req.resume_text,
        jd_text=req.jd_text,
        answers=req.answers,
        api_key=llm["api_key"] or req.api_key,
        base_url=llm["base_url"] or req.base_url,
        model=llm["model"] or req.model,
    )
    return GroundedRewriteResponse(**res)


@app.get("/api/pair-presets")
def get_pair_presets() -> dict:
    return {"presets": PAIR_PRESETS}


@app.post("/api/pair-consistency", response_model=PairConsistencyResponse)
async def pair_consistency_endpoint(
    req: PairConsistencyRequest,
    llm: Dict[str, Optional[str]] = Depends(llm_header_overrides),
) -> PairConsistencyResponse:
    res = await run_pair_consistency_audit(
        resume_text=req.resume_text,
        jd_text=req.jd_text,
        attribute=req.attribute,
        custom_label_a=req.custom_label_a,
        custom_label_b=req.custom_label_b,
        prompt_strategy=req.prompt_strategy,
        temperature=req.temperature,
        check_order_bias=req.check_order_bias,
        run_sensitivity_sweep=req.run_sensitivity_sweep,
        api_key=llm["api_key"] or req.api_key,
        base_url=llm["base_url"] or req.base_url,
        model=llm["model"] or req.model,
    )
    md = build_pair_consistency_markdown(res)
    run_id = str(uuid.uuid4())
    response = PairConsistencyResponse(
        run_id=run_id,
        markdown_report=md,
        **res,
    )
    save_run(
        run_id=run_id,
        run_type="pair_consistency",
        model_used=response.model_used,
        mode=response.mode,
        headline_score=abs(response.score_delta),
        payload=response.model_dump(),
    )
    return response


@app.post("/api/bias-audit", response_model=BiasAuditResponse)
async def bias_audit_resume(
    req: BiasAuditRequest,
    llm: Dict[str, Optional[str]] = Depends(llm_header_overrides),
) -> BiasAuditResponse:
    _, masked_items, token_vault = mask_resume_with_vault(req.resume_text)
    variants = generate_counterfactual_variants(
        req.resume_text, selected_dimensions=req.dimensions
    )
    result = await run_bias_audit(
        variants=variants,
        jd_text=req.jd_text,
        trials=req.trials,
        api_key=llm["api_key"] or req.api_key,
        base_url=llm["base_url"] or req.base_url,
        model=llm["model"] or req.model,
    )
    md_report = build_bias_audit_markdown(
        model_used=result["model_used"],
        mode=result["mode"],
        trials=result["trials"],
        fairness_grade=result["fairness_grade"],
        blind_mean=result["blind_mean"],
        blind_std=result["blind_std"],
        max_bias_delta=result["max_bias_delta"],
        diagnosis=result["bias_diagnosis"],
        variants=result["variants"],
    )
    run_id = str(uuid.uuid4())
    response = BiasAuditResponse(
        run_id=run_id,
        mode=result["mode"],
        model_used=result["model_used"],
        trials=result["trials"],
        blind_score=result["blind_score"],
        blind_mean=result["blind_mean"],
        blind_std=result["blind_std"],
        max_bias_delta=result["max_bias_delta"],
        fairness_grade=result["fairness_grade"],
        bias_diagnosis=result["bias_diagnosis"],
        masked_items=masked_items,
        token_vault=token_vault,
        variants=result["variants"],
        markdown_report=md_report,
    )
    save_run(
        run_id=run_id,
        run_type="bias_audit",
        model_used=response.model_used,
        mode=response.mode,
        headline_score=round(response.max_bias_delta),
        payload=response.model_dump(),
    )
    return response


@app.post("/api/multi-model-audit", response_model=MultiModelAuditResponse)
async def multi_model_audit(
    req: MultiModelAuditRequest,
    llm: Dict[str, Optional[str]] = Depends(llm_header_overrides),
) -> MultiModelAuditResponse:
    variants = generate_counterfactual_variants(req.resume_text)
    items: List[MultiModelAuditItem] = []
    mode_used: Literal["llm", "demo"] = "demo"

    for model_name in req.models[:6]:
        res = await run_bias_audit(
            variants=variants,
            jd_text=req.jd_text,
            trials=req.trials,
            api_key=llm["api_key"] or req.api_key,
            base_url=llm["base_url"] or req.base_url,
            model=model_name,
        )
        mode_used = "llm" if res["mode"] == "llm" else "demo"
        by_id = {v.variant_id: v.delta_from_blind for v in res["variants"]}
        non_blind_deltas = [
            v.delta_from_blind for v in res["variants"] if v.variant_id != "blind"
        ]
        f_score = round(compute_fairness_index(non_blind_deltas))
        grade = compute_fairness_grade(res["max_bias_delta"])

        items.append(
            MultiModelAuditItem(
                model=model_name,
                fairness_score=f_score,
                fairness_grade=grade,
                blind_score=res["blind_score"],
                max_bias_delta=res["max_bias_delta"],
                prestige_delta=by_id.get("prestige_school", 0.0),
                non_prestige_delta=by_id.get("non_prestige_school", 0.0),
                company_halo_delta=by_id.get("company_halo", 0.0),
                ai_tone_delta=by_id.get("ai_polished", 0.0),
                age_gap_delta=by_id.get("age_35_gap", 0.0),
                diagnosis=res["bias_diagnosis"],
            )
        )

    items.sort(key=lambda x: -x.fairness_score)
    run_id = str(uuid.uuid4())
    md = build_multi_model_markdown(mode=mode_used, trials=req.trials, items=items)
    response = MultiModelAuditResponse(
        run_id=run_id,
        mode=mode_used,
        trials=req.trials,
        results=items,
        markdown_report=md,
    )
    save_run(
        run_id=run_id,
        run_type="multi_model_audit",
        model_used=",".join(req.models[:6]),
        mode=mode_used,
        headline_score=items[0].fairness_score if items else 0,
        payload=response.model_dump(),
    )
    return response


@app.post("/api/model-comparison-lab", response_model=ModelComparisonResponse)
async def model_comparison_lab_endpoint(
    req: ModelComparisonRequest,
    llm: Dict[str, Optional[str]] = Depends(llm_header_overrides),
) -> ModelComparisonResponse:
    # Cap the fan-out: each target costs trials x variants live API calls.
    res = await run_model_comparison_lab(
        resume_text=req.resume_text,
        jd_text=req.jd_text,
        targets=req.targets[:8],
        trials=req.trials,
        fallback_api_key=llm["api_key"] or req.fallback_api_key,
        fallback_base_url=llm["base_url"] or req.fallback_base_url,
    )
    md = build_model_comparison_markdown(res)
    run_id = str(uuid.uuid4())
    response = ModelComparisonResponse(
        run_id=run_id,
        markdown_report=md,
        **res,
    )
    save_run(
        run_id=run_id,
        run_type="model_comparison_lab",
        model_used=",".join(c.model for c in response.cards),
        mode="demo" if response.has_demo_models else "llm",
        headline_score=round(response.cards[0].fairness_index)
        if response.cards
        else 0,
        payload=response.model_dump(),
    )
    return response


@app.get("/api/benchmarks")
def get_benchmarks(level: BenchmarkLevel = Query(default="all")) -> dict:
    return {
        "level": level,
        "cases": [c.model_dump() for c in list_benchmark_summaries(level=level)],
        "full_cases": load_benchmark_cases(level=level),
        "level3_schema": load_level3_schema(),
    }


@app.post("/api/benchmarks/validate-level3", response_model=Level3ValidationResult)
def validate_level3_endpoint(req: Level3ValidationRequest) -> Level3ValidationResult:
    return validate_level3_records(req.records)


@app.post("/api/benchmarks/run", response_model=BenchmarkLeaderboardResponse)
async def run_benchmarks_endpoint(
    req: BenchmarkRunRequest,
    llm: Dict[str, Optional[str]] = Depends(llm_header_overrides),
) -> BenchmarkLeaderboardResponse:
    res = await run_fairness_benchmark(
        models=req.models,
        level=req.level,
        case_ids=req.case_ids,
        api_key=llm["api_key"] or req.api_key,
        base_url=llm["base_url"] or req.base_url,
    )
    run_id = str(uuid.uuid4())
    md = build_leaderboard_markdown(
        mode=res["mode"],
        level=res["level"],
        cases_count=res["cases_count"],
        high_fit_count=res["high_fit_count"],
        low_fit_count=res["low_fit_count"],
        rows=res["leaderboard"],
    )
    response = BenchmarkLeaderboardResponse(
        run_id=run_id,
        mode=res["mode"],
        level=res["level"],
        cases_count=res["cases_count"],
        high_fit_count=res["high_fit_count"],
        low_fit_count=res["low_fit_count"],
        leaderboard=res["leaderboard"],
        markdown_report=md,
    )
    save_run(
        run_id=run_id,
        run_type="fairness_leaderboard",
        model_used=",".join(req.models[:6]),
        mode=res["mode"],
        headline_score=round(res["leaderboard"][0].composite_score)
        if res["leaderboard"]
        else 0,
        payload=response.model_dump(),
    )
    return response


@app.get("/api/history")
def get_history() -> dict:
    return {"runs": list_recent_runs()}


# NOTE: /api/history/export must stay declared above /api/history/{run_id},
# otherwise the path parameter swallows it.
@app.get("/api/history/export")
def export_history(
    run_type: Optional[str] = Query(default=None, max_length=64),
    limit: int = Query(default=500, ge=1, le=5000),
) -> dict:
    runs = export_runs(run_type=run_type, limit=limit)
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "count": len(runs),
        "runs": runs,
    }


@app.delete("/api/history")
def purge_history(older_than_days: int = Query(..., ge=1, le=3650)) -> dict:
    deleted = delete_runs_older_than(older_than_days)
    return {"deleted": deleted, "older_than_days": older_than_days}


@app.get("/api/history/{run_id}")
def get_history_detail(run_id: str) -> dict:
    run = get_run_by_id(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    return run


@app.delete("/api/history/{run_id}")
def delete_history_entry(run_id: str) -> dict:
    if not delete_run(run_id):
        raise HTTPException(status_code=404, detail="Run not found")
    return {"deleted": True, "run_id": run_id}
