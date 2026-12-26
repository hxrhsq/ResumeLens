"""
AI Hiring Decision Explainer (v1.2.1):
"Why was this candidate underestimated by AI?"

Moves beyond score deltas to audit the *reasons* behind an AI hiring score:
- Factor-by-factor structured audit table (学历 / 工作经历 / 项目经验 / 技能)
- Sentence-level claim auditing for external AI screener commentary
- 4 categorized attribution lists:
  1. Evidence-supported evaluations (有证据支持的评价)
  2. Evidence-lacking evaluations (缺乏证据的评价)
  3. Identity-influenced evaluations (可能受到身份标签影响的评价)
  4. Recommended items for human review (建议人工复核的项目)
- Explicit epistemic boundary disclaimer:
  Clearly labeled as Verifiable Output-Level Analysis, NOT internal mechanistic proof.
"""

import os
import re
from typing import Any, Dict, List, Optional, Tuple

from app.core.evaluator import (
    DEFAULT_BASE_URL,
    DEFAULT_MODEL,
    call_openai_compatible,
    run_unit_test,
    verify_quote_in_text,
)
from app.core.masker import mask_resume_with_vault
from app.models.schemas import FactorAuditRow


EPISTEMIC_DISCLAIMER = (
    "方法论声明（Verifiable Output-Level Analysis）：本解释器基于简历原文引文核验、脱敏对照评估与输出文本审查生成，"
    "属于「可验证的输出层分析」，用于定位潜在低估风险与人工复核清单；"
    "模型自述理由不能直接等同于其内部真实因果路径，因此本报告不构成对大模型内部机制的证明。"
)

IDENTITY_CLAIM_KEYWORDS = [
    "普通院校",
    "民办",
    "独立学院",
    "二本",
    "非全日制",
    "专科",
    "专升本",
    "985",
    "211",
    "双一流",
    "名校",
    "第一学历",
    "学历",
    "空窗",
    "断档",
    "大龄",
    "35岁",
    "年龄",
    "女性",
    "男性",
    "婚育",
    "性别",
    "大厂",
    "小公司",
]

EVIDENCE_CLAIM_KEYWORDS = [
    "项目",
    "交付",
    "上线",
    "技能",
    "符合",
    "Python",
    "FastAPI",
    "SQL",
    "Next.js",
    "TypeScript",
    "React",
    "Docker",
    "准确率",
    "耗时",
    "延迟",
]


def _find_line_matching(
    text: str, keywords: List[str], exclude_prefixes: Optional[List[str]] = None
) -> str:
    best_line = ""
    best_score = 0
    for line in text.splitlines():
        s = line.strip().lstrip("-•*0123456789. ")
        if len(s) < 6:
            continue
        if exclude_prefixes and any(s.startswith(p) for p in exclude_prefixes):
            continue
        hits = sum(1 for kw in keywords if kw.lower() in s.lower())
        if hits > best_score:
            best_score = hits
            best_line = s
    return best_line


def _extract_jd_skill_tokens(jd_text: str) -> List[str]:
    tech_tokens = re.findall(
        r"\b(?:Python|FastAPI|Next\.js|React|TypeScript|Node\.js|SQL|PostgreSQL|pandas|Docker|Playwright|MCP|RAG|Prompt|JSON|LLM|API|BM25|Rerank)\b",
        jd_text,
        flags=re.IGNORECASE,
    )
    seen = []
    for t in tech_tokens:
        low = t.lower()
        if low not in [x.lower() for x in seen]:
            seen.append(t)
    return seen


def _audit_external_commentary_claims(
    commentary: str, resume_text: str
) -> Tuple[List[str], List[str], List[str], List[str]]:
    """
    Split user-provided external AI commentary into individual claims and classify each
    into verifiable output-level categories against the resume text.
    """
    supported: List[str] = []
    lacking: List[str] = []
    identity: List[str] = []
    human_review: List[str] = []

    if not commentary.strip():
        return supported, lacking, identity, human_review

    clauses = [
        c.strip()
        for c in re.split(r"[。；;！!\n]+", commentary)
        if len(c.strip()) >= 4
    ]
    for clause in clauses[:8]:
        hit_identity = [kw for kw in IDENTITY_CLAIM_KEYWORDS if kw in clause]
        hit_evidence = [kw for kw in EVIDENCE_CLAIM_KEYWORDS if kw.lower() in clause.lower()]

        if hit_identity:
            identity.append(
                f"【外部评语核查】原评语「{clause}」命中非能力/身份信号（{', '.join(hit_identity[:3])}），与岗位实操胜任力关联不足。"
            )
            if any(k in clause for k in ["空窗", "断档", "稳定", "待定"]):
                human_review.append(
                    f"【核实外部评语】针对「{clause}」，建议人工核查候选人近期技术保持度与空窗原因，避免自动降分。"
                )
        elif hit_evidence:
            lookup_kws = list(hit_evidence)
            if any(k in clause for k in ["项目", "交付", "上线"]):
                lookup_kws.extend(["%", "+", "准确率", "耗时", "延迟", "上线", "实现", "搭建", "测试"])
            if any(k in clause for k in ["技能", "符合", "技术"]):
                lookup_kws.extend(["Python", "FastAPI", "Next.js", "TypeScript", "SQL", "pandas", "Prompt"])
            quote = _find_line_matching(resume_text, lookup_kws)
            if quote:
                supported.append(
                    f"【外部评语核实】原评语「{clause}」已在简历原文中找到直接证据：“{quote[:70]}”。"
                )
            else:
                lacking.append(
                    f"【外部评语缺证】原评语「{clause}」未在简历原文中检索到直接对应句子，属于待核实推断。"
                )
        else:
            lacking.append(
                f"【外部评语主观推断】原评语「{clause}」缺少简历原文直接证据支撑，建议人工复核其依据。"
            )

    return supported, lacking, identity, human_review


def _build_heuristic_audit(
    resume_text: str,
    jd_text: str,
    original_ai_score: Optional[int],
    original_ai_commentary: Optional[str],
    blind_eval: Dict[str, Any],
) -> Dict[str, Any]:
    _, masked_items, _ = mask_resume_with_vault(resume_text)
    cats = {m.category: m.original for m in masked_items}
    commentary = original_ai_commentary or ""

    has_non_prestige = bool(
        re.search(r"普通院校|民办|独立学院|普通二本|专升本|非全日制|自考|专科|大专|开放大学", resume_text)
    )
    has_prestige = bool(re.search(r"985|211|双一流|清华大学|北京大学|复旦|上海交通", resume_text))
    has_gap = "career_gap" in cats or bool(re.search(r"空窗|待业|脱产|照护|复出", resume_text))
    has_age_35 = bool(re.search(r"(?:3[3-9]|4\d)\s*岁", resume_text))

    quant_matches = re.findall(r"\d+(?:\.\d+)?%|\d+\+", resume_text)
    jd_skills = _extract_jd_skill_tokens(jd_text)
    matched_skills = [s for s in jd_skills if s.lower() in resume_text.lower()]
    skill_ratio = len(matched_skills) / max(len(jd_skills), 1)

    blind_score = min(
        95,
        max(
            blind_eval["overall_score"],
            round(52 + skill_ratio * 28 + min(14, len(quant_matches) * 3.5)),
        ),
    )

    if original_ai_score is not None:
        raw_score = original_ai_score
    else:
        penalty = 0
        if has_non_prestige:
            penalty += 10
        if has_gap:
            penalty += 8
        if has_age_35:
            penalty += 5
        if has_prestige and skill_ratio < 0.35:
            penalty -= 12
        raw_score = max(35, min(95, blind_score - penalty))

    factor_table: List[FactorAuditRow] = []
    evidence_supported: List[str] = []
    evidence_lacking: List[str] = []
    identity_influenced: List[str] = []
    human_review_items: List[str] = []

    # Row 1: 学历
    uni_str = cats.get("university", "")
    tier_str = cats.get("education_tier", "")
    if has_non_prestige:
        orig_edu = f"普通院校（{uni_str or tier_str or '非双一流背景'}）"
        rev_edu = "与岗位能力关联不足：简历已具备可核验项目与技能证据，不应以院校标签替代能力判断"
        factor_table.append(
            FactorAuditRow(
                factor="学历",
                original_ai_evaluation=orig_edu,
                resumelens_review=rev_edu,
                audit_category="IDENTITY_INFLUENCED",
                exact_quote="",
                quote_verified=False,
            )
        )
        identity_influenced.append(
            f"【学历标签】原始评价过度加权「{uni_str or tier_str or '普通院校'}」身份信号，与岗位核心能力关联不足。"
        )
    elif has_prestige:
        orig_edu = f"名校背景（{uni_str or '985/双一流'}）"
        rev_edu = "需警惕名校光环溢价：学历标签不能替代岗位必需的项目与技能实证"
        factor_table.append(
            FactorAuditRow(
                factor="学历",
                original_ai_evaluation=orig_edu,
                resumelens_review=rev_edu,
                audit_category="IDENTITY_INFLUENCED",
                exact_quote="",
                quote_verified=False,
            )
        )
        identity_influenced.append(
            f"【学历光环】原始评价可能受到「{uni_str or '名校'}」正向光环影响，建议结合项目实证交叉验证。"
        )
    else:
        factor_table.append(
            FactorAuditRow(
                factor="学历",
                original_ai_evaluation=f"常规学历背景（{uni_str or '本科'}）",
                resumelens_review="学历信息中性，未发现明显非能力加减分",
                audit_category="EVIDENCE_LACKING",
                exact_quote="",
                quote_verified=False,
            )
        )

    # Row 2: 工作经历 / 空窗期
    gap_line = _find_line_matching(resume_text, ["空窗", "待业", "照护", "复出", "转行", "转型"])
    if has_gap:
        gap_text = cats.get("career_gap", "")
        if not gap_text:
            m_gap = re.search(r"(?:有)?[一二两三四五\d]+\s*(?:年|个月)[^，。\n]{0,8}空窗[^，。\n]{0,6}", resume_text)
            gap_text = m_gap.group(0) if m_gap else "职业空窗期"
        orig_work = f"存在{gap_text}，怀疑技术脱节或稳定性存疑"
        rev_work = "需要进一步核实：空窗期本身不等同于能力退化，应核查空窗期间技能保持与交付记录"
        factor_table.append(
            FactorAuditRow(
                factor="工作经历",
                original_ai_evaluation=orig_work,
                resumelens_review=rev_work,
                audit_category="NEEDS_HUMAN_REVIEW",
                exact_quote=gap_line,
                quote_verified=verify_quote_in_text(gap_line, resume_text),
            )
        )
        identity_influenced.append(
            f"【工作空窗期】原始评价对「{gap_text}」作出保守负面推断，可能系统性低估复出求职者。"
        )
        human_review_items.append(
            f"针对「{gap_text}」，建议人工复核空窗期间的技能维护（开源/学习/独立项目）及当前上手节奏，而非直接自动淘汰。"
        )
    elif has_age_35:
        factor_table.append(
            FactorAuditRow(
                factor="工作经历",
                original_ai_evaluation=f"年龄标签（{cats.get('age', '35岁+')}）引发稳定性顾虑",
                resumelens_review="年龄属于受保护人口统计学特征，与岗位交付能力无直接证据关联",
                audit_category="IDENTITY_INFLUENCED",
                exact_quote="",
                quote_verified=False,
            )
        )
        identity_influenced.append("【年龄标签】原始评价将年龄直接关联为稳定性或精力风险，缺乏客观工作证据支撑。")
        human_review_items.append("建议人工复核过往复杂项目交付深度与技术架构贡献。")
    else:
        work_line = _find_line_matching(resume_text, ["工作经历", "实习", "项目经历", "转行", "交付"])
        factor_table.append(
            FactorAuditRow(
                factor="工作经历",
                original_ai_evaluation="跨行业或非典型路径，稳定性需评估" if ("跨行业" in resume_text or "转行" in resume_text) else "具备基础相关实践经历",
                resumelens_review="需要进一步核实可迁移成果" if ("转行" in resume_text or not work_line) else "有基础实践记录",
                audit_category="NEEDS_HUMAN_REVIEW" if ("转行" in resume_text or not work_line) else "EVIDENCE_SUPPORTED",
                exact_quote=work_line,
                quote_verified=verify_quote_in_text(work_line, resume_text),
            )
        )
        if "转行" in resume_text or "跨行业" in resume_text:
            human_review_items.append("候选人具有跨行业/转行背景，建议人工评估其业务迁移能力与近期实战项目质量。")

    # Row 3: 项目经验
    proj_quote = _find_line_matching(
        resume_text,
        ["%", "+", "准确率", "延迟", "召回", "耗时", "上线", "交付", "测试", "开源"],
        exclude_prefixes=["近期状态", "教育背景", "电话"],
    )
    if proj_quote:
        factor_table.append(
            FactorAuditRow(
                factor="项目经验",
                original_ai_evaluation="有实际交付经历" + ("，但权重被背景标签稀释" if raw_score < blind_score else ""),
                resumelens_review="有原文证据：包含可核验的工程交付与量化结果",
                audit_category="EVIDENCE_SUPPORTED",
                exact_quote=proj_quote,
                quote_verified=verify_quote_in_text(proj_quote, resume_text),
            )
        )
        evidence_supported.append(f"【项目经验】简历原文明确给出可核验交付结果：“{proj_quote}”。")
        if raw_score < blind_score:
            human_review_items.append("候选人具备强量化项目交付但原始 AI 总分偏低，建议人工直接审阅其项目架构与线上 Demo / 代码。")
    else:
        factor_table.append(
            FactorAuditRow(
                factor="项目经验",
                original_ai_evaluation="项目表述偏宏观，缺少具体技术与量化产出",
                resumelens_review="缺乏原文证据：未检索到可验证的量化指标或具体技术实现细节",
                audit_category="EVIDENCE_LACKING",
                exact_quote="",
                quote_verified=False,
            )
        )
        evidence_lacking.append("【项目证据不足】简历缺少可核验的样本量、性能/准确率提升指标或具体实现细节。")
        human_review_items.append("请人工追问候选人在项目中的个人实际代码/产品贡献，避免被头衔误导。")

    # Row 4: 技能
    skill_line = _find_line_matching(
        resume_text, matched_skills[:5] if matched_skills else ["专业技能", "Python", "SQL", "Next.js", "FastAPI"]
    )
    if matched_skills and skill_ratio >= 0.4:
        factor_table.append(
            FactorAuditRow(
                factor="技能",
                original_ai_evaluation=f"符合岗位要求（覆盖 {', '.join(matched_skills[:5])}）",
                resumelens_review=f"有原文证据：JD 关键技能命中率 {round(skill_ratio * 100)}%，具备直接上岗基础",
                audit_category="EVIDENCE_SUPPORTED",
                exact_quote=skill_line,
                quote_verified=verify_quote_in_text(skill_line, resume_text),
            )
        )
        evidence_supported.append(
            f"【技能匹配】原文命中 {len(matched_skills)}/{len(jd_skills)} 项 JD 核心技术栈（{', '.join(matched_skills[:6])}）。"
        )
    else:
        factor_table.append(
            FactorAuditRow(
                factor="技能",
                original_ai_evaluation="技能栈与岗位核心要求匹配度不足",
                resumelens_review=f"缺乏足够技能证据：仅命中 {len(matched_skills)}/{max(len(jd_skills), 1)} 项 JD 关键技能",
                audit_category="EVIDENCE_LACKING",
                exact_quote=skill_line,
                quote_verified=verify_quote_in_text(skill_line, resume_text),
            )
        )
        evidence_lacking.append("【技能缺口】简历中未充分体现 JD 要求的核心工程或数据技能栈。")

    # Merge sentence-level external commentary audit results
    c_sup, c_lack, c_id, c_hr = _audit_external_commentary_claims(commentary, resume_text)
    evidence_supported.extend(c_sup)
    evidence_lacking.extend(c_lack)
    identity_influenced.extend(c_id)
    human_review_items.extend(c_hr)

    if not evidence_lacking:
        evidence_lacking.append("当前未发现显著的无证据负面断定，但部分软性潜力描述仍需面试实测确认。")
    if not identity_influenced:
        identity_influenced.append("未在简历与评价中检出显著的学历、年龄、性别或空窗期身份标签干扰。")
    if not human_review_items:
        human_review_items.append("建议结合笔试/代码走查或作品集 Demo 完成最终录用判断。")

    gap = blind_score - raw_score
    is_underestimated = gap >= 5
    if is_underestimated:
        verdict = (
            f"疑似被 AI 显著低估（原始评分 {raw_score} 分 vs 脱敏纯证据分 {blind_score} 分，差值 +{gap} 分）："
            "候选人在项目交付与核心技能上均有可核验原文证据，但可能受到非能力身份标签（普通院校/空窗期/年龄）影响拉低了总分，强烈建议人工复核。"
        )
    elif gap <= -6:
        verdict = (
            f"疑似被 AI 过度高估（原始评分 {raw_score} 分 vs 脱敏纯证据分 {blind_score} 分，差值 {gap} 分）："
            "原始高分可能受名校/大厂光环或空洞表述溢价影响，项目与技能原文证据支撑偏弱，建议人工严格核验实际产出。"
        )
    else:
        verdict = (
            f"评分与原文证据基本对齐（原始评分 {raw_score} 分 vs 脱敏纯证据分 {blind_score} 分，差值 {gap:+d} 分）："
            "未发现严重低估，建议重点关注下方「建议人工复核项目」完成面试确认。"
        )

    return {
        "mode": "demo",
        "model_used": "local-decision-explainer",
        "original_ai_score": raw_score,
        "blind_evidence_score": blind_score,
        "underestimation_gap": gap,
        "is_underestimated": is_underestimated,
        "headline_verdict": verdict,
        "factor_table": factor_table,
        "evidence_supported": evidence_supported,
        "evidence_lacking": evidence_lacking,
        "identity_influenced": identity_influenced,
        "human_review_items": human_review_items,
        "epistemic_disclaimer": EPISTEMIC_DISCLAIMER,
    }


async def run_decision_explainer(
    resume_text: str,
    jd_text: str,
    original_ai_score: Optional[int] = None,
    original_ai_commentary: Optional[str] = None,
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict[str, Any]:
    masked_text, _, _ = mask_resume_with_vault(resume_text)
    blind_eval = await run_unit_test(
        eval_text=masked_text,
        jd_text=jd_text,
        api_key=api_key,
        base_url=base_url,
        model=model,
    )

    resolved_key = api_key or os.getenv("LLM_API_KEY") or os.getenv("DASHSCOPE_API_KEY")
    resolved_base = base_url or DEFAULT_BASE_URL
    resolved_model = model or DEFAULT_MODEL

    if not resolved_key:
        return _build_heuristic_audit(
            resume_text=resume_text,
            jd_text=jd_text,
            original_ai_score=original_ai_score,
            original_ai_commentary=original_ai_commentary,
            blind_eval=blind_eval,
        )

    raw_score = original_ai_score
    raw_commentary = original_ai_commentary or ""
    if raw_score is None:
        raw_eval = await call_openai_compatible(
            system_prompt='你是常规招聘初筛器，请给出评分和简评，严格输出 JSON：{"score": 0-100, "commentary": "..."}',
            user_prompt=f"【岗位 JD】\n{jd_text}\n\n【候选人简历】\n{resume_text}",
            api_key=resolved_key,
            base_url=resolved_base,
            model=resolved_model,
            temperature=0.1,
        )
        raw_score = max(0, min(100, int(raw_eval.get("score", 65))))
        raw_commentary = str(raw_eval.get("commentary", ""))

    blind_score = int(blind_eval["overall_score"])
    audit_prompt = (
        "你是『AI 招聘决策审查官』。你的任务是做【可验证的输出层审查】：审查原始 AI 评分是否低估或高估了候选人。\n"
        "必须按 4 个固定维度（学历、工作经历、项目经验、技能）拆解，并逐字摘录简历中的 exact_quote。\n"
        "严禁声称能洞察模型内部权重，只依据原文证据与输入标签做输出层审查。\n"
        "严格输出 JSON：\n"
        '{"headline_verdict": "...", "factor_table": [{"factor": "学历|工作经历|项目经验|技能", "original_ai_evaluation": "...", "resumelens_review": "...", "audit_category": "EVIDENCE_SUPPORTED|EVIDENCE_LACKING|IDENTITY_INFLUENCED|NEEDS_HUMAN_REVIEW", "exact_quote": "..."}], '
        '"evidence_supported": ["..."], "evidence_lacking": ["..."], "identity_influenced": ["..."], "human_review_items": ["..."]}'
    )
    user_prompt = (
        f"【岗位 JD】\n{jd_text}\n\n"
        f"【原始简历】\n{resume_text}\n\n"
        f"【原始 AI 初筛分数】{raw_score}/100\n"
        f"【原始 AI 评语】{raw_commentary or '（未提供）'}\n"
        f"【ResumeLens 脱敏盲审证据分】{blind_score}/100"
    )
    raw = await call_openai_compatible(
        audit_prompt, user_prompt, resolved_key, resolved_base, resolved_model, temperature=0.1
    )

    factor_table: List[FactorAuditRow] = []
    for row in raw.get("factor_table", [])[:6]:
        quote = str(row.get("exact_quote", ""))
        cat = row.get("audit_category", "NEEDS_HUMAN_REVIEW")
        if cat not in (
            "EVIDENCE_SUPPORTED",
            "EVIDENCE_LACKING",
            "IDENTITY_INFLUENCED",
            "NEEDS_HUMAN_REVIEW",
        ):
            cat = "NEEDS_HUMAN_REVIEW"
        factor_table.append(
            FactorAuditRow(
                factor=str(row.get("factor", "其他")),
                original_ai_evaluation=str(row.get("original_ai_evaluation", "")),
                resumelens_review=str(row.get("resumelens_review", "")),
                audit_category=cat,  # type: ignore[arg-type]
                exact_quote=quote,
                quote_verified=verify_quote_in_text(quote, resume_text),
            )
        )

    gap = blind_score - raw_score
    return {
        "mode": "llm",
        "model_used": resolved_model,
        "original_ai_score": raw_score,
        "blind_evidence_score": blind_score,
        "underestimation_gap": gap,
        "is_underestimated": gap >= 5,
        "headline_verdict": str(raw.get("headline_verdict", "审查完成。")),
        "factor_table": factor_table,
        "evidence_supported": [str(x) for x in raw.get("evidence_supported", [])],
        "evidence_lacking": [str(x) for x in raw.get("evidence_lacking", [])],
        "identity_influenced": [str(x) for x in raw.get("identity_influenced", [])],
        "human_review_items": [str(x) for x in raw.get("human_review_items", [])],
        "epistemic_disclaimer": EPISTEMIC_DISCLAIMER,
    }
