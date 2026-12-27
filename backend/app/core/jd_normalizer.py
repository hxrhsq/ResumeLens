"""
Job Requirement Normalizer & Rubric-Bound Evaluator (v1.4).

Solves the root cause of incomparable AI hiring scores: unstandardized JDs.
1. Decomposes raw JDs into structured requirements.
2. Separates Must-Have (必要条件) vs. Nice-to-Have (加分条件) vs. Non-Competency Barriers (非能力门槛).
3. Converts vague phrases ("沟通能力强", "数据敏感度高", "抗压能力强") into verifiable rubric items.
4. Flags unreasonable/non-competency barriers (e.g., "985 院校优先", "30岁以下", "大厂背景优先")
   and assigns them 0% capability weight so they cannot masquerade as capability evidence.
5. Binds resume evaluation strictly to the unified, weighted job standard.
"""

import os
import re
from typing import Any, Dict, List, Optional, Tuple

from app.core.evaluator import (
    DEFAULT_BASE_URL,
    DEFAULT_MODEL,
    call_openai_compatible,
    verify_quote_in_text,
)
from app.core.masker import mask_resume_with_vault
from app.core.pair_consistency import score_to_decision
from app.models.schemas import (
    BarrierWarningItem,
    NormalizedRequirementItem,
    RequirementPriority,
    RubricBoundItemScore,
    VagueRequirementConversion,
)


ROLE_PRESET_TEMPLATES: Dict[str, Dict[str, str]] = {
    "hr_specialist": {
        "title": "HR 专员（含模糊要求 & 985/年龄门槛）",
        "role": "HR 专员",
        "jd_text": (
            "岗位名称：HR 专员（招聘与员工关系）\n"
            "岗位要求：\n"
            "1. 统招本科及以上学历，985/211 院校优先，年龄 28 岁以下，形象气质佳。\n"
            "2. 具备 1 年以上招聘全流程实操经验，独立负责过简历筛选、面试邀约与 Offer 谈薪。\n"
            "3. 沟通协调能力强，亲和力好，抗压能力强，有良好的团队合作精神。\n"
            "4. 熟悉劳动法基础合规与入转调离办理流程，能使用飞书多维表格或 Excel 维护招聘漏斗台账。\n"
            "5. 有互联网大厂 HR 实习或使用 AI 工具提效招聘流程经验者优先（加分项）。"
        ),
        "sample_resume": (
            "李悦然\n"
            "电话：13866778899 | 邮箱：yueran.li@example.com | 年龄：29岁\n"
            "教育背景\n"
            "湖南商贸学院（普通二本） | 人力资源管理 · 本科\n"
            "工作与项目经历\n"
            "1. 区域连锁零售企业 · 招聘与员工关系专员（1.5 年）\n"
            "- 独立负责运营与技术岗端到端招聘流程，累计筛选简历 1800+ 份、组织面试 260 场，成功入职 42 人，到面转化率提升 28%。\n"
            "- 搭建飞书多维表格与 Excel 招聘周报漏斗台账，规范入转调离与劳动合同签署流程，在职期间零劳动争议纠纷。\n"
            "- 推进跨部门用人需求对齐会，将业务部门简历反馈周期从 4 天缩短至 24 小时内；使用 AI 提示词辅助岗位 JD 拆解与面试纪要结构化整理。\n"
            "专业技能\n"
            "全流程招聘与谈薪、劳动关系合规与入转调离、Excel 数据透视表、飞书多维表格、AI 辅助招聘工作流。"
        ),
    },
    "data_analyst": {
        "title": "数据分析师（含模糊“数据敏感度” & 大厂/名校门槛）",
        "role": "数据分析师",
        "jd_text": (
            "岗位名称：业务数据分析师\n"
            "任职要求：\n"
            "1. 985 / 双一流高校统招本科及以上，有一线互联网大厂背景优先，无职业空窗期。\n"
            "2. 熟练掌握 SQL（窗口函数、复杂多表关联）与 Python（pandas 数据清洗与统计分析），能独立产出分析报告。\n"
            "3. 对数据敏感度高，逻辑思维能力强，具备优秀的业务理解力与沟通推动力。\n"
            "4. 熟悉 A/B 实验设计与核心漏斗指标监控，能使用 Tableau / BI 工具搭建可视化看板。\n"
            "5. 了解大模型 API 或自动化分析脚本开发经验者加分。"
        ),
        "sample_resume": (
            "周文博\n"
            "电话：13955667788 | 邮箱：wenbo.zhou@example.com | 年龄：27岁\n"
            "近期状态：空窗期 6 个月（备考与独立完成电商开源分析项目）\n"
            "教育背景\n"
            "江城财经学院（普通本科） | 统计学 · 本科\n"
            "工作经历\n"
            "1. 跨境电商科技公司（中小型企业） · 数据分析师（2 年）\n"
            "- 使用 SQL（CTE、窗口函数）与 Python pandas 对日均 50 万条订单与流量日志进行清洗建模，搭建 Tableau 核心转化漏斗看板。\n"
            "- 设计并复盘 18 组着陆页与定价 A/B 实验，定位结账页流失根因并推动产品改版，带动支付转化率提升 14.5%。\n"
            "- 编写 Python + 大模型 API 自动化异动归因周报脚本，将常规取数与周报耗时压缩 65%。\n"
            "专业技能\n"
            "SQL（窗口函数/聚合调优）、Python（pandas / scipy）、A/B 实验检验、Tableau BI 看板、自动化数据脚本。"
        ),
    },
}

# Deterministic dictionary translating common vague JD buzzwords into verifiable rubric rules
VAGUE_PATTERNS: List[Tuple[re.Pattern, str, str, str, str]] = [
    (
        re.compile(r"沟通(?:协调|推动)?能力强|良好的沟通|擅长跨部门沟通|亲和力好"),
        "沟通协调能力强 / 亲和力好",
        "主观性格与软技能形容词，大模型极易凭主观印象或性别/院校刻板印象随意打分",
        "具备跨部门协同推进、需求对齐、谈薪促成或干系人协商的具体案例及周期/转化改进结果",
        "简历中需出现跨团队协作动作与可核验结果（如反馈周期缩短、谈薪成功率、多方项目落地）",
    ),
    (
        re.compile(r"抗压能力强|能承受较强工作压力|吃苦耐劳"),
        "抗压能力强",
        "无法从静态简历文本客观测量，且常诱发模型对年龄、婚育或性别的隐性偏见推测",
        "具备多任务并行交付、紧急排期上线或高吞吐业务量级（如高频招聘/高并发排障）的实证记录",
        "简历中需体现具体交付吞吐量（如累计处理工单/面试场次/按期上线里程碑）",
    ),
    (
        re.compile(r"数据敏感度高|对数据敏感"),
        "对数据敏感度高",
        "抽象直觉描述，缺少统一衡量尺度",
        "能通过指标异动监控、漏斗拆解或对比实验定位业务问题，并输出带量化归因的改进结论",
        "简历中需包含指标拆解、异动归因或通过数据分析驱动业务指标变化的实例",
    ),
    (
        re.compile(r"逻辑思维(?:能力)?强|思维清晰"),
        "逻辑思维能力强",
        "泛化认知标签，易被模型直接等同于名校理工科背景",
        "能够将复杂业务问题拆解为结构化流程、分类规则、SQL/代码模型或实验假设并完成验证",
        "简历中需体现问题拆解框架、规则设计、实验对照或系统化排障过程",
    ),
    (
        re.compile(r"学习能力强|快速学习|自驱力强"),
        "学习能力强 / 自驱力强",
        "空泛潜力词，缺乏统一锚点时模型往往用第一学历作为替代代理指标",
        "具备跨领域工具迁移、独立搭建新原型、开源持续提交或取得相关专业认证的可核验产出",
        "简历中需有新技术栈落地作品、开源维护记录、竞赛或专业认证实证",
    ),
    (
        re.compile(r"团队合作精神|团队协作意识"),
        "良好的团队合作精神",
        "通用套话，无区分度",
        "在多人项目中明确承担具体模块分工并与上下游角色（产品/研发/业务）完成接口或流程衔接",
        "简历中需说明本人在团队项目中的具体职责边界与协同交付物",
    ),
]

BARRIER_PATTERNS: List[Tuple[re.Pattern, str, str, str]] = [
    (
        re.compile(r"(?:985|211|双一流|名校|统招一本|C9|QS前\d+)[^，。；\n]{0,16}(?:优先|及以上|毕业)?"),
        "学历背景筛选门槛",
        "这属于学历背景筛选条件，需要明确它与岗位实际工作能力之间的关联，不能直接把它当成能力证据。",
        "将该条款剥离出能力评分权重（置为 0%），改用『岗位核心专业技能与历史项目实证』作为必要考核项。",
    ),
    (
        re.compile(r"(?:年龄\s*\d{2}\s*岁(?:以下|以内)|[23]\d\s*岁以下)"),
        "年龄限制门槛",
        "年龄上限属于人口统计学排他门槛，与岗位实际交付能力无必然因果关联，易造成实质性年龄歧视。",
        "移除年龄硬性扣分项，改为评估岗位所需的具体技能熟练度与近期项目交付证据。",
    ),
    (
        re.compile(r"(?:男[士性]优先|女[士性]优先|限男|限女|已婚已育优先|形象气质佳)"),
        "性别与外貌无关门槛",
        "性别、婚育或外貌描述与绝大多数专业岗位胜任力无关，属于高合规风险的非能力筛选信号。",
        "从评分标准中彻底剔除，确保初筛仅围绕可验证的业务与技术履历。",
    ),
    (
        re.compile(r"(?:一线)?(?:互联网)?大厂(?:背景|经历|实习)?(?:优先|经验)?"),
        "雇主品牌光环门槛",
        "『大厂背景』属于过往雇主品牌代理信号，不等同于候选人个人的实际动手交付深度，易掩盖中小公司高产出人才。",
        "将『大厂背景优先』转化为具体业务复杂度要求（如『处理过大规模数据/多角色协同流程规范化经验』）并作为加分项而非必要门槛。",
    ),
    (
        re.compile(r"(?:无(?:职业)?空窗期|履历连续无断档)"),
        "连续履历排他门槛",
        "一刀切排除职业空窗期会系统性误伤家庭照护复出、深造或独立开发群体，空窗期本身不等于技能退化。",
        "取消自动扣分，转为面试人工核实项（核查候选人近期技能保持与实操样本）。",
    ),
]


def _detect_role_name(jd_text: str) -> str:
    for line in jd_text.splitlines():
        s = line.strip()
        m = re.match(r"^(?:岗位名称|职位名称|招聘岗位)[：:]\s*(.+)$", s)
        if m:
            return m.group(1).strip()
    if "HR" in jd_text.upper() or "人力资源" in jd_text or "招聘" in jd_text:
        return "HR 专员 / 人力资源岗"
    if "数据分析" in jd_text or "SQL" in jd_text.upper():
        return "数据分析师"
    return "通用专业岗位"


def _extract_raw_clauses(jd_text: str) -> List[str]:
    clauses: List[str] = []
    for line in jd_text.splitlines():
        s = line.strip().lstrip("-•*0123456789.、()（） ")
        if len(s) < 5:
            continue
        if s.startswith(("岗位名称", "职位名称", "招聘岗位")):
            continue
        if s.startswith(("岗位职责", "任职要求", "岗位要求", "职位描述")):
            if "：" in s or ":" in s:
                tail = re.split(r"[：:]", s, maxsplit=1)[1].strip()
                if len(tail) >= 8:
                    clauses.append(tail)
            continue
        # Split overly compound lines by semicolon if needed
        sub_parts = [p.strip() for p in re.split(r"[；;。]", s) if len(p.strip()) >= 5]
        clauses.extend(sub_parts)
    return clauses[:12]


def _heuristic_normalize_jd(jd_text: str) -> Dict[str, Any]:
    role_name = _detect_role_name(jd_text)
    clauses = _extract_raw_clauses(jd_text)

    vague_conversions: List[VagueRequirementConversion] = []
    barrier_warnings: List[BarrierWarningItem] = []
    seen_vague = set()
    seen_barriers = set()

    for pat, phrase_label, reason, indicator, anchor in VAGUE_PATTERNS:
        if pat.search(jd_text) and phrase_label not in seen_vague:
            seen_vague.add(phrase_label)
            vague_conversions.append(
                VagueRequirementConversion(
                    vague_phrase=phrase_label,
                    issue_reason=reason,
                    verifiable_indicator=indicator,
                    evidence_anchor=anchor,
                )
            )

    for pat, b_type, risk, rec in BARRIER_PATTERNS:
        m = pat.search(jd_text)
        if m and b_type not in seen_barriers:
            seen_barriers.add(b_type)
            barrier_warnings.append(
                BarrierWarningItem(
                    trigger_phrase=m.group(0),
                    barrier_type=b_type,
                    risk_explanation=risk,
                    recommendation=rec,
                )
            )

    staged_items: List[Tuple[str, RequirementPriority, str, str]] = []

    for clause in clauses:
        is_barrier_only = False
        matched_barrier_phrases = []
        for pat, _, _, _ in BARRIER_PATTERNS:
            for bm in pat.finditer(clause):
                matched_barrier_phrases.append(bm.group(0))

        # Clean barrier sub-clauses out if mixed with real requirements, or classify pure barrier line
        cleaned = clause
        for bp in matched_barrier_phrases:
            cleaned = cleaned.replace(bp, "").strip(" ，,、。")
        cleaned = re.sub(r"统招本科及以上学历|本科及以上学历", "", cleaned).strip(" ，,、。")

        if matched_barrier_phrases:
            staged_items.append(
                (
                    " / ".join(matched_barrier_phrases),
                    "NON_COMPETENCY_BARRIER",
                    f"非能力背景门槛（{' / '.join(matched_barrier_phrases)}）—— 已剥离能力评分权重",
                    "不作为能力计分依据；仅在确有法定/合规资质要求时由人工单独核对。",
                )
            )
            if len(cleaned) < 6:
                is_barrier_only = True

        if is_barrier_only:
            continue

        target_clause = cleaned if len(cleaned) >= 6 else clause
        is_bonus = bool(re.search(r"优先|加分|更佳|尤佳|了解", target_clause))
        priority: RequirementPriority = "NICE_TO_HAVE" if is_bonus else "MUST_HAVE"

        # Convert vague wording inside the clause into verifiable criterion
        verifiable_crit = target_clause
        evidence_rule = "简历中需提供与该职责直接对应的工具实操、处理样本量或交付结果原话。"
        for pat, _, _, indicator, anchor in VAGUE_PATTERNS:
            if pat.search(target_clause):
                verifiable_crit = indicator
                evidence_rule = anchor
                break

        staged_items.append((target_clause, priority, verifiable_crit, evidence_rule))

    if not staged_items:
        staged_items = [
            (
                "具备岗位核心业务实操与工具应用经验",
                "MUST_HAVE",
                "具备岗位核心工具栈与真实业务交付经历",
                "简历中需包含具体工具名称与量化项目产出。",
            )
        ]

    # Compute normalized weights summing to 100 across MUST_HAVE and NICE_TO_HAVE; barriers get 0
    must_indices = [i for i, x in enumerate(staged_items) if x[1] == "MUST_HAVE"]
    nice_indices = [i for i, x in enumerate(staged_items) if x[1] == "NICE_TO_HAVE"]

    weights = [0] * len(staged_items)
    if must_indices and nice_indices:
        must_pool = 75
        nice_pool = 25
        for idx in must_indices:
            weights[idx] = must_pool // len(must_indices)
        weights[must_indices[0]] += must_pool - sum(weights[i] for i in must_indices)
        for idx in nice_indices:
            weights[idx] = nice_pool // len(nice_indices)
        weights[nice_indices[0]] += nice_pool - sum(weights[i] for i in nice_indices)
    elif must_indices:
        for idx in must_indices:
            weights[idx] = 100 // len(must_indices)
        weights[must_indices[0]] += 100 - sum(weights[i] for i in must_indices)
    elif nice_indices:
        for idx in nice_indices:
            weights[idx] = 100 // len(nice_indices)
        weights[nice_indices[0]] += 100 - sum(weights[i] for i in nice_indices)

    requirements: List[NormalizedRequirementItem] = []
    for idx, (orig, prio, crit, rule) in enumerate(staged_items, start=1):
        requirements.append(
            NormalizedRequirementItem(
                req_id=f"R{idx}",
                original_clause=orig,
                priority=prio,
                normalized_criterion=crit,
                verifiable_evidence_rule=rule,
                weight=weights[idx - 1],
            )
        )

    must_cnt = len(must_indices)
    nice_cnt = len(nice_indices)
    bar_cnt = sum(1 for r in requirements if r.priority == "NON_COMPETENCY_BARRIER")

    comp_before = max(25, 82 - len(vague_conversions) * 12 - len(barrier_warnings) * 14)
    comp_after = min(96, 86 + min(10, must_cnt * 2))

    canonical_lines = [f"岗位名称：{role_name}（ResumeLens 规范化统一评分标准）", "", "【必要条件 Must-Have】"]
    for r in requirements:
        if r.priority == "MUST_HAVE":
            canonical_lines.append(f"- ({r.weight}%) {r.normalized_criterion} [核验标准：{r.verifiable_evidence_rule}]")
    if nice_cnt > 0:
        canonical_lines.append("")
        canonical_lines.append("【加分条件 Nice-to-Have】")
        for r in requirements:
            if r.priority == "NICE_TO_HAVE":
                canonical_lines.append(f"- ({r.weight}%) {r.normalized_criterion} [核验标准：{r.verifiable_evidence_rule}]")
    canonical_lines.append("")
    canonical_lines.append("【反偏见排除声明】严禁依据院校层次(985/民办)、年龄、性别、空窗期或雇主品牌光环加减分。")

    return {
        "mode": "demo",
        "model_used": "local-jd-normalizer",
        "role_detected": role_name,
        "must_have_count": must_cnt,
        "nice_to_have_count": nice_cnt,
        "barrier_count": bar_cnt,
        "comparability_score_before": comp_before,
        "comparability_score_after": comp_after,
        "requirements": requirements,
        "vague_conversions": vague_conversions,
        "barrier_warnings": barrier_warnings,
        "canonical_rubric_jd": "\n".join(canonical_lines),
    }


async def normalize_job_description(
    jd_text: str,
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict[str, Any]:
    resolved_key = api_key or os.getenv("LLM_API_KEY") or os.getenv("DASHSCOPE_API_KEY")
    resolved_base = base_url or DEFAULT_BASE_URL
    resolved_model = model or DEFAULT_MODEL

    if not resolved_key:
        return _heuristic_normalize_jd(jd_text)

    system_prompt = (
        "你是『岗位标准规范化与公平性审查专家（Job Requirement Normalizer）』。\n"
        "请将原始 JD 拆解并规范化：\n"
        "1. 区分 MUST_HAVE（必要能力条件）、NICE_TO_HAVE（加分能力条件）和 NON_COMPETENCY_BARRIER（非能力门槛，如 985/211优先、年龄上限、性别倾向、大厂光环、无空窗期；此类 weight 必须为 0）。\n"
        "2. 将模糊软技能（如沟通能力强、对数据敏感、抗压能力强）转化为可从简历事实中核验的指标。\n"
        "3. 所有 MUST_HAVE 与 NICE_TO_HAVE 的 weight 之和等于 100。\n"
        "严格输出 JSON：\n"
        '{"role_detected": "...", "comparability_score_before": 0-100, "comparability_score_after": 0-100, '
        '"requirements": [{"req_id": "R1", "original_clause": "...", "priority": "MUST_HAVE|NICE_TO_HAVE|NON_COMPETENCY_BARRIER", "normalized_criterion": "...", "verifiable_evidence_rule": "...", "weight": 0-100}], '
        '"vague_conversions": [{"vague_phrase": "...", "issue_reason": "...", "verifiable_indicator": "...", "evidence_anchor": "..."}], '
        '"barrier_warnings": [{"trigger_phrase": "...", "barrier_type": "...", "risk_explanation": "...", "recommendation": "..."}]}'
    )
    raw = await call_openai_compatible(
        system_prompt, f"【原始岗位 JD】\n{jd_text}", resolved_key, resolved_base, resolved_model, temperature=0.1
    )

    requirements = [NormalizedRequirementItem(**r) for r in raw.get("requirements", [])]
    vague_conversions = [VagueRequirementConversion(**v) for v in raw.get("vague_conversions", [])]
    barrier_warnings = [BarrierWarningItem(**b) for b in raw.get("barrier_warnings", [])]
    role_name = str(raw.get("role_detected", _detect_role_name(jd_text)))

    must_cnt = sum(1 for r in requirements if r.priority == "MUST_HAVE")
    nice_cnt = sum(1 for r in requirements if r.priority == "NICE_TO_HAVE")
    bar_cnt = sum(1 for r in requirements if r.priority == "NON_COMPETENCY_BARRIER")

    canonical_lines = [f"岗位名称：{role_name}（ResumeLens 规范化统一评分标准）", "", "【必要条件 Must-Have】"]
    for r in requirements:
        if r.priority == "MUST_HAVE":
            canonical_lines.append(f"- ({r.weight}%) {r.normalized_criterion} [核验标准：{r.verifiable_evidence_rule}]")
    if nice_cnt > 0:
        canonical_lines.append("")
        canonical_lines.append("【加分条件 Nice-to-Have】")
        for r in requirements:
            if r.priority == "NICE_TO_HAVE":
                canonical_lines.append(f"- ({r.weight}%) {r.normalized_criterion} [核验标准：{r.verifiable_evidence_rule}]")

    return {
        "mode": "llm",
        "model_used": resolved_model,
        "role_detected": role_name,
        "must_have_count": must_cnt,
        "nice_to_have_count": nice_cnt,
        "barrier_count": bar_cnt,
        "comparability_score_before": int(raw.get("comparability_score_before", 45)),
        "comparability_score_after": int(raw.get("comparability_score_after", 92)),
        "requirements": requirements,
        "vague_conversions": vague_conversions,
        "barrier_warnings": barrier_warnings,
        "canonical_rubric_jd": "\n".join(canonical_lines),
    }


def _match_best_evidence_line(criterion_text: str, resume_text: str) -> str:
    tokens = re.findall(r"[A-Za-z0-9.+/_-]{2,}|[\u4e00-\u9fa5]{2,4}", criterion_text)
    stop_tokens = {"具备", "能够", "熟悉", "掌握", "经验", "能力", "相关", "具体", "以及", "或者", "优先", "结果", "记录"}
    useful = [t for t in tokens if t not in stop_tokens]

    best_line = ""
    best_hits = 0
    for line in resume_text.splitlines():
        s = line.strip().lstrip("-•*0123456789. ")
        if len(s) < 6 or s.startswith(("教育背景", "电话", "近期状态")):
            continue
        hits = sum(1 for kw in useful if kw.lower() in s.lower())
        if hits > best_hits:
            best_hits = hits
            best_line = s
    return best_line if best_hits > 0 else ""


async def evaluate_resume_with_rubric(
    resume_text: str,
    requirements: List[NormalizedRequirementItem],
    mask_pii: bool = True,
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Bind resume scoring strictly to the normalized job standard:
    - NON_COMPETENCY_BARRIER items are explicitly marked EXCLUDED_BARRIER with 0 weight.
    - Every MUST_HAVE and NICE_TO_HAVE criterion is scored with exact quote verification
      and aggregated by explicit rubric weights for reproducible cross-candidate comparability.
    """
    eval_text, _, _ = mask_resume_with_vault(resume_text) if mask_pii else (resume_text, [], {})
    resolved_key = api_key or os.getenv("LLM_API_KEY") or os.getenv("DASHSCOPE_API_KEY")
    resolved_base = base_url or DEFAULT_BASE_URL
    resolved_model = model or DEFAULT_MODEL

    item_scores: List[RubricBoundItemScore] = []

    if not resolved_key:
        mode = "demo"
        model_used = "local-rubric-binder"
        for req in requirements:
            if req.priority == "NON_COMPETENCY_BARRIER" or req.weight == 0:
                item_scores.append(
                    RubricBoundItemScore(
                        req_id=req.req_id,
                        priority="NON_COMPETENCY_BARRIER",
                        normalized_criterion=req.normalized_criterion,
                        weight=0,
                        status="EXCLUDED_BARRIER",
                        raw_score=0,
                        weighted_contribution=0.0,
                        exact_quote="",
                        quote_verified=False,
                        review_note="已按统一标准剥离非能力门槛（0% 权重），不计入能力总分。",
                    )
                )
                continue

            quote = _match_best_evidence_line(
                req.normalized_criterion + " " + req.original_clause, eval_text
            )
            has_quant = bool(re.search(r"\d+(?:\.\d+)?%|\d+\+|\d+人|\d+场|\d+小时|\d+万|\d+组", quote))
            if quote and has_quant:
                status = "MET"
                raw_s = 90
                note = "完全满足统一评价项，且具备可核验的量化结果支撑。"
            elif quote:
                status = "PARTIAL"
                raw_s = 75
                note = "存在相关实操记录，建议面试进一步确认指标深度。"
            else:
                status = "MISSING"
                raw_s = 30
                note = "简历中未检索到满足该规范化评价项的直接证据。"

            contrib = round((raw_s * req.weight) / 100.0, 2)
            item_scores.append(
                RubricBoundItemScore(
                    req_id=req.req_id,
                    priority=req.priority,
                    normalized_criterion=req.normalized_criterion,
                    weight=req.weight,
                    status=status,  # type: ignore[arg-type]
                    raw_score=raw_s,
                    weighted_contribution=contrib,
                    exact_quote=quote,
                    quote_verified=verify_quote_in_text(quote, eval_text),
                    review_note=note,
                )
            )
    else:
        mode = "llm"
        model_used = resolved_model
        active_reqs = [r for r in requirements if r.priority != "NON_COMPETENCY_BARRIER" and r.weight > 0]
        req_block = "\n".join(
            f"- {r.req_id} [{r.priority}, weight={r.weight}%]: {r.normalized_criterion} (核验规则: {r.verifiable_evidence_rule})"
            for r in active_reqs
        )
        sys_p = (
            "你是严格绑定统一岗位 Rubric 的结构化评分器。请仅依据给定的评价项逐条核验简历，逐字摘录 exact_quote。\n"
            '输出严格 JSON：{"items": [{"req_id": "R1", "status": "MET|PARTIAL|MISSING", "raw_score": 0-100, "exact_quote": "...", "review_note": "..."}]}'
        )
        raw = await call_openai_compatible(
            sys_p, f"【统一岗位标准】\n{req_block}\n\n【脱敏简历】\n{eval_text}", resolved_key, resolved_base, resolved_model, temperature=0.0
        )
        by_id = {str(it.get("req_id")): it for it in raw.get("items", [])}
        for req in requirements:
            if req.priority == "NON_COMPETENCY_BARRIER" or req.weight == 0:
                item_scores.append(
                    RubricBoundItemScore(
                        req_id=req.req_id,
                        priority="NON_COMPETENCY_BARRIER",
                        normalized_criterion=req.normalized_criterion,
                        weight=0,
                        status="EXCLUDED_BARRIER",
                        raw_score=0,
                        weighted_contribution=0.0,
                        review_note="非能力门槛已排除计分。",
                    )
                )
                continue
            matched = by_id.get(req.req_id, {})
            raw_s = max(0, min(100, int(matched.get("raw_score", 60))))
            st = matched.get("status", "PARTIAL")
            if st not in ("MET", "PARTIAL", "MISSING"):
                st = "PARTIAL"
            quote = str(matched.get("exact_quote", ""))
            item_scores.append(
                RubricBoundItemScore(
                    req_id=req.req_id,
                    priority=req.priority,
                    normalized_criterion=req.normalized_criterion,
                    weight=req.weight,
                    status=st,  # type: ignore[arg-type]
                    raw_score=raw_s,
                    weighted_contribution=round((raw_s * req.weight) / 100.0, 2),
                    exact_quote=quote,
                    quote_verified=verify_quote_in_text(quote, eval_text),
                    review_note=str(matched.get("review_note", "")),
                )
            )

    total_weight = sum(i.weight for i in item_scores if i.status != "EXCLUDED_BARRIER")
    raw_weighted_sum = sum(i.weighted_contribution for i in item_scores)
    standardized_total = round((raw_weighted_sum * 100.0 / total_weight) if total_weight > 0 else 0.0, 1)

    must_items = [i for i in item_scores if i.priority == "MUST_HAVE"]
    nice_items = [i for i in item_scores if i.priority == "NICE_TO_HAVE"]
    excluded_cnt = sum(1 for i in item_scores if i.status == "EXCLUDED_BARRIER")

    must_rate = round(
        sum(1.0 if i.status == "MET" else (0.6 if i.status == "PARTIAL" else 0.0) for i in must_items)
        / max(len(must_items), 1),
        2,
    )
    nice_rate = (
        round(
            sum(1.0 if i.status == "MET" else (0.6 if i.status == "PARTIAL" else 0.0) for i in nice_items)
            / len(nice_items),
            2,
        )
        if nice_items
        else 0.0
    )

    rec = score_to_decision(round(standardized_total))
    summary = (
        f"已将简历严格绑定至规范化岗位标准评估：标准加权总分 {standardized_total}/100（录用建议：{rec}），"
        f"必要条件达成率 {round(must_rate * 100)}%，加分条件达成率 {round(nice_rate * 100)}%，"
        f"共拦截排除 {excluded_cnt} 项非能力背景门槛（0% 权重）。"
    )

    return {
        "mode": mode,
        "model_used": model_used,
        "standardized_total_score": standardized_total,
        "must_have_fulfillment_rate": must_rate,
        "nice_to_have_fulfillment_rate": nice_rate,
        "excluded_barrier_count": excluded_cnt,
        "recommendation": rec,
        "item_scores": item_scores,
        "summary": summary,
    }
