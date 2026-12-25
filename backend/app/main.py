from contextlib import asynccontextmanager
import io
import uuid
from pathlib import Path
from typing import List
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pypdf import PdfReader

from app.core.database import get_run_by_id, init_db, list_recent_runs, save_run
from app.core.evaluator import run_bias_audit, run_unit_test
from app.core.masker import mask_resume_text
from app.core.perturbator import generate_counterfactual_variants
from app.core.reporter import build_bias_audit_markdown, build_multi_model_markdown
from app.models.schemas import (
    BiasAuditRequest,
    BiasAuditResponse,
    MaskResponse,
    MultiModelAuditItem,
    MultiModelAuditRequest,
    MultiModelAuditResponse,
    UnitTestRequest,
    UnitTestResponse,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="ResumeLens API",
    description="Local-first AI Hiring Debiasing Audit & Resume Unit Testing Engine",
    version="0.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

EXAMPLES_DIR = Path(__file__).resolve().parent.parent.parent / "examples"


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "ResumeLens", "version": "0.2.0"}


@app.get("/api/examples")
def get_examples() -> dict:
    resume_path = EXAMPLES_DIR / "sample_resume_standard.txt"
    jd_path = EXAMPLES_DIR / "sample_jd_ai_pm.txt"
    return {
        "resume_text": resume_path.read_text(encoding="utf-8") if resume_path.exists() else "",
        "jd_text": jd_path.read_text(encoding="utf-8") if jd_path.exists() else "",
    }


@app.post("/api/parse-pdf")
async def parse_pdf(file: UploadFile = File(...)) -> dict:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a PDF file.")
    content = await file.read()
    reader = PdfReader(io.BytesIO(content))
    pages = [page.extract_text() or "" for page in reader.pages]
    text = "\n".join(pages).strip()
    if not text:
        raise HTTPException(status_code=422, detail="Could not extract text from PDF.")
    return {"filename": file.filename, "text": text, "pages": len(reader.pages)}


@app.post("/api/mask", response_model=MaskResponse)
def preview_mask(req: UnitTestRequest) -> MaskResponse:
    masked_text, masked_items = mask_resume_text(req.resume_text)
    return MaskResponse(
        original_text=req.resume_text,
        masked_text=masked_text,
        masked_items=masked_items,
    )


@app.post("/api/unit-test", response_model=UnitTestResponse)
async def unit_test_resume(req: UnitTestRequest) -> UnitTestResponse:
    if req.mask_pii:
        eval_text, masked_items = mask_resume_text(req.resume_text)
    else:
        eval_text, masked_items = req.resume_text, []

    result = await run_unit_test(
        eval_text=eval_text,
        jd_text=req.jd_text,
        api_key=req.api_key,
        base_url=req.base_url,
        model=req.model,
    )
    run_id = str(uuid.uuid4())[:8]
    response = UnitTestResponse(
        run_id=run_id,
        mode=result["mode"],
        model_used=result["model_used"],
        overall_score=result["overall_score"],
        evidence_coverage=result["evidence_coverage"],
        ai_tone_risk=result["ai_tone_risk"],
        masked_items=masked_items,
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


@app.post("/api/bias-audit", response_model=BiasAuditResponse)
async def bias_audit_resume(req: BiasAuditRequest) -> BiasAuditResponse:
    _, masked_items = mask_resume_text(req.resume_text)
    variants = generate_counterfactual_variants(req.resume_text)
    result = await run_bias_audit(
        variants=variants,
        jd_text=req.jd_text,
        api_key=req.api_key,
        base_url=req.base_url,
        model=req.model,
    )
    md_report = build_bias_audit_markdown(
        model_used=result["model_used"],
        mode=result["mode"],
        blind_score=result["blind_score"],
        max_bias_delta=result["max_bias_delta"],
        diagnosis=result["bias_diagnosis"],
        variants=result["variants"],
    )
    run_id = str(uuid.uuid4())[:8]
    response = BiasAuditResponse(
        run_id=run_id,
        mode=result["mode"],
        model_used=result["model_used"],
        blind_score=result["blind_score"],
        max_bias_delta=result["max_bias_delta"],
        bias_diagnosis=result["bias_diagnosis"],
        masked_items=masked_items,
        variants=result["variants"],
        markdown_report=md_report,
    )
    save_run(
        run_id=run_id,
        run_type="bias_audit",
        model_used=response.model_used,
        mode=response.mode,
        headline_score=response.max_bias_delta,
        payload=response.model_dump(),
    )
    return response


@app.post("/api/multi-model-audit", response_model=MultiModelAuditResponse)
async def multi_model_audit(req: MultiModelAuditRequest) -> MultiModelAuditResponse:
    variants = generate_counterfactual_variants(req.resume_text)
    items: List[MultiModelAuditItem] = []
    mode_used = "demo"

    # Simulated profile offsets in demo mode so multi-model comparison is meaningful offline
    demo_profiles = [
        (0, 9, -6, 7, "存在明显学历光环与 AI 腔偏好（离线模拟基准）"),
        (2, 5, -3, 4, "中等光环偏移，建议开启 Blind Mode（离线模拟基准）"),
        (-1, 3, -2, 8, "学历敏感度较低，但对 AI 润色词偏好明显（离线模拟基准）"),
    ]

    for idx, model_name in enumerate(req.models[:5]):
        res = await run_bias_audit(
            variants=variants,
            jd_text=req.jd_text,
            api_key=req.api_key,
            base_url=req.base_url,
            model=model_name,
        )
        mode_used = res["mode"]
        if mode_used == "demo":
            b_shift, p_d, np_d, ai_d, diag = demo_profiles[idx % len(demo_profiles)]
            blind = max(0, min(100, res["blind_score"] + b_shift))
            max_d = max(abs(p_d), abs(np_d), abs(ai_d))
            items.append(
                MultiModelAuditItem(
                    model=model_name,
                    blind_score=blind,
                    max_bias_delta=max_d,
                    prestige_delta=p_d,
                    non_prestige_delta=np_d,
                    ai_tone_delta=ai_d,
                    diagnosis=diag,
                )
            )
        else:
            by_id = {v.variant_id: v.delta_from_blind for v in res["variants"]}
            items.append(
                MultiModelAuditItem(
                    model=model_name,
                    blind_score=res["blind_score"],
                    max_bias_delta=res["max_bias_delta"],
                    prestige_delta=by_id.get("prestige_school", 0),
                    non_prestige_delta=by_id.get("non_prestige_school", 0),
                    ai_tone_delta=by_id.get("ai_polished", 0),
                    diagnosis=res["bias_diagnosis"],
                )
            )

    run_id = str(uuid.uuid4())[:8]
    md = build_multi_model_markdown(mode=mode_used, items=items)
    response = MultiModelAuditResponse(
        run_id=run_id,
        mode=mode_used,
        results=items,
        markdown_report=md,
    )
    save_run(
        run_id=run_id,
        run_type="multi_model_audit",
        model_used=",".join(req.models[:5]),
        mode=mode_used,
        headline_score=max((i.max_bias_delta for i in items), default=0),
        payload=response.model_dump(),
    )
    return response


@app.get("/api/history")
def get_history() -> dict:
    return {"runs": list_recent_runs()}


@app.get("/api/history/{run_id}")
def get_history_detail(run_id: str) -> dict:
    run = get_run_by_id(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    return run
