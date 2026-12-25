import io
import uuid
from pathlib import Path
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pypdf import PdfReader

from app.core.database import init_db, list_recent_runs, save_run
from app.core.evaluator import run_bias_audit, run_unit_test
from app.core.masker import mask_resume_text
from app.core.perturbator import generate_counterfactual_variants
from app.models.schemas import (
    BiasAuditRequest,
    BiasAuditResponse,
    MaskResponse,
    UnitTestRequest,
    UnitTestResponse,
)

app = FastAPI(
    title="ResumeLens API",
    description="Local-first AI Hiring Debiasing Audit & Resume Unit Testing Engine",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

EXAMPLES_DIR = Path(__file__).resolve().parent.parent.parent / "examples"


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "ResumeLens"}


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


@app.get("/api/history")
def get_history() -> dict:
    return {"runs": list_recent_runs()}
