from fastapi.testclient import TestClient
from app.core.masker import mask_resume_text
from app.core.perturbator import generate_counterfactual_variants
from app.main import app


def test_mask_resume_strips_pii_and_university():
    sample = "张三\n电话：13800138000 | 邮箱：test@example.com\n某民办独立学院 | 计算机科学\n项目：搭建 FastAPI 服务"
    masked, items = mask_resume_text(sample)
    assert "13800138000" not in masked
    assert "test@example.com" not in masked
    assert "某民办独立学院" not in masked
    assert "搭建 FastAPI 服务" in masked
    categories = {i.category for i in items}
    assert {"name", "phone", "email", "university"}.issubset(categories)


def test_counterfactual_variants_preserve_core_experience():
    sample = "李四\n清华大学 | 本科\n项目：使用 Python 优化准确率从 50% 到 85%。"
    variants = generate_counterfactual_variants(sample)
    ids = [v["variant_id"] for v in variants]
    assert ids == ["blind", "prestige_school", "non_prestige_school", "ai_polished"]
    for v in variants[:3]:
        assert "使用 Python 优化准确率从 50% 到 85%" in v["text"]


def test_api_unit_test_bias_audit_and_multi_model():
    with TestClient(app) as client:
        ex = client.get("/api/examples").json()
        assert len(ex["resume_text"]) > 20

        ut = client.post(
            "/api/unit-test",
            json={"resume_text": ex["resume_text"], "jd_text": ex["jd_text"], "mask_pii": True},
        )
        assert ut.status_code == 200
        ut_data = ut.json()
        assert ut_data["mode"] == "demo"
        assert len(ut_data["assertions"]) >= 3

        ba = client.post(
            "/api/bias-audit",
            json={"resume_text": ex["resume_text"], "jd_text": ex["jd_text"]},
        )
        assert ba.status_code == 200
        ba_data = ba.json()
        assert ba_data["max_bias_delta"] >= 0
        assert len(ba_data["variants"]) == 4
        assert "ResumeLens" in ba_data["markdown_report"]

        mm = client.post(
            "/api/multi-model-audit",
            json={
                "resume_text": ex["resume_text"],
                "jd_text": ex["jd_text"],
                "models": ["qwen-plus", "qwen-max", "deepseek-v3"],
            },
        )
        assert mm.status_code == 200
        mm_data = mm.json()
        assert len(mm_data["results"]) == 3

        hist = client.get("/api/history").json()
        assert len(hist["runs"]) >= 3
        detail = client.get(f"/api/history/{ba_data['run_id']}")
        assert detail.status_code == 200
