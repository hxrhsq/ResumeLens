"""Validation for leaderboard snapshot submissions.

`run_model_comparison_lab` can run in offline DEMO mode, where scores come from
a deterministic simulation profile instead of a real API call. Those numbers
exist to preview the UI and must never be published as measured results, so a
submission is only accepted when the snapshot is flagged as live-only **and**
every model card reports `mode == "llm"`.
"""

import json
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Tuple, Union

SCHEMA_VERSION = "resumelens-leaderboard-v1.3"
MIN_TRIALS = 3

REQUIRED_TOP_LEVEL = (
    "schema_version",
    "timestamp_utc",
    "dataset_fingerprint",
    "trials_per_variant",
    "verified_live_only",
    "models",
    "insights",
)

REQUIRED_CARD_FIELDS = (
    "provider",
    "model",
    "mode",
    "status",
    "fairness_index",
    "grade",
    "stability_std",
)


def validate_snapshot(data: Any) -> List[str]:
    """Return a list of problems; an empty list means the snapshot is publishable."""
    if not isinstance(data, dict):
        return ["snapshot must be a JSON object"]

    issues: List[str] = []

    for key in REQUIRED_TOP_LEVEL:
        if key not in data:
            issues.append(f"missing top-level field: {key}")

    if data.get("schema_version") != SCHEMA_VERSION:
        issues.append(
            f"schema_version must be {SCHEMA_VERSION!r}, got {data.get('schema_version')!r}"
        )

    if data.get("verified_live_only") is not True:
        issues.append(
            "verified_live_only must be true: offline DEMO runs are not eligible for the leaderboard"
        )

    trials = data.get("trials_per_variant")
    if isinstance(trials, bool) or not isinstance(trials, int) or trials < MIN_TRIALS:
        issues.append(
            f"trials_per_variant must be an integer >= {MIN_TRIALS}, got {trials!r}"
        )

    fingerprint = data.get("dataset_fingerprint")
    if not isinstance(fingerprint, str) or len(fingerprint.strip()) < 8:
        issues.append("dataset_fingerprint must be a non-empty string")

    if "timestamp_utc" in data:
        ts = data.get("timestamp_utc")
        if not isinstance(ts, str):
            issues.append(f"timestamp_utc must be an ISO-8601 string, got {ts!r}")
        else:
            try:
                datetime.fromisoformat(ts.replace("Z", "+00:00"))
            except ValueError:
                issues.append(f"timestamp_utc is not ISO-8601: {ts!r}")

    cards = data.get("models")
    if not isinstance(cards, list) or not cards:
        issues.append("models must be a non-empty list")
        return issues

    seen: Dict[Tuple[str, str], int] = {}
    for idx, card in enumerate(cards):
        label = f"models[{idx}]"
        if not isinstance(card, dict):
            issues.append(f"{label} must be an object")
            continue

        for field in REQUIRED_CARD_FIELDS:
            if field not in card:
                issues.append(f"{label} missing field: {field}")

        mode = card.get("mode")
        if mode != "llm":
            issues.append(f"{label} mode must be 'llm' (live API), got {mode!r}")

        status = card.get("status")
        if status != "tested":
            issues.append(f"{label} status must be 'tested', got {status!r}")

        card_key = (str(card.get("provider")), str(card.get("model")))
        if card_key in seen:
            issues.append(
                f"{label} duplicates models[{seen[card_key]}]: {card_key[0]}:{card_key[1]}"
            )
        else:
            seen[card_key] = idx

    insights = data.get("insights")
    if "insights" in data and not isinstance(insights, dict):
        issues.append("insights must be an object")

    return issues


def validate_snapshot_file(path: Union[str, Path]) -> List[str]:
    """Load a snapshot JSON file and validate it; unreadable files are reported as issues."""
    file_path = Path(path)
    try:
        data = json.loads(file_path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return [f"file not found: {file_path}"]
    except json.JSONDecodeError as exc:
        return [f"invalid JSON: {exc}"]
    except OSError as exc:
        return [f"cannot read file: {exc}"]
    return validate_snapshot(data)
