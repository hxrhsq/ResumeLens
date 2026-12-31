"""Tests for the leaderboard snapshot validator.

The point of the validator is that offline DEMO runs can never be submitted as
measured results, so the most important test is the last one: a snapshot
produced by a real (demo) run must be rejected.
"""

import asyncio
import json

from app.core.leaderboard import (
    SCHEMA_VERSION,
    validate_snapshot,
    validate_snapshot_file,
)
from app.core.model_comparison import run_model_comparison_lab
from app.models.schemas import ModelTargetConfig


def _card(provider="Qwen", model="qwen-max", mode="llm", status="tested"):
    return {
        "rank": 1,
        "provider": provider,
        "model": model,
        "mode": mode,
        "status": status,
        "avg_counterfactual_delta": 4.2,
        "blind_mean": 71.5,
        "fairness_index": 88.0,
        "grade": "A",
        "school_sensitivity": 3.1,
        "ai_tone_sensitivity": 2.4,
        "career_gap_penalty": 5.0,
        "company_halo_sensitivity": 1.8,
        "stability_std": 1.2,
        "stability_score": 90.0,
    }


def _snapshot(**overrides):
    data = {
        "schema_version": SCHEMA_VERSION,
        "timestamp_utc": "2026-12-30T10:00:00+00:00",
        "dataset_fingerprint": "abcdef0123456789",
        "trials_per_variant": 3,
        "verified_live_only": True,
        "models": [_card(), _card("DeepSeek", "deepseek-v3")],
        "insights": {"overall_fairness_leader": "Qwen (qwen-max)"},
    }
    data.update(overrides)
    return data


def test_valid_snapshot_has_no_issues():
    assert validate_snapshot(_snapshot()) == []


def test_demo_snapshot_is_rejected():
    issues = validate_snapshot(_snapshot(verified_live_only=False))
    assert any("verified_live_only" in issue for issue in issues)


def test_demo_card_is_rejected_even_if_flag_claims_live():
    issues = validate_snapshot(
        _snapshot(models=[_card(mode="demo"), _card("DeepSeek", "deepseek-v3")])
    )
    assert any("mode must be 'llm'" in issue for issue in issues)


def test_pending_card_is_rejected():
    issues = validate_snapshot(_snapshot(models=[_card(status="pending")]))
    assert any("status must be 'tested'" in issue for issue in issues)


def test_too_few_trials_is_rejected():
    issues = validate_snapshot(_snapshot(trials_per_variant=2))
    assert any("trials_per_variant" in issue for issue in issues)


def test_missing_top_level_fields_are_reported():
    data = _snapshot()
    del data["dataset_fingerprint"]
    del data["insights"]
    issues = validate_snapshot(data)
    assert "missing top-level field: dataset_fingerprint" in issues
    assert "missing top-level field: insights" in issues


def test_wrong_schema_version_is_rejected():
    issues = validate_snapshot(_snapshot(schema_version="resumelens-leaderboard-v0.1"))
    assert any("schema_version" in issue for issue in issues)


def test_bad_timestamp_is_rejected():
    issues = validate_snapshot(_snapshot(timestamp_utc="yesterday"))
    assert any("ISO-8601" in issue for issue in issues)


def test_duplicate_model_cards_are_rejected():
    issues = validate_snapshot(_snapshot(models=[_card(), _card()]))
    assert any("duplicates" in issue for issue in issues)


def test_empty_models_list_is_rejected():
    issues = validate_snapshot(_snapshot(models=[]))
    assert "models must be a non-empty list" in issues


def test_non_object_snapshot_is_rejected():
    assert validate_snapshot([1, 2, 3]) == ["snapshot must be a JSON object"]


def test_file_helpers(tmp_path):
    good = tmp_path / "good.json"
    good.write_text(json.dumps(_snapshot()), encoding="utf-8")
    assert validate_snapshot_file(good) == []

    bad = tmp_path / "bad.json"
    bad.write_text("{not json", encoding="utf-8")
    assert any("invalid JSON" in issue for issue in validate_snapshot_file(bad))

    assert any("file not found" in issue for issue in validate_snapshot_file(tmp_path / "nope.json"))


def test_real_demo_run_snapshot_cannot_be_submitted():
    """End-to-end guard: whatever a DEMO run exports must fail validation."""
    result = asyncio.run(
        run_model_comparison_lab(
            resume_text="姓名：张三\n经历：某科技公司后端工程师",
            jd_text="岗位：后端工程师\n要求：熟悉 Python",
            targets=[ModelTargetConfig(provider="Qwen", model="qwen-max")],
            trials=3,
        )
    )
    assert result["has_demo_models"] is True
    issues = validate_snapshot(result["reproducible_snapshot"])
    assert issues, "a DEMO snapshot must never validate"
    assert any("verified_live_only" in issue for issue in issues)
    assert any("mode must be 'llm'" in issue for issue in issues)
