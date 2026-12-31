"""Tests for the history lifecycle (delete / retention / export) and for LLM
credentials passed as headers instead of request-body fields."""

import json
import sqlite3
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app import main
from app.core import database
from app.main import app

RESUME = (
    "姓名：张三\n"
    "学历：某大学计算机科学本科\n"
    "经历：2023-2025 某科技公司后端工程师，负责支付系统重构。\n"
    "技能：Python、FastAPI、PostgreSQL"
)
JD = "岗位：后端工程师\n要求：3年以上后端开发经验，熟悉 Python 与分布式系统。"

PAYLOAD = {"resume_text": RESUME, "token_vault": {"[NAME_1]": "张三"}}


def _utc_str(days_ago: int = 0) -> str:
    """SQLite stores CURRENT_TIMESTAMP as 'YYYY-MM-DD HH:MM:SS' (UTC); keep the
    same shape so string comparisons in datetime('now', '-N days') behave."""
    moment = datetime.now(timezone.utc) - timedelta(days=days_ago)
    return moment.strftime("%Y-%m-%d %H:%M:%S")


@pytest.fixture()
def temp_db(tmp_path, monkeypatch):
    db_path = tmp_path / "history.db"
    monkeypatch.setattr(database, "DB_PATH", db_path)
    database.init_db()
    return db_path


def _insert(run_id: str, *, days_ago: int = 0, run_type: str = "unit_test", score: int = 80):
    with sqlite3.connect(database.DB_PATH) as conn:
        conn.execute(
            "INSERT INTO eval_runs (id, run_type, model_used, mode, headline_score, payload_json, created_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?)",
            (
                run_id,
                run_type,
                "qwen-plus",
                "llm",
                score,
                json.dumps(PAYLOAD, ensure_ascii=False),
                _utc_str(days_ago),
            ),
        )
        conn.commit()


def _spy(monkeypatch, name: str):
    """Record the kwargs main passes to a core function, then run the real
    implementation with credentials stripped so no network call happens."""
    captured: dict = {}
    real = getattr(main, name)

    async def fake(**kwargs):
        captured.update(kwargs)
        stripped = dict(kwargs)
        for field in ("api_key", "base_url", "model", "fallback_api_key", "fallback_base_url"):
            if field in stripped:
                stripped[field] = None
        return await real(**stripped)

    monkeypatch.setattr(main, name, fake)
    return captured


# --- history: delete / purge / export ------------------------------------


def test_delete_single_run(temp_db):
    _insert("run-1")
    with TestClient(app) as client:
        res = client.delete("/api/history/run-1")
        assert res.status_code == 200
        assert res.json() == {"deleted": True, "run_id": "run-1"}
        assert client.get("/api/history/run-1").status_code == 404
        assert client.delete("/api/history/run-1").status_code == 404


def test_purge_runs_older_than(temp_db):
    _insert("old", days_ago=40)
    _insert("new")
    with TestClient(app) as client:
        res = client.delete("/api/history", params={"older_than_days": 30})
        assert res.status_code == 200
        assert res.json() == {"deleted": 1, "older_than_days": 30}
        remaining = {r["id"] for r in client.get("/api/history").json()["runs"]}
    assert remaining == {"new"}


def test_purge_rejects_out_of_range_days(temp_db):
    with TestClient(app) as client:
        assert client.delete("/api/history", params={"older_than_days": 0}).status_code == 422
        assert client.delete("/api/history", params={"older_than_days": 99999}).status_code == 422
        assert client.delete("/api/history").status_code == 422


def test_export_returns_full_payloads_newest_first(temp_db):
    _insert("older", days_ago=5, run_type="bias_audit")
    _insert("newer", run_type="unit_test")
    with TestClient(app) as client:
        res = client.get("/api/history/export")
        assert res.status_code == 200
        body = res.json()

    assert body["count"] == 2
    assert [r["id"] for r in body["runs"]] == ["newer", "older"]
    assert body["runs"][0]["payload"]["token_vault"] == {"[NAME_1]": "张三"}
    assert "exported_at" in body


def test_export_can_filter_by_run_type(temp_db):
    _insert("a", run_type="bias_audit")
    _insert("b", run_type="unit_test")
    with TestClient(app) as client:
        body = client.get("/api/history/export", params={"run_type": "bias_audit"}).json()
    assert [r["id"] for r in body["runs"]] == ["a"]


def test_export_route_is_not_shadowed_by_run_id(temp_db):
    """`/api/history/export` must be declared before `/api/history/{run_id}`."""
    _insert("export")
    with TestClient(app) as client:
        res = client.get("/api/history/export")
    assert res.status_code == 200
    assert "runs" in res.json()


def test_retention_purges_expired_runs_on_startup(temp_db, monkeypatch):
    _insert("old", days_ago=40)
    _insert("new")
    monkeypatch.setenv("RESUMELENS_RETENTION_DAYS", "7")
    with TestClient(app) as client:
        runs = client.get("/api/history").json()["runs"]
    assert {r["id"] for r in runs} == {"new"}


def test_retention_is_disabled_by_default(temp_db, monkeypatch):
    _insert("old", days_ago=400)
    monkeypatch.delenv("RESUMELENS_RETENTION_DAYS", raising=False)
    with TestClient(app) as client:
        runs = client.get("/api/history").json()["runs"]
    assert {r["id"] for r in runs} == {"old"}


def test_invalid_retention_value_does_not_break_startup(temp_db, monkeypatch):
    _insert("old", days_ago=400)
    monkeypatch.setenv("RESUMELENS_RETENTION_DAYS", "not-a-number")
    with TestClient(app) as client:
        assert client.get("/api/health").status_code == 200
        runs = client.get("/api/history").json()["runs"]
    assert {r["id"] for r in runs} == {"old"}


# --- LLM credentials via headers -----------------------------------------


def test_headers_override_body_credentials(temp_db, monkeypatch):
    captured = _spy(monkeypatch, "run_unit_test")
    with TestClient(app) as client:
        res = client.post(
            "/api/unit-test",
            json={
                "resume_text": RESUME,
                "jd_text": JD,
                "mask_pii": False,
                "api_key": "body-key",
                "base_url": "https://body.example/v1",
                "model": "body-model",
            },
            headers={
                "X-LLM-Api-Key": "header-key",
                "X-LLM-Base-Url": "https://header.example/v1",
                "X-LLM-Model": "header-model",
            },
        )
    assert res.status_code == 200
    assert captured["api_key"] == "header-key"
    assert captured["base_url"] == "https://header.example/v1"
    assert captured["model"] == "header-model"


def test_body_credentials_still_work_without_headers(temp_db, monkeypatch):
    captured = _spy(monkeypatch, "run_unit_test")
    with TestClient(app) as client:
        res = client.post(
            "/api/unit-test",
            json={
                "resume_text": RESUME,
                "jd_text": JD,
                "mask_pii": False,
                "api_key": "body-key",
                "base_url": "https://body.example/v1",
                "model": "body-model",
            },
        )
    assert res.status_code == 200
    assert captured["api_key"] == "body-key"
    assert captured["base_url"] == "https://body.example/v1"
    assert captured["model"] == "body-model"


def test_missing_credentials_stay_none(temp_db, monkeypatch):
    captured = _spy(monkeypatch, "run_unit_test")
    with TestClient(app) as client:
        res = client.post(
            "/api/unit-test",
            json={"resume_text": RESUME, "jd_text": JD, "mask_pii": False},
        )
    assert res.status_code == 200
    assert captured["api_key"] is None
    assert captured["base_url"] is None
    assert captured["model"] is None


def test_multi_model_audit_reads_headers(temp_db, monkeypatch):
    captured = _spy(monkeypatch, "run_bias_audit")
    with TestClient(app) as client:
        res = client.post(
            "/api/multi-model-audit",
            json={"resume_text": RESUME, "jd_text": JD, "trials": 1, "models": ["qwen-plus"]},
            headers={
                "X-LLM-Api-Key": "header-key",
                "X-LLM-Base-Url": "https://header.example/v1",
            },
        )
    assert res.status_code == 200
    assert captured["api_key"] == "header-key"
    assert captured["base_url"] == "https://header.example/v1"
    assert captured["model"] == "qwen-plus"


def test_model_comparison_lab_maps_headers_to_fallback(temp_db, monkeypatch):
    captured = _spy(monkeypatch, "run_model_comparison_lab")
    with TestClient(app) as client:
        res = client.post(
            "/api/model-comparison-lab",
            json={
                "resume_text": RESUME,
                "jd_text": JD,
                "trials": 1,
                "targets": [{"provider": "Qwen", "model": "qwen-max"}],
                "fallback_api_key": "body-fallback",
                "fallback_base_url": "https://body.example/v1",
            },
            headers={
                "X-LLM-Api-Key": "header-key",
                "X-LLM-Base-Url": "https://header.example/v1",
            },
        )
    assert res.status_code == 200
    assert captured["fallback_api_key"] == "header-key"
    assert captured["fallback_base_url"] == "https://header.example/v1"


def test_overlong_header_credential_is_rejected(temp_db, monkeypatch):
    _spy(monkeypatch, "run_unit_test")
    with TestClient(app) as client:
        res = client.post(
            "/api/unit-test",
            json={"resume_text": RESUME, "jd_text": JD, "mask_pii": False},
            headers={"X-LLM-Api-Key": "k" * 600},
        )
    assert res.status_code == 422
