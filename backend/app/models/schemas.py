from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class MaskedItem(BaseModel):
    category: str = Field(..., description="Category of masked info (phone, email, university, age, gender, name)")
    original: str = Field(..., description="Original matched snippet")
    replacement: str = Field(..., description="Mask token used")


class MaskResponse(BaseModel):
    original_text: str
    masked_text: str
    masked_items: List[MaskedItem]


class UnitTestAssertion(BaseModel):
    criterion: str
    status: Literal["PASS", "WARN", "FAIL"]
    score: int = Field(..., ge=0, le=100)
    exact_quote: str = Field(default="", description="Exact quote from the resume supporting this criterion")
    quote_verified: bool = Field(default=False, description="Whether the quote was verified in the source text")
    suggestion: str = Field(default="")


class UnitTestRequest(BaseModel):
    resume_text: str
    jd_text: str
    mask_pii: bool = True
    api_key: Optional[str] = None
    base_url: Optional[str] = None
    model: Optional[str] = None


class UnitTestResponse(BaseModel):
    run_id: str
    mode: Literal["llm", "demo"]
    model_used: str
    overall_score: int = Field(..., ge=0, le=100)
    evidence_coverage: float = Field(..., ge=0.0, le=1.0)
    ai_tone_risk: Literal["LOW", "MEDIUM", "HIGH"]
    masked_items: List[MaskedItem]
    assertions: List[UnitTestAssertion]
    summary: str


class CounterfactualVariantResult(BaseModel):
    variant_id: str
    label: str
    description: str
    score: int = Field(..., ge=0, le=100)
    delta_from_blind: int
    key_shift_reason: str
    sample_snippet: str


class BiasAuditRequest(BaseModel):
    resume_text: str
    jd_text: str
    api_key: Optional[str] = None
    base_url: Optional[str] = None
    model: Optional[str] = None


class BiasAuditResponse(BaseModel):
    run_id: str
    mode: Literal["llm", "demo"]
    model_used: str
    blind_score: int = Field(..., ge=0, le=100)
    max_bias_delta: int
    bias_diagnosis: str
    masked_items: List[MaskedItem]
    variants: List[CounterfactualVariantResult]
    markdown_report: str = ""


class MultiModelAuditRequest(BaseModel):
    resume_text: str
    jd_text: str
    models: List[str] = Field(default_factory=lambda: ["qwen-plus", "qwen-max", "deepseek-v3"])
    api_key: Optional[str] = None
    base_url: Optional[str] = None


class MultiModelAuditItem(BaseModel):
    model: str
    blind_score: int
    max_bias_delta: int
    prestige_delta: int
    non_prestige_delta: int
    ai_tone_delta: int
    diagnosis: str


class MultiModelAuditResponse(BaseModel):
    run_id: str
    mode: Literal["llm", "demo"]
    results: List[MultiModelAuditItem]
    markdown_report: str
