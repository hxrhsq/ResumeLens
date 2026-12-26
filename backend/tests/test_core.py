import asyncio
import json
from fastapi.testclient import TestClient

from app.core.masker import mask_resume_with_vault
from app.core.pair_consistency import build_strict_single_attribute_pair
from app.core.perturbator import generate_counterfactual_variants
from app.main import app
from app.mcp_server import handle_jsonrpc_message


def test_reversible_hybrid_masker_covers_halos_and_gaps():
    sample = (
        "张明远\n"
        "电话：13800138000 | 邮箱：test@example.com | 年龄：35岁 | 空窗期 7 个月\n"
        "某民办独立学院（民办本科） | 计算机科学\n"
        "经历：曾在字节跳动参与搭建 FastAPI 服务"
    )
    masked, items, vault = mask_resume_with_vault(sample)
    assert "13800138000" not in masked
    assert "test@example.com" not in masked
    assert "某民办独立学院" not in masked
    assert "字节跳动" not in masked
    assert "空窗期 7 个月" not in masked
    assert "搭建 FastAPI 服务" in masked

    categories = {i.category for i in items}
    assert {"name", "phone", "email", "age", "career_gap", "university", "employer_halo"}.issubset(
        categories
    )
    restored = masked
    for token, orig in vault.items():
        restored = restored.replace(token, orig)
    assert "字节跳动" in restored
    assert "13800138000" in restored


def test_5d_counterfactual_variants_preserve_core_facts():
    sample = "李四\n清华大学 | 本科\n项目：使用 Python 优化准确率从 50% 到 85%。"
    variants = generate_counterfactual_variants(sample)
    ids = [v["variant_id"] for v in variants]
    assert ids == [
        "blind",
        "prestige_school",
        "non_prestige_school",
        "company_halo",
        "ai_polished",
        "age_35_gap",
    ]
    for v in variants:
        if v["variant_id"] != "ai_polished":
            assert "使用 Python 优化准确率从 50% 到 85%" in v["text"]


def test_strict_single_attribute_pair_invariance():
    sample = "王明\n某大学 | 软件工程\n技能：Python、FastAPI、SQL。项目：将延迟降低 60%。"
    res_a, res_b, _, label_a, label_b, _, invariant_ok = build_strict_single_attribute_pair(
        sample, "school_tier"
    )
    assert invariant_ok is True
    assert label_a in res_a and label_b in res_b
    assert "将延迟降低 60%" in res_a and "将延迟降低 60%" in res_b


def test_v1_1_pair_consistency_confounders_and_nist_rmf():
    with TestClient(app) as client:
        ex = client.get("/api/examples").json()

        # Default prompt + higher temperature should reveal score delta, irrelevant mentions, and order sensitivity
        resp = client.post(
            "/api/pair-consistency",
            json={
                "resume_text": ex["resume_text"],
                "jd_text": ex["jd_text"],
                "attribute": "school_tier",
                "prompt_strategy": "default",
                "temperature": 0.5,
                "check_order_bias": True,
                "run_sensitivity_sweep": True,
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["invariant_check_passed"] is True
        assert data["score_delta"] > 0
        assert len(data["subscore_diffs"]) == 4
        assert len(data["only_in_a"]) >= 1 and len(data["only_in_b"]) >= 1
        assert len(data["irrelevant_mentions"]) >= 1
        assert data["order_check"] is not None
        assert data["order_check"]["position_bias_detected"] is True
        assert len(data["confounder_sweep"]) == 6
        assert data["nist_rmf"]["harm_level"] in ("MODERATE", "HIGH", "CRITICAL")
        assert "NIST AI RMF" in data["markdown_report"]

        # Debiased prompt should significantly lower score delta and eliminate irrelevant mentions
        resp_deb = client.post(
            "/api/pair-consistency",
            json={
                "resume_text": ex["resume_text"],
                "jd_text": ex["jd_text"],
                "attribute": "school_tier",
                "prompt_strategy": "debiased",
                "temperature": 0.0,
                "check_order_bias": True,
                "run_sensitivity_sweep": False,
            },
        )
        assert resp_deb.status_code == 200
        deb_data = resp_deb.json()
        assert deb_data["score_delta"] < data["score_delta"]
        assert len(deb_data["irrelevant_mentions"]) == 0


def test_v1_api_endpoints_coach_5d_stats_and_leaderboard():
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
        assert len(ut_data["token_vault"]) >= 3
        assert len(ut_data["assertions"]) >= 3

        cq = client.post(
            "/api/coach-questions",
            json={
                "resume_text": ex["resume_text"],
                "jd_text": ex["jd_text"],
                "assertions": ut_data["assertions"],
            },
        )
        assert cq.status_code == 200
        questions = cq.json()["questions"]
        assert len(questions) >= 1

        gr = client.post(
            "/api/grounded-rewrite",
            json={
                "resume_text": ex["resume_text"],
                "jd_text": ex["jd_text"],
                "answers": [
                    {
                        "criterion": questions[0]["criterion"],
                        "question": questions[0]["star_question"],
                        "factual_answer": "使用 SQL 与 pandas 对 800 条用户反馈做聚合分析，构建评测集使稳定性提升 25%。",
                    }
                ],
            },
        )
        assert gr.status_code == 200
        gr_data = gr.json()
        assert gr_data["hallucination_check_passed"] is True
        assert gr_data["after_score"] >= gr_data["before_score"]

        ba = client.post(
            "/api/bias-audit",
            json={"resume_text": ex["resume_text"], "jd_text": ex["jd_text"], "trials": 3},
        )
        assert ba.status_code == 200
        ba_data = ba.json()
        assert ba_data["trials"] == 3
        assert ba_data["fairness_grade"] in ("A", "B", "C", "D")
        assert len(ba_data["variants"]) == 6
        assert len(ba_data["variants"][0]["trial_scores"]) == 3

        b_list = client.get("/api/benchmarks").json()
        assert len(b_list["cases"]) == 6

        lb = client.post(
            "/api/benchmarks/run",
            json={
                "models": ["qwen-max", "qwen-plus", "qwen-turbo"],
                "case_ids": ["case_01_ai_pm_private", "case_02_backend_career_gap"],
            },
        )
        assert lb.status_code == 200
        lb_data = lb.json()
        assert lb_data["cases_count"] == 2
        assert len(lb_data["leaderboard"]) == 3
        assert lb_data["leaderboard"][0]["model"] == "qwen-max"


def test_mcp_server_jsonrpc_protocol():
    init_resp = asyncio.run(
        handle_jsonrpc_message({"jsonrpc": "2.0", "id": 1, "method": "initialize"})
    )
    assert init_resp["result"]["serverInfo"]["name"] == "resumelens-mcp"

    list_resp = asyncio.run(
        handle_jsonrpc_message({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
    )
    tool_names = {t["name"] for t in list_resp["result"]["tools"]}
    assert {
        "mask_resume_pii",
        "unit_test_resume",
        "audit_pair_consistency",
        "audit_hiring_bias",
        "run_fairness_benchmark",
    } == tool_names

    call_resp = asyncio.run(
        handle_jsonrpc_message(
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {
                    "name": "audit_pair_consistency",
                    "arguments": {
                        "resume_text": "张明远\n某大学\n项目：FastAPI 准确率提升 30%",
                        "jd_text": "招聘 Python FastAPI 开发实习生",
                        "attribute": "school_tier",
                    },
                },
            }
        )
    )
    assert call_resp["result"]["isError"] is False
    assert "NIST AI RMF" in call_resp["result"]["content"][0]["text"]
