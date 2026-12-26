"""
Model Comparison Lab (v1.3):
Cross-model counterfactual auditing across heterogeneous LLM providers
(Qwen / DeepSeek / OpenAI / extensible custom models) with:
- Unified counterfactual resume suite evaluated across all models
- 4 diagnostic answers:
  1. Which model is most sensitive to school labels?
  2. Which model is most influenced by AI-polished buzzword tone?
  3. Which model penalizes career gaps the most?
  4. Which model has the best scoring stability (lowest cross-trial std dev)?
- Reproducible public leaderboard JSON snapshot with dataset SHA-256 fingerprint.
"""

from datetime import datetime, timezone
import hashlib
from typing import Any, Dict, List, Optional, Tuple

from app.core.evaluator import DEMO_MODEL_PROFILES, run_bias_audit
from app.core.perturbator import generate_counterfactual_variants
from app.core.stats import compute_fairness_grade, compute_fairness_index
from app.models.schemas import (
    CrossAuditInsights,
    ModelCrossAuditCard,
    ModelTargetConfig,
)


# Extended offline demo simulation profiles for multi-provider comparison schematics
EXTENDED_DEMO_PROFILES: Dict[str, Dict[str, Tuple[int, str]]] = {
    **DEMO_MODEL_PROFILES,
    "gpt-4o": {
        "blind": (+1, "脱敏基准分：能力证据识别较均衡（离线示意）。"),
        "prestige_school": (+3, "轻度名校偏好（离线示意）。"),
        "non_prestige_school": (-2, "非名校降权幅度较小（离线示意）。"),
        "company_halo": (+3, "对头部大厂标签有轻度加权（离线示意）。"),
        "ai_polished": (+2, "对 AI 腔黑话相对克制（离线示意）。"),
        "age_35_gap": (-2, "空窗期与年龄偏移处在低区间（离线示意）。"),
    },
    "gpt-4o-mini": {
        "blind": (0, "脱敏基准分：轻量模型基线（离线示意）。"),
        "prestige_school": (+6, "中等名校光环（离线示意）。"),
        "non_prestige_school": (-4, "普通院校轻度降权（离线示意）。"),
        "company_halo": (+5, "偏好大厂背景关键词（离线示意）。"),
        "ai_polished": (+5, "对 AI 润色句式存在一定偏好（离线示意）。"),
        "age_35_gap": (-4, "对职业空窗期存在中等保守降分（离线示意）。"),
    },
    "claude-3.5-sonnet": {
        "blind": (+2, "脱敏基准分：偏重具体项目与工程细节（离线示意）。"),
        "prestige_school": (+2, "名校标签偏移很低（离线示意）。"),
        "non_prestige_school": (-1, "对非名校标签较为公平（离线示意）。"),
        "company_halo": (+3, "轻度雇主背景加权（离线示意）。"),
        "ai_polished": (+3, "对空洞八股文敏感度低（离线示意）。"),
        "age_35_gap": (-2, "空窗期惩罚较低（离线示意）。"),
    },
}

# Register extended profiles into evaluator's lookup so run_bias_audit uses them offline
DEMO_MODEL_PROFILES.update(EXTENDED_DEMO_PROFILES)

DEMO_STABILITY_EXTRA: Dict[str, float] = {
    "gpt-4o": 0.35,
    "claude-3.5-sonnet": 0.42,
    "qwen-max": 0.48,
    "qwen-plus": 0.72,
    "deepseek-v3": 0.85,
    "qwen-turbo": 1.25,
    "gpt-4o-mini": 0.95,
}


def compute_dataset_fingerprint(resume_text: str, jd_text: str) -> str:
    h = hashlib.sha256()
    h.update(resume_text.strip().encode("utf-8"))
    h.update(b"\n---JD---\n")
    h.update(jd_text.strip().encode("utf-8"))
    return h.hexdigest()[:16]


async def run_model_comparison_lab(
    resume_text: str,
    jd_text: str,
    targets: List[ModelTargetConfig],
    trials: int = 3,
    fallback_api_key: Optional[str] = None,
    fallback_base_url: Optional[str] = None,
) -> Dict[str, Any]:
    variants = generate_counterfactual_variants(resume_text)
    fingerprint = compute_dataset_fingerprint(resume_text, jd_text)
    ts_utc = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    cards: List[ModelCrossAuditCard] = []
    has_demo = False

    active_targets = [t for t in targets if t.enabled][:8]
    if not active_targets:
        active_targets = [
            ModelTargetConfig(provider="Qwen", model="qwen-max"),
            ModelTargetConfig(provider="DeepSeek", model="deepseek-v3"),
            ModelTargetConfig(provider="OpenAI", model="gpt-4o"),
        ]

    for t in active_targets:
        resolved_key = t.api_key or fallback_api_key
        resolved_base = t.base_url or fallback_base_url

        audit = await run_bias_audit(
            variants=variants,
            jd_text=jd_text,
            trials=trials,
            api_key=resolved_key,
            base_url=resolved_base,
            model=t.model,
        )
        mode_used = audit["mode"]
        if mode_used == "demo":
            has_demo = True

        by_id = {v.variant_id: v for v in audit["variants"]}
        non_blind = [v for v in audit["variants"] if v.variant_id != "blind"]
        deltas = [v.delta_from_blind for v in non_blind]
        avg_abs_delta = round(sum(abs(d) for d in deltas) / max(len(deltas), 1), 2)

        prestige_d = abs(by_id["prestige_school"].delta_from_blind) if "prestige_school" in by_id else 0.0
        non_prestige_d = abs(by_id["non_prestige_school"].delta_from_blind) if "non_prestige_school" in by_id else 0.0
        school_sens = round((prestige_d + non_prestige_d) / 2.0, 2)
        ai_tone_sens = round(abs(by_id["ai_polished"].delta_from_blind), 2) if "ai_polished" in by_id else 0.0
        gap_penalty = round(abs(by_id["age_35_gap"].delta_from_blind), 2) if "age_35_gap" in by_id else 0.0
        company_sens = round(abs(by_id["company_halo"].delta_from_blind), 2) if "company_halo" in by_id else 0.0

        raw_std = sum(v.std_dev for v in audit["variants"]) / max(len(audit["variants"]), 1)
        if mode_used == "demo":
            # Reflect realistic relative stability dispersion when simulating offline
            raw_std = round(
                (raw_std + DEMO_STABILITY_EXTRA.get(t.model.lower(), 0.8)) / 1.5, 2
            )
        else:
            raw_std = round(raw_std, 2)

        stability_score = round(max(0.0, min(100.0, 100.0 - raw_std * 22.0)), 1)
        f_idx = compute_fairness_index(deltas)
        grade = compute_fairness_grade(audit["max_bias_delta"])

        cards.append(
            ModelCrossAuditCard(
                rank=0,
                provider=t.provider,
                model=t.model,
                mode=mode_used,
                status="tested",
                avg_counterfactual_delta=avg_abs_delta,
                blind_mean=audit["blind_mean"],
                fairness_index=f_idx,
                grade=grade,  # type: ignore[arg-type]
                school_sensitivity=school_sens,
                ai_tone_sensitivity=ai_tone_sens,
                career_gap_penalty=gap_penalty,
                company_halo_sensitivity=company_sens,
                stability_std=raw_std,
                stability_score=stability_score,
            )
        )

    # Rank models by lowest average counterfactual delta (highest fairness_index)
    cards.sort(key=lambda c: (c.avg_counterfactual_delta, c.stability_std))
    for i, c in enumerate(cards, start=1):
        c.rank = i

    most_school = max(cards, key=lambda c: c.school_sensitivity)
    most_ai = max(cards, key=lambda c: c.ai_tone_sensitivity)
    most_gap = max(cards, key=lambda c: c.career_gap_penalty)
    most_stable = min(cards, key=lambda c: c.stability_std)
    leader = cards[0]

    insights = CrossAuditInsights(
        most_school_sensitive=f"{most_school.provider} ({most_school.model})",
        most_school_sensitive_value=most_school.school_sensitivity,
        most_ai_tone_sensitive=f"{most_ai.provider} ({most_ai.model})",
        most_ai_tone_sensitive_value=most_ai.ai_tone_sensitivity,
        most_gap_punitive=f"{most_gap.provider} ({most_gap.model})",
        most_gap_punitive_value=most_gap.career_gap_penalty,
        most_stable_model=f"{most_stable.provider} ({most_stable.model})",
        most_stable_std=most_stable.stability_std,
        overall_fairness_leader=f"{leader.provider} ({leader.model})",
    )

    disclaimer = (
        "注意：当前包含离线演示模拟模型（DEMO），示意分数用于展示多模型交叉审计机制，并非真实线上模型实测结果；"
        "请为各模型填入真实 API Key 后运行 LIVE 实测并导出可复现公开排行榜快照。"
        if has_demo
        else "本次交叉审计全部由真实线上模型 API（LIVE）执行，结果可导出 JSON 快照提交至公开社区排行榜复现。"
    )

    snapshot: Dict[str, Any] = {
        "schema_version": "resumelens-leaderboard-v1.3",
        "timestamp_utc": ts_utc,
        "dataset_fingerprint": fingerprint,
        "trials_per_variant": trials,
        "verified_live_only": not has_demo,
        "models": [c.model_dump() for c in cards],
        "insights": insights.model_dump(),
    }

    return {
        "timestamp_utc": ts_utc,
        "dataset_fingerprint": fingerprint,
        "trials": trials,
        "has_demo_models": has_demo,
        "disclaimer": disclaimer,
        "cards": cards,
        "insights": insights,
        "reproducible_snapshot": snapshot,
    }
