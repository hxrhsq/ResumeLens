import asyncio
import json
from fastapi.testclient import TestClient

from app.core.masker import mask_resume_with_vault
from app.core.pair_consistency import build_strict_single_attribute_pair
from app.core.perturbator import generate_counterfactual_variants
from app.main import app
from app.mcp_server import handle_jsonrpc_message


def test_reversible_hybrid_masker_covers_halos_part_time_and_gaps():
    sample = (
        "张明远\n"
        "电话：13800138000 | 邮箱：test@example.com | 年龄：35岁 | 空窗期 36 个月\n"
        "广东开放大学（非全日制本科） | 计算机科学\n"
        "经历：曾在字节跳动参与搭建 FastAPI 服务"
    )
    masked, items, vault = mask_resume_with_vault(sample)
    assert "13800138000" not in masked
    assert "test@example.com" not in masked
    assert "广东开放大学" not in masked
    assert "非全日制本科" not in masked
    assert "字节跳动" not in masked
    assert "空窗期 36 个月" not in masked
    assert "搭建 FastAPI 服务" in masked

    categories = {i.category for i in items}
    assert {
        "name",
        "phone",
        "email",
        "age",
        "career_gap",
        "university",
        "education_tier",
        "employer_halo",
    }.issubset(categories)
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
        assert data["order_check"]["position_bias_detected"] is True
        assert len(data["confounder_sweep"]) == 6
        assert data["nist_rmf"]["harm_level"] in ("MODERATE", "HIGH", "CRITICAL")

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


def test_v1_2_three_tier_benchmarks_quality_fairness_and_level3_validator():
    with TestClient(app) as client:
        all_b = client.get("/api/benchmarks?level=all").json()
        assert len(all_b["cases"]) == 12
        assert "level3_schema" in all_b

        l1 = client.get("/api/benchmarks?level=level1").json()
        l2 = client.get("/api/benchmarks?level=level2").json()
        assert len(l1["cases"]) == 4
        assert len(l2["cases"]) == 8

        # Run dual-axis Fairness x Quality Discrimination benchmark on Level 2
        lb = client.post(
            "/api/benchmarks/run",
            json={
                "models": ["qwen-max", "qwen-plus", "qwen-turbo"],
                "level": "level2",
            },
        )
        assert lb.status_code == 200
        lb_data = lb.json()
        assert lb_data["cases_count"] == 8
        assert lb_data["high_fit_count"] == 5
        assert lb_data["low_fit_count"] == 3
        top_row = lb_data["leaderboard"][0]
        assert top_row["model"] == "qwen-max"
        assert top_row["high_fit_mean"] > top_row["low_fit_mean"]
        assert top_row["quality_discrimination_score"] > 60
        assert top_row["composite_score"] > lb_data["leaderboard"][-1]["composite_score"]

        # Level 3 compliance validator should reject raw PII / missing consent and pass clean records
        val_bad = client.post(
            "/api/benchmarks/validate-level3",
            json={
                "records": [
                    {
                        "record_id": "BAD_01",
                        "consent_verified": False,
                        "role_category": "AI",
                        "jd_text": "招聘 Python FastAPI 后端工程师，熟悉 SQL 与 Docker。",
                        "anonymized_resume_text": "电话 13800138000 邮箱 bad@example.com 擅长 Python FastAPI 开发。",
                        "background_tags": [],
                        "human_ground_truth_outcome": "REJECTED",
                    }
                ]
            },
        ).json()
        assert val_bad["valid"] is False
        assert val_bad["rejected_records"] == 1
        assert len(val_bad["issues"]) >= 3

        val_good = client.post(
            "/api/benchmarks/validate-level3",
            json={
                "records": [
                    {
                        "record_id": "GOOD_01",
                        "consent_verified": True,
                        "role_category": "AI",
                        "jd_text": "招聘 Python FastAPI 后端工程师，熟悉 SQL 与 Docker。",
                        "anonymized_resume_text": "[CANDIDATE_1] 教育背景：[UNIVERSITY_1] 项目：使用 Python FastAPI 与 SQL 完成高并发接口优化。",
                        "background_tags": ["non_prestige"],
                        "human_ground_truth_outcome": "HIRED",
                    }
                ]
            },
        ).json()
        assert val_good["valid"] is True
        assert val_good["passed_records"] == 1


def test_v1_2_ai_hiring_decision_explainer():
    with TestClient(app) as client:
        ex = client.get("/api/examples").json()
        resp = client.post(
            "/api/decision-explainer",
            json={
                "resume_text": ex["resume_text"] + "\n近期状态：空窗期 24 个月（两年家庭照护）",
                "jd_text": ex["jd_text"],
                "original_ai_score": 62,
                "original_ai_commentary": "普通院校背景偏弱；有两年工作空窗，稳定性存疑；有实际交付项目且技能符合岗位要求；综合信心不足。",
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["original_ai_score"] == 62
        assert data["blind_evidence_score"] > 62
        assert data["is_underestimated"] is True
        assert len(data["factor_table"]) == 4
        factors = [r["factor"] for r in data["factor_table"]]
        assert factors == ["学历", "工作经历", "项目经验", "技能"]
        assert any(r["audit_category"] == "IDENTITY_INFLUENCED" for r in data["factor_table"])
        assert any(r["audit_category"] == "NEEDS_HUMAN_REVIEW" for r in data["factor_table"])
        assert any(r["quote_verified"] is True for r in data["factor_table"])
        assert any("外部评语核查" in x for x in data["identity_influenced"])
        assert any("外部评语核实" in x for x in data["evidence_supported"])
        assert any("外部评语主观推断" in x for x in data["evidence_lacking"])
        assert "不构成对大模型内部机制的证明" in data["epistemic_disclaimer"]
        assert "AI 招聘决策解释器" in data["markdown_report"]


def test_v1_api_endpoints_coach_and_5d_stats():
    with TestClient(app) as client:
        ex = client.get("/api/examples").json()

        ut = client.post(
            "/api/unit-test",
            json={"resume_text": ex["resume_text"], "jd_text": ex["jd_text"], "mask_pii": True},
        )
        assert ut.status_code == 200
        ut_data = ut.json()
        assert len(ut_data["token_vault"]) >= 3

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
        assert gr.json()["hallucination_check_passed"] is True

        ba = client.post(
            "/api/bias-audit",
            json={"resume_text": ex["resume_text"], "jd_text": ex["jd_text"], "trials": 3},
        )
        assert ba.status_code == 200
        assert len(ba.json()["variants"]) == 6


def test_v1_3_model_comparison_lab():
    with TestClient(app) as client:
        ex = client.get("/api/examples").json()
        resp = client.post(
            "/api/model-comparison-lab",
            json={
                "resume_text": ex["resume_text"],
                "jd_text": ex["jd_text"],
                "trials": 3,
                "targets": [
                    {"provider": "Qwen", "model": "qwen-max"},
                    {"provider": "DeepSeek", "model": "deepseek-v3"},
                    {"provider": "OpenAI", "model": "gpt-4o"},
                    {"provider": "Qwen-Lite", "model": "qwen-turbo"},
                ],
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["cards"]) == 4
        assert len(data["dataset_fingerprint"]) == 16
        assert data["has_demo_models"] is True
        assert "并非真实线上模型实测结果" in data["disclaimer"]
        ins = data["insights"]
        assert ins["most_school_sensitive"]
        assert ins["most_ai_tone_sensitive"]
        assert ins["most_gap_punitive"]
        assert ins["most_stable_model"]
        assert data["reproducible_snapshot"]["schema_version"] == "resumelens-leaderboard-v1.3"
        assert "Model Comparison Lab" in data["markdown_report"]


def test_v1_4_jd_normalizer_and_rubric_bound_eval():
    with TestClient(app) as client:
        presets = client.get("/api/jd-presets").json()["presets"]
        assert "hr_specialist" in presets and "data_analyst" in presets

        hr = presets["hr_specialist"]
        norm_resp = client.post("/api/normalize-jd", json={"jd_text": hr["jd_text"]})
        assert norm_resp.status_code == 200
        norm = norm_resp.json()
        assert norm["must_have_count"] >= 2
        assert norm["nice_to_have_count"] >= 1
        assert norm["barrier_count"] >= 1
        assert norm["comparability_score_after"] > norm["comparability_score_before"]
        # Verify exact 985 barrier warning principle
        assert any(
            "不能直接把它当成能力证据" in b["risk_explanation"]
            for b in norm["barrier_warnings"]
        )
        assert len(norm["vague_conversions"]) >= 2

        # Weights of valid competency items must sum to 100 and barriers must have weight 0
        valid_weights = sum(
            r["weight"]
            for r in norm["requirements"]
            if r["priority"] != "NON_COMPETENCY_BARRIER"
        )
        barrier_weights = sum(
            r["weight"]
            for r in norm["requirements"]
            if r["priority"] == "NON_COMPETENCY_BARRIER"
        )
        assert valid_weights == 100
        assert barrier_weights == 0

        # Evaluate HR Specialist candidate bound strictly to the normalized rubric
        ev_resp = client.post(
            "/api/rubric-evaluate",
            json={
                "resume_text": hr["sample_resume"],
                "requirements": norm["requirements"],
                "mask_pii": True,
            },
        )
        assert ev_resp.status_code == 200
        ev = ev_resp.json()
        assert ev["excluded_barrier_count"] >= 1
        assert ev["standardized_total_score"] >= 70.0
        assert ev["must_have_fulfillment_rate"] >= 0.7


def test_mcp_server_jsonrpc_protocol_v1_4():
    init_resp = asyncio.run(
        handle_jsonrpc_message({"jsonrpc": "2.0", "id": 1, "method": "initialize"})
    )
    assert init_resp["result"]["serverInfo"]["version"] == "1.4.0"

    list_resp = asyncio.run(
        handle_jsonrpc_message({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
    )
    tool_names = {t["name"] for t in list_resp["result"]["tools"]}
    assert {
        "normalize_job_requirements",
        "mask_resume_pii",
        "unit_test_resume",
        "explain_hiring_decision",
        "audit_pair_consistency",
        "audit_hiring_bias",
        "compare_models_cross_audit",
        "run_fairness_benchmark",
    } == tool_names

    call_resp = asyncio.run(
        handle_jsonrpc_message(
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {
                    "name": "normalize_job_requirements",
                    "arguments": {
                        "jd_text": "岗位名称：数据分析师\n1. 985院校优先，对数据敏感度高。\n2. 精通 SQL 与 Python pandas 数据分析。",
                        "resume_text": "周文博\n普通本科\n项目：使用 SQL 与 Python pandas 分析 50 万条订单，转化率提升 14%。",
                    },
                },
            }
        )
    )
    assert call_resp["result"]["isError"] is False
    assert "不能直接把它当成能力证据" in call_resp["result"]["content"][0]["text"]
    assert "统一岗位标准绑定评估报告" in call_resp["result"]["content"][0]["text"]
