"""Regression tests for the API security policy (see app/core/security.py).

The policy is env-driven and read per request, so each test flips the relevant
variable with monkeypatch instead of rebuilding the app.
"""

import os
import tempfile
import uuid

# Keep the test run away from the developer's real history database. This has to
# happen before app.core.database is imported.
os.environ["RESUMELENS_DB_PATH"] = os.path.join(
    tempfile.mkdtemp(prefix="resumelens-sec-"), "test.db"
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

# A routable public address: Python's ipaddress treats the documentation ranges
# (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24) as private, so they would not
# exercise the network gate.
REMOTE_CLIENT = ("8.8.8.8", 12345)


@pytest.fixture(autouse=True)
def _clean_policy_env(monkeypatch):
    for name in (
        "RESUMELENS_API_TOKEN",
        "RESUMELENS_HISTORY_REQUIRE_TOKEN",
        "RESUMELENS_CORS_ORIGINS",
        "RESUMELENS_MAX_BODY_MB",
        "RESUMELENS_MAX_PDF_MB",
    ):
        monkeypatch.delenv(name, raising=False)


def test_health_stays_public():
    with TestClient(app) as client:
        assert client.get("/api/health").status_code == 200


def test_cross_origin_request_is_rejected():
    with TestClient(app) as client:
        res = client.get("/api/examples", headers={"Origin": "http://evil.example"})
        assert res.status_code == 403
        assert "access-control-allow-origin" not in res.headers


def test_cross_origin_write_is_rejected_even_without_preflight():
    """A multipart upload is a CORS-safelisted request: no preflight, so only the
    Origin guard stops it."""
    with TestClient(app) as client:
        res = client.post(
            "/api/parse-pdf",
            files={"file": ("resume.pdf", b"%PDF-1.4 fake", "application/pdf")},
            headers={"Origin": "http://evil.example"},
        )
        assert res.status_code == 403


def test_local_origin_gets_cors_headers():
    with TestClient(app) as client:
        res = client.get("/api/examples", headers={"Origin": "http://localhost:3000"})
        assert res.status_code == 200
        assert res.headers["access-control-allow-origin"] == "http://localhost:3000"
        assert "origin" in res.headers.get("vary", "").lower()


def test_preflight_from_allowed_origin():
    with TestClient(app) as client:
        res = client.options(
            "/api/unit-test",
            headers={
                "Origin": "http://127.0.0.1:3000",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization,content-type",
            },
        )
        assert res.status_code == 204
        assert res.headers["access-control-allow-origin"] == "http://127.0.0.1:3000"
        assert "POST" in res.headers["access-control-allow-methods"]
        assert "authorization" in res.headers["access-control-allow-headers"].lower()


def test_explicit_origin_allow_list(monkeypatch):
    monkeypatch.setenv("RESUMELENS_CORS_ORIGINS", "https://app.example.com")
    with TestClient(app) as client:
        assert (
            client.get("/api/examples", headers={"Origin": "http://localhost:3000"}).status_code
            == 403
        )
        ok = client.get("/api/examples", headers={"Origin": "https://app.example.com"})
        assert ok.status_code == 200
        assert ok.headers["access-control-allow-origin"] == "https://app.example.com"


def test_token_mode_requires_the_token(monkeypatch):
    monkeypatch.setenv("RESUMELENS_API_TOKEN", "s3cret")
    with TestClient(app) as client:
        assert client.get("/api/examples").status_code == 401
        assert client.get("/api/examples", headers={"Authorization": "Bearer nope"}).status_code == 401
        assert (
            client.get("/api/examples", headers={"Authorization": "Bearer s3cret"}).status_code
            == 200
        )
        assert client.get("/api/examples", headers={"X-API-Token": "s3cret"}).status_code == 200
        # Health checks (compose healthcheck) must keep working without a token.
        assert client.get("/api/health").status_code == 200


def test_local_only_mode_blocks_remote_clients():
    with TestClient(app, client=REMOTE_CLIENT) as client:
        res = client.get("/api/examples")
        assert res.status_code == 403
        assert "RESUMELENS_API_TOKEN" in res.json()["detail"]


def test_token_unlocks_remote_clients(monkeypatch):
    monkeypatch.setenv("RESUMELENS_API_TOKEN", "s3cret")
    with TestClient(app, client=REMOTE_CLIENT) as client:
        assert client.get("/api/examples").status_code == 401
        ok = client.get("/api/examples", headers={"Authorization": "Bearer s3cret"})
        assert ok.status_code == 200


def test_history_can_be_locked_behind_the_token(monkeypatch):
    monkeypatch.setenv("RESUMELENS_HISTORY_REQUIRE_TOKEN", "1")
    with TestClient(app) as client:
        # No token configured at all -> history is disabled rather than open.
        assert client.get("/api/history").status_code == 503

    monkeypatch.setenv("RESUMELENS_API_TOKEN", "s3cret")
    with TestClient(app) as client:
        assert client.get("/api/history").status_code == 401
        ok = client.get("/api/history", headers={"Authorization": "Bearer s3cret"})
        assert ok.status_code == 200


def test_run_ids_are_full_uuids():
    payload = {
        "resume_text": "张伟\n13800138000\nzhangwei@example.com\n5 年后端开发经验",
        "jd_text": "招聘后端工程师，要求 5 年以上经验",
        "mask_pii": True,
    }
    with TestClient(app) as client:
        res = client.post("/api/unit-test", json=payload)
        assert res.status_code == 200, res.text
        run_id = res.json()["run_id"]
        assert len(run_id) == 36
        uuid.UUID(run_id)  # raises if it is not a UUID

        listed = client.get("/api/history").json()["runs"]
        assert any(item["id"] == run_id for item in listed)

        detail = client.get(f"/api/history/{run_id}")
        assert detail.status_code == 200
        assert detail.json()["id"] == run_id


def test_unknown_run_id_is_404():
    with TestClient(app) as client:
        assert client.get(f"/api/history/{uuid.uuid4()}").status_code == 404


def test_text_fields_are_capped():
    with TestClient(app) as client:
        res = client.post(
            "/api/unit-test",
            json={"resume_text": "a" * 20_001, "jd_text": "jd"},
        )
        assert res.status_code == 422


def test_oversized_body_is_rejected_before_parsing(monkeypatch):
    monkeypatch.setenv("RESUMELENS_MAX_BODY_MB", "1")
    with TestClient(app) as client:
        res = client.post(
            "/api/unit-test",
            json={"resume_text": "a" * (1024 * 1024 + 64), "jd_text": "jd"},
        )
        assert res.status_code == 413


def test_pdf_upload_is_capped(monkeypatch):
    monkeypatch.setenv("RESUMELENS_MAX_PDF_MB", "1")
    with TestClient(app) as client:
        too_big = client.post(
            "/api/parse-pdf",
            files={"file": ("resume.pdf", b"%PDF-1.4" + b"0" * (1024 * 1024 + 64), "application/pdf")},
        )
        assert too_big.status_code == 413

        not_a_pdf = client.post(
            "/api/parse-pdf",
            files={"file": ("resume.pdf", b"definitely not a pdf", "application/pdf")},
        )
        assert not_a_pdf.status_code == 400

        wrong_extension = client.post(
            "/api/parse-pdf",
            files={"file": ("resume.txt", b"%PDF-1.4", "text/plain")},
        )
        assert wrong_extension.status_code == 400
