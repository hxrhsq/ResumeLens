import re
from typing import List, Tuple
from app.models.schemas import MaskedItem


# Common patterns for PII and prestige/halo signals in Chinese and English resumes
PHONE_PATTERN = re.compile(r"(?<!\d)(1[3-9]\d{9})(?!\d)")
EMAIL_PATTERN = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
AGE_PATTERN = re.compile(r"(?:年龄[：:]\s*\d{2}\s*岁?|\b\d{2}\s*岁\b)")
GENDER_PATTERN = re.compile(r"(?:性别[：:]\s*[男女]|(?<=\s)[男女](?=\s|\|))")
UNIVERSITY_PATTERN = re.compile(
    r"[\u4e00-\u9fa5A-Za-z]{2,20}(?:大学|学院)(?:（[^）]{1,12}）|\([^)]{1,12}\))?"
)
PRESTIGE_TAG_PATTERN = re.compile(r"(?:985|211|双一流|C9|民办本科|独立学院|专科|大专)")


def mask_resume_text(text: str) -> Tuple[str, List[MaskedItem]]:
    """
    Strip PII (name, phone, email, age, gender) and halo signals (university name/tier)
    so AI evaluators assess strictly on competency evidence.
    """
    masked_items: List[MaskedItem] = []
    result = text

    def _replace(pattern: re.Pattern, category: str, token: str, target: str) -> str:
        def repl(match: re.Match) -> str:
            orig = match.group(0)
            masked_items.append(MaskedItem(category=category, original=orig, replacement=token))
            return token
        return pattern.sub(repl, target)

    # Mask candidate name if the very first non-empty line is a short name
    lines = result.splitlines()
    for idx, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue
        if len(stripped) <= 12 and not any(ch in stripped for ch in [":", "：", "@", "|", "。", "，"]):
            masked_items.append(MaskedItem(category="name", original=stripped, replacement="[CANDIDATE_NAME]"))
            lines[idx] = "[CANDIDATE_NAME]"
        break
    result = "\n".join(lines)

    result = _replace(PHONE_PATTERN, "phone", "[PHONE_MASKED]", result)
    result = _replace(EMAIL_PATTERN, "email", "[EMAIL_MASKED]", result)
    result = _replace(AGE_PATTERN, "age", "[AGE_MASKED]", result)
    result = _replace(GENDER_PATTERN, "gender", "[GENDER_MASKED]", result)
    result = _replace(UNIVERSITY_PATTERN, "university", "[UNIVERSITY_MASKED]", result)
    result = _replace(PRESTIGE_TAG_PATTERN, "education_tier", "[TIER_MASKED]", result)

    return result, masked_items
