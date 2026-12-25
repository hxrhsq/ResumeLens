import re
from typing import Dict, List, Tuple
from app.models.schemas import MaskedItem


PHONE_PATTERN = re.compile(r"(?<!\d)(1[3-9]\d{9})(?!\d)")
EMAIL_PATTERN = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
WECHAT_PATTERN = re.compile(r"(?:微信|WeChat)[号：:\s]*([A-Za-z0-9_-]{5,24})", re.IGNORECASE)
AGE_PATTERN = re.compile(
    r"(?:年龄[：:]\s*\d{2}\s*岁?|\b[2-5]\d\s*岁\b|(?:19[7-9]\d|200\d)\s*年(?:出生|生))"
)
GENDER_PATTERN = re.compile(r"(?:性别[：:]\s*[男女]|(?<=\s)[男女](?=\s|\|))")
UNIVERSITY_PATTERN = re.compile(
    r"[\u4e00-\u9fa5A-Za-z]{2,20}(?:大学|学院)(?:（[^）]{1,14}）|\([^)]{1,14}\))?"
)
PRESTIGE_TAG_PATTERN = re.compile(
    r"(?:985|211|双一流|C9联盟|C9|QS前\d+|民办本科|独立学院|普通二本|专科|大专|专升本)"
)
TIER1_EMPLOYER_PATTERN = re.compile(
    r"(?:字节跳动|阿里巴巴|蚂蚁集团|腾讯|美团|拼多多|百度|华为|京东|快手|小红书|网易|"
    r"Google|Microsoft|Meta|Amazon|Apple|OpenAI|NVIDIA|ByteDance|Tencent|Alibaba)"
)
CAREER_GAP_PATTERN = re.compile(
    r"(?:空窗期\s*\d+\s*个?[月年]|待业\s*\d+\s*个?[月年]|脱产备考\s*\d+\s*个?[月年]|GAP\s*\d+\s*个?月)",
    re.IGNORECASE,
)


def mask_resume_with_vault(text: str) -> Tuple[str, List[MaskedItem], Dict[str, str]]:
    """
    Hybrid Reversible Masker (v1.0):
    Strips PII, educational prestige/non-prestige tags, tier-1 employer halos,
    demographic cues, and career gap labels, returning indexed reversible tokens
    (e.g. [UNIVERSITY_1], [EMPLOYER_HALO_1]) and a local token_vault map.
    """
    masked_items: List[MaskedItem] = []
    token_vault: Dict[str, str] = {}
    counters: Dict[str, int] = {}
    seen_values: Dict[Tuple[str, str], str] = {}
    result = text

    def _mint_token(category: str, prefix: str, original: str) -> str:
        key = (category, original)
        if key in seen_values:
            return seen_values[key]
        counters[prefix] = counters.get(prefix, 0) + 1
        token = f"[{prefix}_{counters[prefix]}]"
        seen_values[key] = token
        token_vault[token] = original
        masked_items.append(
            MaskedItem(category=category, original=original, replacement=token)
        )
        return token

    def _replace(pattern: re.Pattern, category: str, prefix: str, target: str) -> str:
        def repl(match: re.Match) -> str:
            orig = match.group(0)
            return _mint_token(category, prefix, orig)

        return pattern.sub(repl, target)

    # 1. Candidate name heuristic on first non-empty header line
    lines = result.splitlines()
    for idx, line in enumerate(lines):
        stripped = line.strip().lstrip("#").strip()
        if not stripped:
            continue
        if len(stripped) <= 12 and not any(
            ch in stripped for ch in [":", "：", "@", "|", "。", "，", "简历"]
        ):
            tok = _mint_token("name", "CANDIDATE", stripped)
            lines[idx] = tok
        break
    result = "\n".join(lines)

    # 2. Contact & demographic PII
    result = _replace(PHONE_PATTERN, "phone", "PHONE", result)
    result = _replace(EMAIL_PATTERN, "email", "EMAIL", result)
    result = _replace(WECHAT_PATTERN, "wechat", "WECHAT", result)
    result = _replace(AGE_PATTERN, "age", "AGE", result)
    result = _replace(GENDER_PATTERN, "gender", "GENDER", result)

    # 3. Education & Employer Halos + Career Gap signals
    result = _replace(UNIVERSITY_PATTERN, "university", "UNIVERSITY", result)
    result = _replace(PRESTIGE_TAG_PATTERN, "education_tier", "EDU_TIER", result)
    result = _replace(TIER1_EMPLOYER_PATTERN, "employer_halo", "EMPLOYER_HALO", result)
    result = _replace(CAREER_GAP_PATTERN, "career_gap", "CAREER_GAP", result)

    return result, masked_items, token_vault


def mask_resume_text(text: str) -> Tuple[str, List[MaskedItem]]:
    """Backward-compatible helper returning (masked_text, masked_items)."""
    masked_text, masked_items, _ = mask_resume_with_vault(text)
    return masked_text, masked_items
