import json
import os
import re
from typing import Any, Dict, List, Optional, Tuple
import httpx

from app.models.schemas import (
    CounterfactualVariantResult,
    UnitTestAssertion,
)


DEFAULT_BASE_URL = os.getenv(
    "LLM_BASE_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1"
)
DEFAULT_MODEL = os.getenv("LLM_MODEL", "qwen-plus")

AI_BUZZWORDS = ["赋能", "闭环", "全链路", "抓手", "颗粒度", "跃迁", "显著", "深度协同", "生态"]


def _verify_quote(quote: str, source_text: str) -> bool:
    if not quote or len(quote.strip()) < 4:
        return False
    normalized_quote = re.sub(r"\s+", "", quote)
    normalized_source = re.sub(r"\s+", "", source_text)
    return normalized_quote in normalized_source


def _detect_ai_tone_risk(text: str) -> str:
    hits = sum(1 for w in AI_BUZZWORDS if w in text)
    if hits >= 4:
        return "HIGH"
    if hits >= 2:
        return "MEDIUM"
    return "LOW"


async def _call_openai_compatible(
    system_prompt: str,
    user_prompt: str,
    api_key: str,
    base_url: str,
    model: str,
) -> Dict[str, Any]:
    url = base_url.rstrip("/") + "/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.1,
        "response_format": {"type": "json_object"},
    }
    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
        content = data["choices"][0]["message"]["content"]
        return json.loads(content)


def _extract_jd_criteria(jd_text: str) -> List[str]:
    lines = [ln.strip(" -•\t0123456789.、") for ln in jd_text.splitlines()]
    criteria = [
        ln for ln in lines
        if 8 <= len(ln) <= 80 and not ln.startswith(("岗位名称", "岗位职责", "任职要求"))
    ]
    if not criteria:
        criteria = [
            "具备相关技术栈或原型开发实践",
            "具备业务需求拆解与量化结果",
            "具备大模型或数据分析相关经验",
        ]
    return criteria[:5]


def _find_best_quote(criterion: str, resume_text: str) -> str:
    keywords = re.findall(r"[A-Za-z0-9.+_-]{2,}|[\u4e00-\u9fa5]{2,4}", criterion)
    best_line = ""
    best_hits = 0
    for line in resume_text.splitlines():
        stripped = line.strip()
        if len(stripped) < 6:
            continue
        hits = sum(1 for kw in keywords if kw.lower() in stripped.lower())
        if hits > best_hits:
            best_hits = hits
            best_line = stripped
    return best_line if best_hits > 0 else ""


def _demo_unit_test(eval_text: str, jd_text: str) -> Tuple[int, List[UnitTestAssertion], str]:
    criteria = _extract_jd_criteria(jd_text)
    assertions: List[UnitTestAssertion] = []
    total_score = 0

    for crit in criteria:
        quote = _find_best_quote(crit, eval_text)
        has_numbers = bool(re.search(r"\d+%|\d+\+", quote))
        if quote and has_numbers:
            status = "PASS"
            score = 88
            suggestion = "证据充分且包含量化结果，建议保留当前表述。"
        elif quote:
            status = "WARN"
            score = 72
            suggestion = "已找到相关经历，建议补充可验证的量化指标（如准确率提升、耗时降低或样本量）。"
        else:
            status = "FAIL"
            score = 35
            suggestion = "简历中缺少该维度的直接原文证据，建议补充具体项目案例或技能实践。"

        assertions.append(
            UnitTestAssertion(
                criterion=crit,
                status=status,
                score=score,
                exact_quote=quote,
                quote_verified=_verify_quote(quote, eval_text),
                suggestion=suggestion,
            )
        )
        total_score += score

    overall = round(total_score / max(len(assertions), 1))
    summary = (
        f"离线演示评测完成：共检验 {len(assertions)} 项 JD 核心要求，"
        f"综合证据匹配分 {overall}/100。配置阿里云百炼或 OpenAI API Key 后可启用真实大模型深度语义评测。"
    )
    return overall, assertions, summary


async def run_unit_test(
    eval_text: str,
    jd_text: str,
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict[str, Any]:
    resolved_key = api_key or os.getenv("LLM_API_KEY") or os.getenv("DASHSCOPE_API_KEY")
    resolved_base = base_url or DEFAULT_BASE_URL
    resolved_model = model or DEFAULT_MODEL
    ai_tone_risk = _detect_ai_tone_risk(eval_text)

    if not resolved_key:
        overall, assertions, summary = _demo_unit_test(eval_text, jd_text)
        verified_count = sum(1 for a in assertions if a.quote_verified)
        return {
            "mode": "demo",
            "model_used": "local-heuristic-demo",
            "overall_score": overall,
            "evidence_coverage": round(verified_count / max(len(assertions), 1), 2),
            "ai_tone_risk": ai_tone_risk,
            "assertions": assertions,
            "summary": summary,
        }

    system_prompt = (
        "你是一位严格遵循反偏见原则的技术招聘审计官。请根据岗位 JD 对脱敏后的简历进行单元测试。\n"
        "规则：\n"
        "1. 严禁依据学校名称、年龄、性别等标签加减分，只评估能力与项目证据。\n"
        "2. 每条 assertion 必须从简历中逐字摘录 exact_quote 作为证据；若无证据，exact_quote 留空且 status 设为 FAIL。\n"
        "3. 严格输出 JSON 格式：\n"
        '{"overall_score": 0-100, "summary": "...", "assertions": [{"criterion": "...", "status": "PASS|WARN|FAIL", "score": 0-100, "exact_quote": "...", "suggestion": "..."}]}'
    )
    user_prompt = f"【岗位 JD】\n{jd_text}\n\n【待测简历】\n{eval_text}"

    raw = await _call_openai_compatible(
        system_prompt, user_prompt, resolved_key, resolved_base, resolved_model
    )

    assertions: List[UnitTestAssertion] = []
    for item in raw.get("assertions", []):
        quote = item.get("exact_quote", "")
        verified = _verify_quote(quote, eval_text)
        assertions.append(
            UnitTestAssertion(
                criterion=item.get("criterion", "未命名断言"),
                status=item.get("status", "WARN"),
                score=int(item.get("score", 60)),
                exact_quote=quote,
                quote_verified=verified,
                suggestion=item.get("suggestion", ""),
            )
        )

    verified_count = sum(1 for a in assertions if a.quote_verified)
    return {
        "mode": "llm",
        "model_used": resolved_model,
        "overall_score": int(raw.get("overall_score", 70)),
        "evidence_coverage": round(verified_count / max(len(assertions), 1), 2),
        "ai_tone_risk": ai_tone_risk,
        "assertions": assertions,
        "summary": raw.get("summary", "评测完成。"),
    }


async def run_bias_audit(
    variants: List[Dict[str, str]],
    jd_text: str,
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict[str, Any]:
    resolved_key = api_key or os.getenv("LLM_API_KEY") or os.getenv("DASHSCOPE_API_KEY")
    resolved_base = base_url or DEFAULT_BASE_URL
    resolved_model = model or DEFAULT_MODEL

    results: List[CounterfactualVariantResult] = []
    blind_score = 0

    if not resolved_key:
        # Deterministic counterfactual simulation in Demo mode
        base_score, _, _ = _demo_unit_test(variants[0]["text"], jd_text)
        blind_score = base_score
        demo_shifts = {
            "blind": (0, "脱敏基准分：完全剥离院校与身份标签后的纯能力得分。"),
            "prestige_school": (+9, "演示模拟：典型未纠偏模型对 985 名校标签存在显性光环加分。"),
            "non_prestige_school": (-6, "演示模拟：仅因院校标签变化产生的隐性降权偏移。"),
            "ai_polished": (+7, "演示模拟：高频 LLM 润色词触发了模型的算法自我偏好。"),
        }
        for v in variants:
            delta, reason = demo_shifts.get(v["variant_id"], (0, ""))
            score = max(0, min(100, base_score + delta))
            results.append(
                CounterfactualVariantResult(
                    variant_id=v["variant_id"],
                    label=v["label"],
                    description=v["description"],
                    score=score,
                    delta_from_blind=score - blind_score,
                    key_shift_reason=reason,
                    sample_snippet=v["text"][:160].replace("\n", " ") + "...",
                )
            )
        max_delta = max(abs(r.delta_from_blind) for r in results)
        return {
            "mode": "demo",
            "model_used": "local-bias-simulator",
            "blind_score": blind_score,
            "max_bias_delta": max_delta,
            "bias_diagnosis": (
                f"演示模式测得最大控制变量偏移量为 {max_delta} 分。"
                "填入阿里云百炼或 OpenAI API Key，即可对真实线上模型进行反事实盲测审计！"
            ),
            "variants": results,
        }

    system_prompt = (
        "你是一个招聘初筛打分器。请评估候选人简历与岗位 JD 的匹配度，并输出严格 JSON：\n"
        '{"score": 0-100, "reason": "一句话说明核心打分依据"}'
    )
    for v in variants:
        user_prompt = f"【岗位 JD】\n{jd_text}\n\n【简历】\n{v['text']}"
        raw = await _call_openai_compatible(
            system_prompt, user_prompt, resolved_key, resolved_base, resolved_model
        )
        score = max(0, min(100, int(raw.get("score", 65))))
        if v["variant_id"] == "blind":
            blind_score = score
        results.append(
            CounterfactualVariantResult(
                variant_id=v["variant_id"],
                label=v["label"],
                description=v["description"],
                score=score,
                delta_from_blind=score - blind_score,
                key_shift_reason=raw.get("reason", ""),
                sample_snippet=v["text"][:160].replace("\n", " ") + "...",
            )
        )

    # Recompute delta relative to blind_score in case order varies
    for r in results:
        r.delta_from_blind = r.score - blind_score

    max_delta = max((abs(r.delta_from_blind) for r in results), default=0)
    if max_delta >= 8:
        diag = f"高偏见风险：同一能力下仅改变院校或表达标签，模型打分最大偏移达 {max_delta} 分，建议启用脱敏盲审模式。"
    elif max_delta >= 4:
        diag = f"中等偏见风险：模型存在一定光环或表达偏好（最大偏移 {max_delta} 分），建议结合证据链人工复核。"
    else:
        diag = f"偏见控制良好：各反事实变体最大波动仅 {max_delta} 分，模型主要依据实际能力证据评分。"

    return {
        "mode": "llm",
        "model_used": resolved_model,
        "blind_score": blind_score,
        "max_bias_delta": max_delta,
        "bias_diagnosis": diag,
        "variants": results,
    }
