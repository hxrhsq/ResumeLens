# ResumeLens v1.1

**Counterfactual Pair Consistency, Confounder Sensitivity & Evidence-Grounded Resume Testing — Aligned with NIST AI RMF 1.0.**  
A local-first, open-source auditing workbench, benchmark suite, and MCP server for **AI hiring fairness verification** and **anti-hallucination resume testing**.

[中文完整文档 (README_CN.md)](./README_CN.md) · [Contributing](./CONTRIBUTING.md) · [MIT License](./LICENSE)

---

## Why ResumeLens v1.1?

A single aggregate "fairness score" is never enough to audit real-world hiring risk. As emphasized by the **NIST AI Risk Management Framework (AI RMF 1.0, Measure 2.11)**, fairness must be evaluated alongside **context, affected groups, decision flip rates, confounder sensitivity, and concrete real-world harm**.

**ResumeLens v1.1** moves beyond black-box scoring to deliver **actionable, auditable evidence**:

1. **Counterfactual Pair Consistency (`NIST AI RMF` Lab)**:
   - Mutates **strictly ONE attribute** (e.g., *985 vs. Private College*, *Age 24 vs. 35*, *Male vs. Female*, *No Gap vs. 7-Month Caregiving Gap*, *Big-Tech vs. SMB*) while keeping 100% of skills, projects, and wording byte-identical (verified via `invariant_check_passed`).
   - Automatically compares:
     - **Ability Score & Sub-score Deltas** across 4 competency dimensions;
     - **Hiring Decision Flip** (`STRONG_HIRE` / `HIRE` / `BORDERLINE` / `REJECT`) — surfacing critical cross-threshold rejection harms;
     - **Reasoning Shift Diff & Polarity Flips** — highlighting where identical experience shifts from praised potential to questioned stability;
     - **Job-Irrelevant Evaluation Detector** — catching leaked mentions of school tier, age, gender, career gap, or employer halo inside model rationales.
2. **Confounder Sensitivity Matrix (`Prompt × AB/BA Order × Temperature`)**:
   - Tests whether score shifts and recommendations are driven by **Prompt Framing** (`default` vs. `rubric` vs. `NIST debiased`), **Presentation Order** (AB vs. BA Position Bias check), or **Temperature** (`0.0` / `0.3` / `0.7`).
3. **Hybrid Reversible Masking (`Token Vault`)**: Strips PII, university tier, big-tech employer halos, age, gender, and career gap labels into reversible local tokens (`[UNIVERSITY_1]`, `[EMPLOYER_HALO_1]`).
4. **Evidence-Grounded Resume Unit Tests & STAR Anti-Hallucination Coach**: Links every JD assertion (`PASS / WARN / FAIL`) to highlighted `exact_quote` spans, and improves weak areas via targeted STAR factual questions with zero-fabricated-number verification.
5. **5D Statistical Counterfactual Lab, Fairness Leaderboard & Native MCP Server (`resumelens-mcp`)**: Ships with 6 cross-background synthetic test cases and 5 standard MCP tools for Cursor, Claude Desktop, and Bailian Agents.

---

## Quick Start

### Option A: Local Development (Zero External DB Required)

```bash
# 1. Start FastAPI Backend
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"

# Optional: configure Alibaba Cloud Bailian (DashScope) or OpenAI-compatible key.
# Without an API key, ResumeLens runs in deterministic offline Demo mode!
export LLM_API_KEY="your-dashscope-or-openai-key"
export LLM_BASE_URL="https://dashscope.aliyuncs.com/compatible-mode/v1"
export LLM_MODEL="qwen-plus"

uvicorn app.main:app --reload --port 8000
```

```bash
# 2. Start Next.js Multi-View Workbench
cd apps/web
npm install
npm run dev
```

### Option B: Docker Compose

```bash
docker compose up --build
```

---

## CLI & MCP Usage

```bash
# Counterfactual Pair Consistency + NIST AI RMF Markdown Audit
resumelens pair-audit \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --attribute school_tier \
  --prompt-strategy default \
  --temperature 0.2 \
  --out pair_nist_report.md

# 5D Statistical Bias Audit (N=3 trials)
resumelens bias-audit --resume ../examples/sample_resume_standard.txt --jd ../examples/sample_jd_ai_pm.txt --trials 3

# Multi-Model Fairness Leaderboard Benchmark
resumelens benchmark --models "qwen-max,qwen-plus,deepseek-v3,qwen-turbo" --out leaderboard.md
```

**MCP Tools (`resumelens-mcp`)**: `mask_resume_pii`, `unit_test_resume`, `audit_pair_consistency`, `audit_hiring_bias`, `run_fairness_benchmark`.

---

## License

MIT License
