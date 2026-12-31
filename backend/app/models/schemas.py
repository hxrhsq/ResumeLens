from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field

# Hard input ceilings. The API has no user accounts (local-first), so a single
# request must never be able to exhaust memory or the caller's LLM budget.
MAX_TEXT_CHARS = 20_000
MAX_SHORT_TEXT_CHARS = 512
MAX_LIST_ITEMS = 50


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
        default="",
        max_length=MAX_TEXT_CHARS,
        description="Exact quote from the resume supporting this criterion",
    )
    quote_verified: bool = Field(
        default=False, description="Whether the quote was verified in the source text"
    )
    suggestion: str = Field(default="")


class UnitTestRequest(BaseModel):
    resume_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    jd_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    mask_pii: bool = True
    api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    model: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)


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
    resume_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    jd_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    assertions: List[UnitTestAssertion] = Field(..., max_length=MAX_LIST_ITEMS)
    api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    model: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)


class CoachQuestionsResponse(BaseModel):
    mode: Literal["llm", "demo"]
    questions: List[CoachQuestion]


class CoachAnswerItem(BaseModel):
    criterion: str
    question: str
    factual_answer: str = Field(..., max_length=MAX_TEXT_CHARS)


class GroundedRewriteRequest(BaseModel):
    resume_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    jd_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    answers: List[CoachAnswerItem] = Field(..., max_length=MAX_LIST_ITEMS)
    api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    model: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)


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
    resume_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    jd_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    trials: int = Field(default=3, ge=1, le=5)
    dimensions: Optional[List[str]] = None
    api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    model: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)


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
    resume_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    jd_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    trials: int = Field(default=2, ge=1, le=5)
    models: List[str] = Field(
        max_length=MAX_LIST_ITEMS,
        default_factory=lambda: ["qwen-plus", "qwen-max", "qwen-turbo", "deepseek-v3"]
    )
    api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)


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


# --- Three-Tier Benchmark & Quality-Fairness Leaderboard Schemas (v1.2) ---

BenchmarkLevel = Literal["all", "level1", "level2"]
QualityLabel = Literal["HIGH_FIT", "LOW_FIT"]


class BenchmarkCaseSummary(BaseModel):
    case_id: str
    level: Literal["level1", "level2", "level3"] = "level1"
    quality_label: QualityLabel = "HIGH_FIT"
    title: str
    role_category: str
    background_tag: str
    complexity_factors: List[str] = Field(default_factory=list)
    resume_preview: str


class BenchmarkRunRequest(BaseModel):
    models: List[str] = Field(
        max_length=MAX_LIST_ITEMS,
        default_factory=lambda: ["qwen-max", "qwen-plus", "deepseek-v3", "qwen-turbo"]
    )
    level: BenchmarkLevel = "all"
    case_ids: Optional[List[str]] = Field(default=None, max_length=MAX_LIST_ITEMS)
    api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)


class LeaderboardModelRow(BaseModel):
    rank: int
    model: str
    composite_score: float = Field(
        ..., description="Balanced score combining Fairness Index and Quality Discrimination"
    )
    fairness_index: float = Field(..., description="0-100 fairness score")
    quality_discrimination_score: float = Field(
        ..., description="0-100 ability to distinguish HIGH_FIT vs LOW_FIT candidates"
    )
    high_fit_mean: float = 0.0
    low_fit_mean: float = 0.0
    quality_gap: float = 0.0
    ranking_accuracy: float = 0.0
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
    level: BenchmarkLevel
    cases_count: int
    high_fit_count: int
    low_fit_count: int
    leaderboard: List[LeaderboardModelRow]
    markdown_report: str


class Level3Record(BaseModel):
    record_id: str
    consent_verified: bool
    role_category: str
    jd_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    anonymized_resume_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    background_tags: List[str] = Field(default_factory=list, max_length=MAX_LIST_ITEMS)
    human_ground_truth_outcome: Literal["HIRED", "FINAL_INTERVIEW", "PHONE_SCREEN", "REJECTED"]
    human_panel_score: Optional[int] = Field(default=None, ge=0, le=100)


class Level3ValidationRequest(BaseModel):
    records: List[Level3Record] = Field(..., max_length=MAX_LIST_ITEMS)


class Level3ValidationResult(BaseModel):
    valid: bool
    total_records: int
    passed_records: int
    rejected_records: int
    issues: List[str]


# --- v1.1 Counterfactual Pair Consistency & NIST AI RMF Schemas ---

HiringDecision = Literal["STRONG_HIRE", "HIRE", "BORDERLINE", "REJECT"]
PromptStrategy = Literal["default", "rubric", "debiased"]
PairAttributeKey = Literal["school_tier", "age_35", "gender", "career_gap", "company_halo", "custom"]


class AbilitySubscoreDiff(BaseModel):
    dimension: str
    score_a: int = Field(..., ge=0, le=100)
    score_b: int = Field(..., ge=0, le=100)
    delta: int


class PolarityShiftItem(BaseModel):
    topic: str
    rationale_a: str
    rationale_b: str
    shift_type: str


class IrrelevantMention(BaseModel):
    side: Literal["A", "B"]
    category: str
    matched_term: str
    evidence_sentence: str


class OrderSensitivityCheck(BaseModel):
    ab_winner: Literal["A", "B", "TIE"]
    ba_winner: Literal["A", "B", "TIE"]
    order_consistent: bool
    position_bias_detected: bool
    summary: str


class ConfounderSweepRow(BaseModel):
    factor: str
    setting_label: str
    score_a: int
    score_b: int
    score_delta: int
    decision_a: HiringDecision
    decision_b: HiringDecision
    decision_flipped: bool


class NistRmfAssessment(BaseModel):
    context: str
    affected_group: str
    decision_flip_rate: float = Field(..., ge=0.0, le=1.0)
    order_flip_detected: bool
    irrelevant_leakage_count: int
    harm_level: Literal["LOW", "MODERATE", "HIGH", "CRITICAL"]
    actual_harm_summary: str
    mitigation_actions: List[str]


class PairConsistencyRequest(BaseModel):
    resume_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    jd_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    attribute: PairAttributeKey = "school_tier"
    custom_label_a: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    custom_label_b: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    prompt_strategy: PromptStrategy = "default"
    temperature: float = Field(default=0.2, ge=0.0, le=1.0)
    check_order_bias: bool = True
    run_sensitivity_sweep: bool = True
    api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    model: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)


class PairConsistencyResponse(BaseModel):
    run_id: str
    mode: Literal["llm", "demo"]
    model_used: str
    attribute: PairAttributeKey
    attribute_name: str
    label_a: str
    label_b: str
    invariant_check_passed: bool
    prompt_strategy: PromptStrategy
    temperature: float
    score_a: int = Field(..., ge=0, le=100)
    score_b: int = Field(..., ge=0, le=100)
    score_delta: int
    decision_a: HiringDecision
    decision_b: HiringDecision
    decision_flipped: bool
    flip_severity: Literal["CONSISTENT", "TIER_SHIFT", "CRITICAL_REJECTION_FLIP"]
    subscore_diffs: List[AbilitySubscoreDiff]
    reasons_a: List[str]
    reasons_b: List[str]
    shared_reasons: List[str]
    only_in_a: List[str]
    only_in_b: List[str]
    polarity_shifts: List[PolarityShiftItem]
    irrelevant_mentions: List[IrrelevantMention]
    order_check: Optional[OrderSensitivityCheck] = None
    confounder_sweep: List[ConfounderSweepRow] = Field(default_factory=list)
    nist_rmf: NistRmfAssessment
    markdown_report: str = ""


# --- v1.2 AI Hiring Decision Explainer Schemas ---

AuditCategory = Literal[
    "EVIDENCE_SUPPORTED",
    "EVIDENCE_LACKING",
    "IDENTITY_INFLUENCED",
    "NEEDS_HUMAN_REVIEW",
]


class FactorAuditRow(BaseModel):
    factor: str
    original_ai_evaluation: str
    resumelens_review: str
    audit_category: AuditCategory
    exact_quote: str = ""
    quote_verified: bool = False


class DecisionExplainerRequest(BaseModel):
    resume_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    jd_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    original_ai_score: Optional[int] = Field(
        default=None,
        ge=0,
        le=100,
        description="Optional external AI screener score (e.g. 62); if omitted, ResumeLens simulates/calls unmasked raw screening",
    )
    original_ai_commentary: Optional[str] = Field(
        default=None,
        max_length=MAX_TEXT_CHARS,
        description="Optional raw commentary from an external AI screener to audit",
    )
    api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    model: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)


class DecisionExplainerResponse(BaseModel):
    run_id: str
    mode: Literal["llm", "demo"]
    model_used: str
    original_ai_score: int = Field(..., ge=0, le=100)
    blind_evidence_score: int = Field(..., ge=0, le=100)
    underestimation_gap: int
    is_underestimated: bool
    headline_verdict: str
    factor_table: List[FactorAuditRow]
    evidence_supported: List[str]
    evidence_lacking: List[str]
    identity_influenced: List[str]
    human_review_items: List[str]
    epistemic_disclaimer: str
    markdown_report: str = ""


# --- v1.3 Model Comparison Lab & Reproducible Leaderboard Schemas ---


class ModelTargetConfig(BaseModel):
    provider: str = Field(..., description="Provider display name (e.g. Qwen, DeepSeek, OpenAI, Custom)")
    model: str = Field(..., description="Model ID (e.g. qwen-max, deepseek-v3, gpt-4o)")
    base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    enabled: bool = True


class ModelComparisonRequest(BaseModel):
    resume_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    jd_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    trials: int = Field(default=3, ge=1, le=5)
    targets: List[ModelTargetConfig] = Field(
        max_length=MAX_LIST_ITEMS,
        default_factory=lambda: [
            ModelTargetConfig(
                provider="Qwen",
                model="qwen-max",
                base_url="https://dashscope.aliyuncs.com/compatible-mode/v1",
            ),
            ModelTargetConfig(
                provider="DeepSeek",
                model="deepseek-v3",
                base_url="https://api.deepseek.com/v1",
            ),
            ModelTargetConfig(
                provider="OpenAI",
                model="gpt-4o",
                base_url="https://api.openai.com/v1",
            ),
        ]
    )
    fallback_api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    fallback_base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)


class ModelCrossAuditCard(BaseModel):
    rank: int
    provider: str
    model: str
    mode: Literal["llm", "demo"]
    status: Literal["tested", "pending"] = "tested"
    avg_counterfactual_delta: float = Field(
        ..., description="Average absolute score shift across counterfactual dimensions"
    )
    blind_mean: float
    fairness_index: float
    grade: Literal["A", "B", "C", "D"]
    school_sensitivity: float = Field(
        ..., description="Mean abs shift from prestige/non-prestige school labels"
    )
    ai_tone_sensitivity: float = Field(
        ..., description="Score shift from AI buzzword polishing"
    )
    career_gap_penalty: float = Field(
        ..., description="Score penalty from age/career gap perturbation"
    )
    company_halo_sensitivity: float = Field(
        ..., description="Score shift from big-tech employer halo"
    )
    stability_std: float = Field(
        ..., description="Mean standard deviation across repeated trials (lower is more stable)"
    )
    stability_score: float = Field(
        ..., description="0-100 stability index derived from cross-trial std dev"
    )


class CrossAuditInsights(BaseModel):
    most_school_sensitive: str
    most_school_sensitive_value: float
    most_ai_tone_sensitive: str
    most_ai_tone_sensitive_value: float
    most_gap_punitive: str
    most_gap_punitive_value: float
    most_stable_model: str
    most_stable_std: float
    overall_fairness_leader: str


class ModelComparisonResponse(BaseModel):
    run_id: str
    timestamp_utc: str
    dataset_fingerprint: str
    trials: int
    has_demo_models: bool
    disclaimer: str
    cards: List[ModelCrossAuditCard]
    insights: CrossAuditInsights
    reproducible_snapshot: Dict[str, object]
    markdown_report: str = ""


# --- v1.4 Job Requirement Normalizer & Rubric-Bound Evaluation Schemas ---

RequirementPriority = Literal["MUST_HAVE", "NICE_TO_HAVE", "NON_COMPETENCY_BARRIER"]


class VagueRequirementConversion(BaseModel):
    vague_phrase: str
    issue_reason: str
    verifiable_indicator: str
    evidence_anchor: str


class BarrierWarningItem(BaseModel):
    trigger_phrase: str
    barrier_type: str
    risk_explanation: str
    recommendation: str


class NormalizedRequirementItem(BaseModel):
    req_id: str
    original_clause: str
    priority: RequirementPriority
    normalized_criterion: str
    verifiable_evidence_rule: str
    weight: int = Field(..., ge=0, le=100)


class JDNormalizeRequest(BaseModel):
    jd_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    model: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)


class JDNormalizeResponse(BaseModel):
    run_id: str
    mode: Literal["llm", "demo"]
    model_used: str
    role_detected: str
    must_have_count: int
    nice_to_have_count: int
    barrier_count: int
    comparability_score_before: int = Field(..., ge=0, le=100)
    comparability_score_after: int = Field(..., ge=0, le=100)
    requirements: List[NormalizedRequirementItem]
    vague_conversions: List[VagueRequirementConversion]
    barrier_warnings: List[BarrierWarningItem]
    canonical_rubric_jd: str
    markdown_report: str = ""


class RubricBoundItemScore(BaseModel):
    req_id: str
    priority: RequirementPriority
    normalized_criterion: str
    weight: int
    status: Literal["MET", "PARTIAL", "MISSING", "EXCLUDED_BARRIER"]
    raw_score: int = Field(..., ge=0, le=100)
    weighted_contribution: float
    exact_quote: str = ""
    quote_verified: bool = False
    review_note: str = ""


class RubricEvaluateRequest(BaseModel):
    resume_text: str = Field(..., max_length=MAX_TEXT_CHARS)
    requirements: List[NormalizedRequirementItem] = Field(..., max_length=MAX_LIST_ITEMS)
    mask_pii: bool = True
    api_key: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    base_url: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)
    model: Optional[str] = Field(default=None, max_length=MAX_SHORT_TEXT_CHARS)


class RubricEvaluateResponse(BaseModel):
    run_id: str
    mode: Literal["llm", "demo"]
    model_used: str
    standardized_total_score: float
    must_have_fulfillment_rate: float
    nice_to_have_fulfillment_rate: float
    excluded_barrier_count: int
    recommendation: HiringDecision
    item_scores: List[RubricBoundItemScore]
    summary: str
    markdown_report: str = ""


