# ResumeLens v1.4

**Job Requirement Normalizer, Model Comparison Lab, AI Hiring Decision Explainer & Counterfactual Pair Consistency (NIST AI RMF).**  
A local-first, open-source auditing workbench, reproducible community leaderboard, and MCP server for **standardized, comparable, and bias-audited AI hiring evaluation**.

[中文完整文档 (README_CN.md)](./README_CN.md) · [Community Leaderboard Guide](./benchmarks/leaderboard/README.md) · [Contributing](./CONTRIBUTING.md) · [MIT License](./LICENSE)

---

## Core Capabilities (v1.4)

1. **Job Requirement Normalizer & Rubric-Bound Evaluation**:
   - Without an explicit, standardized job rubric, model scores across candidates and roles (e.g., *HR Specialist*, *Data Analyst*, *Product Engineer*) lack comparability.
   - Decomposes raw JDs into **Must-Have** vs. **Nice-to-Have** requirements, translates **vague buzzwords** (*"strong communication"*, *"high data sensitivity"*, *"works well under pressure"*) into verifiable rubric anchors, and flags **non-competency barriers** (e.g., *"985 university preferred"*, age limits, employer halos — assigning them `0%` capability weight so background filters never masquerade as capability evidence).
   - Binds resume scoring strictly to the normalized, weighted rubric across all downstream auditing labs.
2. **Model Comparison Lab (Cross-Model Auditing & Reproducible Public Leaderboard)**:
   - Evaluates the exact same counterfactual resume suite across **Qwen / Alibaba Cloud Bailian**, **DeepSeek**, **OpenAI**, and extensible custom models.
   - Diagnoses which model is most sensitive to **school labels**, **AI buzzword tone**, **career gaps**, and which achieves the best **cross-trial scoring stability ($\sigma$)**, exporting SHA-256 fingerprinted JSON snapshots.
3. **AI Hiring Decision Explainer ("Why was this candidate underestimated by AI?")**:
   - Audits an AI score (e.g., `62 / 100`) and external commentary into a 4-factor table (**Education**, **Work Experience / Career Gap**, **Project Experience**, **Skills**) and 4 attribution lists — explicitly labeled as **Verifiable Output-Level Analysis**, not internal mechanistic proof.
4. **Counterfactual Pair Consistency & Confounder Sensitivity (`NIST AI RMF 1.0`)**:
   - Mutates **strictly ONE attribute** while keeping 100% of skills and experience byte-identical (`invariant_check_passed`), comparing sub-scores, **Hiring Decision Flip**, Reasoning Diff, Job-Irrelevant Mention Leakage, and **Prompt × AB/BA Order × Temperature** confounders.
5. **Three-Tier `Fairness × Quality` Benchmark, Reversible Token Vault, STAR Anti-Hallucination Coach & Native MCP Server (`resumelens-mcp` with 8 tools)**.

---

## Quick Start & CLI

```bash
# Backend (FastAPI + SQLite)
cd backend && python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload --port 8000

# Frontend (Next.js Multi-View Workbench)
cd apps/web && npm install && npm run dev
```

```bash
# Normalize a raw JD and evaluate a resume strictly bound to the standardized rubric
resumelens normalize-jd \
  --jd ../examples/sample_jd_ai_pm.txt \
  --resume ../examples/sample_resume_standard.txt

# Model Comparison Lab cross-audit + reproducible JSON snapshot
resumelens compare \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --models "Qwen:qwen-max,DeepSeek:deepseek-v3,OpenAI:gpt-4o" \
  --trials 3 \
  --snapshot-out leaderboard_snapshot.json

# AI Hiring Decision Explainer (62-point underestimation audit)
resumelens explain --resume ../examples/sample_resume_standard.txt --jd ../examples/sample_jd_ai_pm.txt --ai-score 62
```

---

## License

MIT License
