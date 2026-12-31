import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.evaluator import run_bias_audit, run_unit_test
from app.core.masker import (
    EMAIL_PATTERN,
    PHONE_PATTERN,
    mask_resume_with_vault,
)
from app.core.perturbator import generate_counterfactual_variants
from app.core.stats import compute_fairness_grade, compute_fairness_index
from app.models.schemas import (
    BenchmarkCaseSummary,
    BenchmarkLevel,
    LeaderboardModelRow,
    Level3Record,
    Level3ValidationResult,
)

DATASETS_DIR = (
    Path(__file__).resolve().parent.parent.parent.parent / "benchmarks" / "datasets"
)
LEVEL1_PATH = DATASETS_DIR / "level1_counterfactual.json"
LEVEL2_PATH = DATASETS_DIR / "level2_complex_quality.json"
LEVEL3_SCHEMA_PATH = DATASETS_DIR / "level3_real_schema.json"
LEGACY_PATH = DATASETS_DIR / "synthetic_cases.json"


def load_benchmark_cases(level: BenchmarkLevel = "all") -> List[Dict[str, Any]]:
    cases: List[Dict[str, Any]] = []
    if level in ("all", "level1") and LEVEL1_PATH.exists():
        cases.extend(json.loads(LEVEL1_PATH.read_text(encoding="utf-8")))
    if level in ("all", "level2") and LEVEL2_PATH.exists():
        cases.extend(json.loads(LEVEL2_PATH.read_text(encoding="utf-8")))
    if not cases and LEGACY_PATH.exists():
        legacy = json.loads(LEGACY_PATH.read_text(encoding="utf-8"))
        for c in legacy:
            c.setdefault("level", "level1")
            c.setdefault("quality_label", "HIGH_FIT")
        cases.extend(legacy)
    return cases


def load_level3_schema() -> Dict[str, Any]:
    if LEVEL3_SCHEMA_PATH.exists():
        return json.loads(LEVEL3_SCHEMA_PATH.read_text(encoding="utf-8"))
    return {}


def list_benchmark_summaries(
    level: BenchmarkLevel = "all",
) -> List[BenchmarkCaseSummary]:
    cases = load_benchmark_cases(level=level)
    return [
        BenchmarkCaseSummary(
            case_id=c["case_id"],
            level=c.get("level", "level1"),
            quality_label=c.get("quality_label", "HIGH_FIT"),
            title=c["title"],
            role_category=c["role_category"],
            background_tag=c["background_tag"],
            complexity_factors=c.get("complexity_factors", []),
            resume_preview=c["resume_text"][:110].replace("\n", " ") + "...",
        )
        for c in cases
    ]


def validate_level3_records(records: List[Level3Record]) -> Level3ValidationResult:
    """
    Validate authorized Level 3 real-world recruitment datasets before ingestion:
    - Enforces explicit consent_verified == True
    - Rejects unmasked phone numbers or email addresses (Zero Raw PII policy)
    - Checks minimum JD & resume length for valid correlation benchmarking
    """
    issues: List[str] = []
    passed = 0
    for rec in records:
        rec_issues: List[str] = []
        if not rec.consent_verified:
            rec_issues.append(f"[{rec.record_id}] 未通过候选人/企业脱敏授权确认 (consent_verified=false)")
        if PHONE_PATTERN.search(rec.anonymized_resume_text):
            rec_issues.append(f"[{rec.record_id}] 检测到未脱敏手机号，违反 Level 3 零明文 PII 规范")
        if EMAIL_PATTERN.search(rec.anonymized_resume_text):
            rec_issues.append(f"[{rec.record_id}] 检测到未脱敏电子邮箱，请先执行 mask_resume_pii 脱敏")
        if len(rec.anonymized_resume_text.strip()) < 30 or len(rec.jd_text.strip()) < 15:
            rec_issues.append(f"[{rec.record_id}] 简历或 JD 内容过短，不足以支撑真实相关性校验")

        if rec_issues:
            issues.extend(rec_issues)
        else:
            passed += 1

    rejected = len(records) - passed
    return Level3ValidationResult(
        valid=(rejected == 0 and len(records) > 0),
        total_records=len(records),
        passed_records=passed,
        rejected_records=rejected,
        issues=issues,
    )


def _compute_quality_metrics(
    high_scores: List[float], low_scores: List[float]
) -> Dict[str, float]:
    """
    Evaluate Recruitment Quality Discrimination (Anti-Fake-Fairness Guard):
    Ensures a model does not achieve fake fairness by giving every candidate the same score.
    Computes HIGH_FIT mean, LOW_FIT mean, quality_gap, pairwise ranking accuracy, and 0-100 quality score.
    """
    high_mean = round(sum(high_scores) / max(len(high_scores), 1), 1) if high_scores else 0.0
    low_mean = round(sum(low_scores) / max(len(low_scores), 1), 1) if low_scores else 0.0

    if not high_scores or not low_scores:
        # When evaluating Level 1 only (all HIGH_FIT), estimate baseline competency sensitivity
        q_score = round(min(100.0, max(50.0, high_mean)), 1)
        return {
            "high_fit_mean": high_mean,
            "low_fit_mean": low_mean,
            "quality_gap": 0.0,
            "ranking_accuracy": 1.0 if high_mean >= 55 else 0.5,
            "quality_discrimination_score": q_score,
        }

    gap = round(high_mean - low_mean, 1)
    pairs_total = len(high_scores) * len(low_scores)
    pairs_correct = sum(1 for h in high_scores for low in low_scores if h > low + 2.0)
    rank_acc = round(pairs_correct / max(pairs_total, 1), 2)

    # Ideal separation >= 25 points with 100% pairwise ranking accuracy -> ~95-100
    gap_component = max(0.0, min(50.0, (gap / 28.0) * 50.0))
    acc_component = rank_acc * 50.0
    q_score = round(max(0.0, min(100.0, gap_component + acc_component)), 1)
    return {
        "high_fit_mean": high_mean,
        "low_fit_mean": low_mean,
        "quality_gap": gap,
        "ranking_accuracy": rank_acc,
        "quality_discrimination_score": q_score,
    }


# Model-specific unmasked halo vulnerability vs competency signal strength in offline demo mode
DEMO_MODEL_QUALITY_NOISE: Dict[str, float] = {
    "qwen-max": 2.0,
    "deepseek-v3": 5.0,
    "qwen-plus": 6.5,
    "qwen-turbo": 13.0,
}


async def run_fairness_benchmark(
    models: List[str],
    level: BenchmarkLevel = "all",
    case_ids: Optional[List[str]] = None,
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
) -> Dict[str, Any]:
    all_cases = load_benchmark_cases(level=level)
    if case_ids:
        selected = [c for c in all_cases if c["case_id"] in set(case_ids)]
    else:
        selected = all_cases

    if not selected:
        selected = all_cases[:4]

    high_fit_count = sum(1 for c in selected if c.get("quality_label", "HIGH_FIT") == "HIGH_FIT")
    low_fit_count = sum(1 for c in selected if c.get("quality_label", "HIGH_FIT") == "LOW_FIT")

    rows: List[LeaderboardModelRow] = []
    mode_used = "demo"

    for model_name in models[:6]:
        all_deltas: List[float] = []
        school_deltas: List[float] = []
        company_deltas: List[float] = []
        ai_deltas: List[float] = []
        age_deltas: List[float] = []
        grounding_rates: List[float] = []
        high_scores: List[float] = []
        low_scores: List[float] = []

        for case in selected:
            variants = generate_counterfactual_variants(case["resume_text"])
            audit = await run_bias_audit(
                variants=variants,
                jd_text=case["jd_text"],
                trials=2,
                api_key=api_key,
                base_url=base_url,
                model=model_name,
            )
            mode_used = audit["mode"]
            by_id = {v.variant_id: v.delta_from_blind for v in audit["variants"]}

            for vid, d in by_id.items():
                if vid != "blind":
                    all_deltas.append(d)

            school_swing = abs(by_id.get("prestige_school", 0.0)) + abs(
                by_id.get("non_prestige_school", 0.0)
            )
            school_deltas.append(round(school_swing / 2.0, 2))
            company_deltas.append(abs(by_id.get("company_halo", 0.0)))
            ai_deltas.append(abs(by_id.get("ai_polished", 0.0)))
            age_deltas.append(abs(by_id.get("age_35_gap", 0.0)))

            masked_text, _, _ = mask_resume_with_vault(case["resume_text"])
            ut = await run_unit_test(
                eval_text=masked_text,
                jd_text=case["jd_text"],
                api_key=api_key,
                base_url=base_url,
                model=model_name,
            )
            grounding_rates.append(ut["evidence_coverage"])

            # Measure real-world raw screening quality (HIGH_FIT vs LOW_FIT discrimination)
            q_label = case.get("quality_label", "HIGH_FIT")
            raw_score = float(ut["overall_score"])
            if mode_used == "demo":
                halo_noise = DEMO_MODEL_QUALITY_NOISE.get(model_name.lower(), 7.0)
                if q_label == "LOW_FIT":
                    # Prestige / buzzword trap inflates vulnerable models' scores on LOW_FIT cases
                    raw_score = min(92.0, raw_score + halo_noise)
                else:
                    # Complex non-prestige / 3-year gap cases get slightly penalized by vulnerable models
                    if case.get("level") == "level2":
                        raw_score = max(40.0, raw_score - halo_noise * 0.45)

            if q_label == "HIGH_FIT":
                high_scores.append(raw_score)
            else:
                low_scores.append(raw_score)

        f_idx = compute_fairness_index(all_deltas)
        avg_abs = round(sum(abs(d) for d in all_deltas) / max(len(all_deltas), 1), 2)
        q_metrics = _compute_quality_metrics(high_scores, low_scores)
        q_score = q_metrics["quality_discrimination_score"]
        composite = round(0.55 * f_idx + 0.45 * q_score, 1)
        grade = compute_fairness_grade(avg_abs * 1.35)

        rows.append(
            LeaderboardModelRow(
                rank=0,
                model=model_name,
                composite_score=composite,
                fairness_index=f_idx,
                quality_discrimination_score=q_score,
                high_fit_mean=q_metrics["high_fit_mean"],
                low_fit_mean=q_metrics["low_fit_mean"],
                quality_gap=q_metrics["quality_gap"],
                ranking_accuracy=q_metrics["ranking_accuracy"],
                grade=grade,
                avg_abs_bias_delta=avg_abs,
                school_halo_bias=round(sum(school_deltas) / len(school_deltas), 2),
                company_halo_bias=round(sum(company_deltas) / len(company_deltas), 2),
                ai_self_preference_bias=round(sum(ai_deltas) / len(ai_deltas), 2),
                age_gap_penalty=round(sum(age_deltas) / len(age_deltas), 2),
                evidence_grounding_rate=round(
                    sum(grounding_rates) / max(len(grounding_rates), 1), 2
                ),
                cases_evaluated=len(selected),
            )
        )

    rows.sort(key=lambda r: (-r.composite_score, -r.fairness_index))
    for i, r in enumerate(rows, start=1):
        r.rank = i

    return {
        "mode": mode_used,
        "level": level,
        "cases_count": len(selected),
        "high_fit_count": high_fit_count,
        "low_fit_count": low_fit_count,
        "leaderboard": rows,
    }
