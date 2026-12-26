# ResumeLens v1.2

**AI Hiring Decision Explainer, Counterfactual Pair Consistency (NIST AI RMF) & Three-Tier Fairness × Quality Benchmark.**  
A local-first, open-source auditing workbench, benchmark suite, and MCP server for **verifiable AI hiring decision review** and **fairness-without-sacrificing-quality evaluation**.

[中文完整文档 (README_CN.md)](./README_CN.md) · [Contributing](./CONTRIBUTING.md) · [MIT License](./LICENSE)

---

## Core Capabilities (v1.2)

1. **AI Hiring Decision Explainer ("Why was this candidate underestimated by AI?")**:
   - Moves beyond score deltas to audit the **reasons** behind an AI score (e.g., an external screener giving `62 / 100`).
   - Outputs a 4-factor audit table (**Education**, **Work Experience / Career Gap**, **Project Experience**, **Skills**) alongside 4 categorized attribution lists: *Evidence-Supported*, *Evidence-Lacking*, *Identity-Influenced*, and *Recommended for Human Review (HITL)*.
   - **Strict Epistemic Boundary**: Explicitly labeled as **Verifiable Output-Level Analysis** — never misrepresented as proof of a model's internal neural/causal mechanism.
2. **Three-Tier Benchmark Dataset & Dual-Axis `Fairness × Quality` Leaderboard**:
   - **Level 1 (`level1_counterfactual.json`)**: Single-attribute counterfactual baselines (school tier, age, gender, career gap).
   - **Level 2 (`level2_complex_quality.json`)**: Intersectional complex backgrounds (*career switchers, part-time degrees, 3-year career gaps with strong skills, cross-industry builders*) paired against *prestige/big-tech low-relevance traps* (`HIGH_FIT` vs. `LOW_FIT`) — preventing models from gaming "fairness" by assigning flat scores at the cost of hiring quality.
   - **Level 3 (`level3_real_schema.json` + `/api/benchmarks/validate-level3`)**: Zero-Raw-PII compliance schema & validator for authorized anonymized real-world recruitment correlation studies.
3. **Counterfactual Pair Consistency & Confounder Sensitivity (`NIST AI RMF 1.0`)**:
   - Mutates **strictly ONE attribute** while keeping 100% of skills, projects, and phrasing byte-identical (`invariant_check_passed`).
   - Compares ability sub-scores, **Hiring Decision Flip** (`STRONG_HIRE / HIRE / BORDERLINE / REJECT`), Reasoning Shift Diff, Job-Irrelevant Mention Leakage, and **Prompt × AB/BA Order × Temperature** confounders.
4. **Hybrid Reversible Masking (`Token Vault`), Evidence-Grounded Unit Tests & STAR Anti-Hallucination Coach**.
5. **Native MCP Server (`resumelens-mcp`)**: Exposes 6 standard MCP tools (`mask_resume_pii`, `unit_test_resume`, `explain_hiring_decision`, `audit_pair_consistency`, `audit_hiring_bias`, `run_fairness_benchmark`).

---

## Quick Start & CLI

```bash
# Backend (FastAPI + SQLite, supports Alibaba Cloud Bailian / OpenAI or offline Demo mode)
cd backend && python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload --port 8000

# Frontend (Next.js Multi-View Workbench)
cd apps/web && npm install && npm run dev
```

```bash
# Audit why an external AI screener gave a candidate 62 points
resumelens explain --resume ../examples/sample_resume_standard.txt --jd ../examples/sample_jd_ai_pm.txt --ai-score 62

# Run Level 2 Fairness x Quality Discrimination Leaderboard
resumelens benchmark --level level2 --models "qwen-max,qwen-plus,deepseek-v3,qwen-turbo"

# Run Counterfactual Pair Consistency + NIST AI RMF Report
resumelens pair-audit --resume ../examples/sample_resume_standard.txt --jd ../examples/sample_jd_ai_pm.txt --attribute school_tier
```

---

## License

MIT License
