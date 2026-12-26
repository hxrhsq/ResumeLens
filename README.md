# ResumeLens v1.3

**Model Comparison Lab, AI Hiring Decision Explainer, Counterfactual Pair Consistency (NIST AI RMF) & Three-Tier Fairness × Quality Benchmark.**  
A local-first, open-source auditing workbench, reproducible community leaderboard, and MCP server for **verifiable AI hiring decision review**.

[中文完整文档 (README_CN.md)](./README_CN.md) · [Community Leaderboard Guide](./benchmarks/leaderboard/README.md) · [Contributing](./CONTRIBUTING.md) · [MIT License](./LICENSE)

---

## Core Capabilities (v1.3)

1. **Model Comparison Lab (Cross-Model Auditing & Reproducible Public Leaderboard)**:
   - Run the exact same counterfactual resume suite across heterogeneous LLM providers (**Qwen / Alibaba Cloud Bailian**, **DeepSeek**, **OpenAI**, and extensible custom endpoints with independent Base URL / API Key overrides).
   - Automatically answers 4 core auditing questions:
     - Which model is **most sensitive to school labels**?
     - Which model is **most influenced by AI-polished buzzword tone**?
     - Which model **penalizes career gaps** the most?
     - Which model achieves the **best scoring stability** (lowest cross-trial $\sigma$)?
   - Exports reproducible JSON snapshots (`leaderboard_snapshot.json` with SHA-256 dataset fingerprints) to submit live results to the community leaderboard (`benchmarks/leaderboard/`).
2. **AI Hiring Decision Explainer ("Why was this candidate underestimated by AI?")**:
   - Audits an AI score (e.g., `62 / 100`) and sentence-level external commentary into a 4-factor table (**Education**, **Work Experience / Career Gap**, **Project Experience**, **Skills**) and 4 categorized attribution lists.
   - Explicitly labeled as **Verifiable Output-Level Analysis**, never misrepresented as proof of internal neural mechanisms.
3. **Counterfactual Pair Consistency & Confounder Sensitivity (`NIST AI RMF 1.0`)**:
   - Mutates **strictly ONE attribute** while keeping 100% of skills and experience byte-identical (`invariant_check_passed`), evaluating ability sub-scores, **Hiring Decision Flip**, Reasoning Shift Diff, Job-Irrelevant Mention Leakage, and **Prompt × AB/BA Order × Temperature** confounders.
4. **Three-Tier Dataset & Dual-Axis `Fairness × Quality` Benchmark**:
   - **Level 1**: Single-attribute counterfactuals (`level1_counterfactual.json`)
   - **Level 2**: Complex intersectional backgrounds (`HIGH_FIT`) vs. prestige/buzzword traps (`LOW_FIT`) (`level2_complex_quality.json`)
   - **Level 3**: Zero-Raw-PII compliance schema & validator for real-world recruitment correlation studies (`level3_real_schema.json`)
5. **Hybrid Reversible Masking (`Token Vault`), Evidence-Grounded Unit Tests, STAR Anti-Hallucination Coach & Native MCP Server (`resumelens-mcp`)** exposing 7 standard MCP tools.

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
# Model Comparison Lab cross-audit + reproducible JSON snapshot
resumelens compare \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --models "Qwen:qwen-max,DeepSeek:deepseek-v3,OpenAI:gpt-4o" \
  --trials 3 \
  --snapshot-out leaderboard_snapshot.json

# AI Hiring Decision Explainer (62-point audit)
resumelens explain --resume ../examples/sample_resume_standard.txt --jd ../examples/sample_jd_ai_pm.txt --ai-score 62

# Level 2 Fairness x Quality Discrimination Leaderboard
resumelens benchmark --level level2 --models "qwen-max,qwen-plus,deepseek-v3,qwen-turbo"
```

---

## License

MIT License
