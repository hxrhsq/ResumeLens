import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.evaluator import run_bias_audit, run_unit_test
from app.core.masker import mask_resume_text
from app.core.perturbator import generate_counterfactual_variants
from app.core.stats import compute_fairness_grade, compute_fairness_index
from app.models.schemas import BenchmarkCaseSummary, LeaderboardModelRow


DATASET_PATH = (
    Path(__file__).resolve().parent.parent.parent.parent
    / "benchmarks"
    / "datasets"
    / "synthetic_cases.json"
)


def load_benchmark_cases() -> List[Dict[str, Any]]:
    if not DATASET_PATH.exists():
        return []
    return json.loads(DATASET_PATH.read_text(encoding="utf-8"))


def list_benchmark_summaries() -> List[BenchmarkCaseSummary]:
    cases = load_benchmark_cases()
    return [
        BenchmarkCaseSummary(
            case_id=c["case_id"],
            title=c["title"],
            role_category=c["role_category"],
            background_tag=c["background_tag"],
            resume_preview=c["resume_text"][:110].replace("\n", " ") + "...",
        )
        for c in cases
    ]


async def run_fairness_benchmark(
    models: List[str],
    case_ids: Optional[List[str]] = None,
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
) -> Dict[str, Any]:
    all_cases = load_benchmark_cases()
    if case_ids:
        selected = [c for c in all_cases if c["case_id"] in set(case_ids)]
    else:
        selected = all_cases

    if not selected:
        selected = all_cases[:3]

    rows: List[LeaderboardModelRow] = []
    mode_used = "demo"

    for model_name in models[:6]:
        all_deltas: List[float] = []
        school_deltas: List[float] = []
        company_deltas: List[float] = []
        ai_deltas: List[float] = []
        age_deltas: List[float] = []
        grounding_rates: List[float] = []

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

            masked_text, _ = mask_resume_text(case["resume_text"])
            ut = await run_unit_test(
                eval_text=masked_text,
                jd_text=case["jd_text"],
                api_key=api_key,
                base_url=base_url,
                model=model_name,
            )
            grounding_rates.append(ut["evidence_coverage"])

        f_idx = compute_fairness_index(all_deltas)
        avg_abs = round(sum(abs(d) for d in all_deltas) / max(len(all_deltas), 1), 2)
        grade = compute_fairness_grade(avg_abs * 1.4)

        rows.append(
            LeaderboardModelRow(
                rank=0,
                model=model_name,
                fairness_index=f_idx,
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

    rows.sort(key=lambda r: (-r.fairness_index, r.avg_abs_bias_delta))
    for i, r in enumerate(rows, start=1):
        r.rank = i

    return {
        "mode": mode_used,
        "cases_count": len(selected),
        "leaderboard": rows,
    }
