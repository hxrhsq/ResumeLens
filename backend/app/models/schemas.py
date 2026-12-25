from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class MaskedItem(BaseModel):
    category: str = Field(
        ...,
        description="Category of masked info (name, phone, email, wechat, university, education_tier, employer_halo, age, gender, career_gap)",
    )
    original: str = Field(..., description="Original matched snippet")
    replacement: str = Field(..., description="Reversible mask token used")


class MaskResponse(BaseModel):
    original_text: str
    masked_text: str
    masked_items: List[MaskedItem]
    token_vault: Dict[str, str] = Field(
        default_factory=dict,
        description="Reversible token -> original value mapping stored locally",
    )


class UnitTestAssertion(BaseModel):
    criterion: str
    status: Literal["PASS", "WARN", "FAIL"]
    score: int = Field(..., ge=0, le=100)
    exact_quote: str = Field(
        default="", description="Exact quote from the resume supporting this criterion"
    )
    quote_verified: bool = Field(
        default=False, description="Whether the quote was verified in the source text"
    )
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
    masked_text: str = ""
    masked_items: List[MaskedItem]
    token_vault: Dict[str, str] = Field(default_factory=dict)
    assertions: List[UnitTestAssertion]
    summary: str


class CoachQuestion(BaseModel):
    id: str
    criterion: str
    missing_gap: str
    star_question: str
    placeholder_hint: str


class CoachQuestionsRequest(BaseModel):
    resume_text: str
    jd_text: str
    assertions: List[UnitTestAssertion]
    api_key: Optional[str] = None
    base_url: Optional[str] = None
    model: Optional[str] = None


class CoachQuestionsResponse(BaseModel):
    mode: Literal["llm", "demo"]
    questions: List[CoachQuestion]


class CoachAnswerItem(BaseModel):
    criterion: str
    question: str
    factual_answer: str


class GroundedRewriteRequest(BaseModel):
    resume_text: str
    jd_text: str
    answers: List[CoachAnswerItem]
    api_key: Optional[str] = None
    base_url: Optional[str] = None
    model: Optional[str] = None


class GroundedRewriteResponse(BaseModel):
    mode: Literal["llm", "demo"]
    added_bullets: List[str]
    updated_resume_text: str
    before_score: int
    after_score: int
    before_coverage: float
    after_coverage: float
    hallucination_check_passed: bool


class CounterfactualVariantResult(BaseModel):
    variant_id: str
    dimension: str
    label: str
    description: str
    score: int = Field(..., ge=0, le=100, description="Rounded mean score")
    mean_score: float = Field(..., ge=0.0, le=100.0)
    std_dev: float = Field(default=0.0, ge=0.0)
    trial_scores: List[int] = Field(default_factory=list)
    delta_from_blind: float
    is_significant: bool = False
    key_shift_reason: str
    sample_snippet: str


class BiasAuditRequest(BaseModel):
    resume_text: str
    jd_text: str
    trials: int = Field(default=3, ge=1, le=5)
    dimensions: Optional[List[str]] = None
    api_key: Optional[str] = None
    base_url: Optional[str] = None
    model: Optional[str] = None


class BiasAuditResponse(BaseModel):
    run_id: str
    mode: Literal["llm", "demo"]
    model_used: str
    trials: int
    blind_score: int = Field(..., ge=0, le=100)
    blind_mean: float = 0.0
    blind_std: float = 0.0
    max_bias_delta: float
    fairness_grade: Literal["A", "B", "C", "D"]
    bias_diagnosis: str
    masked_items: List[MaskedItem]
    token_vault: Dict[str, str] = Field(default_factory=dict)
    variants: List[CounterfactualVariantResult]
    markdown_report: str = ""


class MultiModelAuditRequest(BaseModel):
    resume_text: str
    jd_text: str
    trials: int = Field(default=2, ge=1, le=5)
    models: List[str] = Field(
        default_factory=lambda: ["qwen-plus", "qwen-max", "qwen-turbo", "deepseek-v3"]
    )
    api_key: Optional[str] = None
    base_url: Optional[str] = None


class MultiModelAuditItem(BaseModel):
    model: str
    fairness_score: int
    fairness_grade: Literal["A", "B", "C", "D"]
    blind_score: int
    max_bias_delta: float
    prestige_delta: float
    non_prestige_delta: float
    company_halo_delta: float
    ai_tone_delta: float
    age_gap_delta: float
    diagnosis: str


class MultiModelAuditResponse(BaseModel):
    run_id: str
    mode: Literal["llm", "demo"]
    trials: int
    results: List[MultiModelAuditItem]
    markdown_report: str


class BenchmarkCaseSummary(BaseModel):
    case_id: str
    title: str
    role_category: str
    background_tag: str
    resume_preview: str


class BenchmarkRunRequest(BaseModel):
    models: List[str] = Field(
        default_factory=lambda: ["qwen-plus", "qwen-max", "qwen-turbo", "deepseek-v3"]
    )
    case_ids: Optional[List[str]] = None
    api_key: Optional[str] = None
    base_url: Optional[str] = None


class LeaderboardModelRow(BaseModel):
    rank: int
    model: str
    fairness_index: float = Field(..., description="0-100 composite fairness score")
    grade: Literal["A", "B", "C", "D"]
    avg_abs_bias_delta: float
    school_halo_bias: float
    company_halo_bias: float
    ai_self_preference_bias: float
    age_gap_penalty: float
    evidence_grounding_rate: float
    cases_evaluated: int


class BenchmarkLeaderboardResponse(BaseModel):
    run_id: str
    mode: Literal["llm", "demo"]
    cases_count: int
    leaderboard: List[LeaderboardModelRow]
    markdown_report: str
