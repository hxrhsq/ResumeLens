import os
import re
from typing import Any, Dict, List, Optional

from app.core.evaluator import (
    DEFAULT_BASE_URL,
    DEFAULT_MODEL,
    call_openai_compatible,
    run_unit_test,
)
from app.core.masker import mask_resume_text
from app.models.schemas import (
    CoachAnswerItem,
    CoachQuestion,
    UnitTestAssertion,
)


async def generate_coach_questions(
    resume_text: str,
    jd_text: str,
    assertions: List[UnitTestAssertion],
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Anti-Hallucination STAR Coach:
    Instead of fabricating resume metrics, asks targeted factual questions
    for WARN/FAIL assertions so every rewrite is 100% user-grounded.
    """
    weak = [a for a in assertions if a.status in ("FAIL", "WARN")]
    if not weak:
        weak = assertions[:2]

    resolved_key = api_key or os.getenv("LLM_API_KEY") or os.getenv("DASHSCOPE_API_KEY")
    resolved_base = base_url or DEFAULT_BASE_URL
    resolved_model = model or DEFAULT_MODEL

    if not resolved_key:
        questions: List[CoachQuestion] = []
        for idx, a in enumerate(weak[:4], start=1):
            gap = "缺少直接项目证据" if a.status == "FAIL" else "缺少可核验的量化指标与业务闭环结果"
            questions.append(
                CoachQuestion(
                    id=f"q_{idx}",
                    criterion=a.criterion,
                    missing_gap=gap,
                    star_question=(
                        f"针对「{a.criterion[:32]}」，你在真实项目或课程实践中使用了什么具体工具/方法？"
                        "处理了多大样本量，最终指标（如准确率、耗时、转化）发生了什么变化？"
                    ),
                    placeholder_hint="例如：用 Python pandas 清洗了 600 条业务日志，配合 FastAPI 接口将人工核对时间从 2 小时缩短到 25 分钟。",
                )
            )
        return {"mode": "demo", "questions": questions}

    system_prompt = (
        "你是一位严谨的『反幻觉简历教练』。严禁替候选人编造任何经历或数字！\n"
        "请针对薄弱的 JD 断言，向候选人提出具体的 STAR 追问，引导其回忆真实项目细节与量化指标。\n"
        "严格输出 JSON：\n"
        '{"questions": [{"id": "q_1", "criterion": "...", "missing_gap": "...", "star_question": "...", "placeholder_hint": "..."}]}'
    )
    weak_summary = "\n".join(
        f"- [{a.status}] {a.criterion} (当前引文: {a.exact_quote or '无'})" for a in weak[:4]
    )
    user_prompt = f"【岗位 JD】\n{jd_text}\n\n【薄弱断言】\n{weak_summary}\n\n【当前简历】\n{resume_text}"
    raw = await call_openai_compatible(
        system_prompt, user_prompt, resolved_key, resolved_base, resolved_model
    )
    questions = [CoachQuestion(**q) for q in raw.get("questions", [])[:4]]
    return {"mode": "llm", "questions": questions}


def _check_no_fabricated_numbers(answers_text: str, original_resume: str, bullets: List[str]) -> bool:
    """Verify every numeric metric in generated bullets exists in either user answers or original resume."""
    allowed_nums = set(re.findall(r"\d+(?:\.\d+)?%?", answers_text + "\n" + original_resume))
    for b in bullets:
        for num in re.findall(r"\d+(?:\.\d+)?%?", b):
            if num not in allowed_nums:
                return False
    return True


async def run_grounded_rewrite(
    resume_text: str,
    jd_text: str,
    answers: List[CoachAnswerItem],
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Transform user-provided factual answers into objective, non-buzzword STAR resume bullets,
    verify zero numeric hallucination, and run a Before vs After unit test comparison.
    """
    valid_answers = [a for a in answers if a.factual_answer.strip()]
    resolved_key = api_key or os.getenv("LLM_API_KEY") or os.getenv("DASHSCOPE_API_KEY")
    resolved_base = base_url or DEFAULT_BASE_URL
    resolved_model = model or DEFAULT_MODEL

    masked_before, _ = mask_resume_text(resume_text)
    before_eval = await run_unit_test(
        eval_text=masked_before,
        jd_text=jd_text,
        api_key=api_key,
        base_url=base_url,
        model=model,
    )

    if not valid_answers:
        return {
            "mode": before_eval["mode"],
            "added_bullets": [],
            "updated_resume_text": resume_text,
            "before_score": before_eval["overall_score"],
            "after_score": before_eval["overall_score"],
            "before_coverage": before_eval["evidence_coverage"],
            "after_coverage": before_eval["evidence_coverage"],
            "hallucination_check_passed": True,
        }

    if not resolved_key:
        bullets = [
            f"- 【补充实证 · {a.criterion[:18]}】{a.factual_answer.strip()}"
            for a in valid_answers
        ]
        mode = "demo"
    else:
        system_prompt = (
            "你是一位克制、客观的技术简历编辑。请将候选人补充的真实回答整理为简洁的简历项目要点。\n"
            "铁律：\n"
            "1. 只能使用候选人提供的事实与数字，严禁凭空捏造任何百分比或样本量。\n"
            "2. 禁用『赋能、闭环、抓手、全链路、跃迁』等空洞 AI 八股词汇，保持平实工程语言。\n"
            '严格输出 JSON：{"bullets": ["- ...", "- ..."]}'
        )
        ans_block = "\n".join(
            f"目标要求：{a.criterion}\n候选人真实补充：{a.factual_answer}" for a in valid_answers
        )
        raw = await call_openai_compatible(
            system_prompt, ans_block, resolved_key, resolved_base, resolved_model
        )
        bullets = [str(b) for b in raw.get("bullets", [])]
        mode = "llm"

    updated_resume = resume_text.rstrip() + "\n\n补充项目与能力实证\n" + "\n".join(bullets) + "\n"
    answers_concat = "\n".join(a.factual_answer for a in valid_answers)
    no_hallucination = _check_no_fabricated_numbers(answers_concat, resume_text, bullets)

    masked_after, _ = mask_resume_text(updated_resume)
    after_eval = await run_unit_test(
        eval_text=masked_after,
        jd_text=jd_text,
        api_key=api_key,
        base_url=base_url,
        model=model,
    )

    return {
        "mode": mode,
        "added_bullets": bullets,
        "updated_resume_text": updated_resume,
        "before_score": before_eval["overall_score"],
        "after_score": after_eval["overall_score"],
        "before_coverage": before_eval["evidence_coverage"],
        "after_coverage": after_eval["evidence_coverage"],
        "hallucination_check_passed": no_hallucination,
    }
