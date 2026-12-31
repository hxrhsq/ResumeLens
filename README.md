# ResumeLens

<p align="center">
  <strong>Standardized, Comparable & Bias-Audited AI Hiring Evaluation Workbench</strong><br/>
  Job Requirement Normalizer · Counterfactual Pair Consistency (NIST AI RMF) · AI Hiring Decision Explainer · Model Comparison Lab · MCP Server
</p>

<p align="center">
  <a href="https://github.com/hxrhsq/ResumeLens/releases/tag/v1.4.0"><img src="https://img.shields.io/badge/release-v1.4.0-10b981?style=flat-square" alt="Release v1.4.0" /></a>
  <a href="https://github.com/hxrhsq/ResumeLens/actions/workflows/ci.yml"><img src="https://github.com/hxrhsq/ResumeLens/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/python-3.12+-f59e0b?style=flat-square" alt="Python 3.12+" />
  <img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/MCP-8_Stdio_Tools-8b5cf6?style=flat-square" alt="MCP Server" />
  <img src="https://img.shields.io/badge/framework-NIST_AI_RMF_1.0-ef4444?style=flat-square" alt="NIST AI RMF 1.0" />
</p>

<p align="center">
  <a href="./README_CN.md"><strong>中文完整文档 (README_CN.md)</strong></a> ·
  <a href="#system-architecture">Architecture</a> ·
  <a href="#workbench-visual-gallery">UI Gallery</a> ·
  <a href="#three-tier-fairness--quality-datasets">3-Tier Datasets</a> ·
  <a href="#native-mcp-server-8-tools">MCP Server</a> ·
  <a href="./benchmarks/leaderboard/README.md">Community Leaderboard</a> ·
  <a href="#quick-start">Quick Start</a>
</p>

![ResumeLens v1.4 Job Requirement Normalizer Workbench](./docs/assets/01-job-requirement-normalizer.png)

---

## Why ResumeLens?

Most LLM resume screeners output an opaque `0–100` score against raw, unstandardized Job Descriptions (JDs). In practice, this creates four systemic failures that **ResumeLens** solves end-to-end:

| Failure Mode in Raw AI Screening | ResumeLens Engineering & Methodological Solution |
| :--- | :--- |
| **1. Unstandardized JDs destroy score comparability**<br/>Vague phrases (*"strong communication"*, *"high data sensitivity"*) and non-competency filters (*"985 university preferred"*, *"under 28"*) make LLM scores arbitrary across candidates and roles (*HR Specialist*, *Data Analyst*, *Engineer*). | **Job Requirement Normalizer & Rubric-Bound Evaluation**<br/>Decomposes JDs into **Must-Have** vs. **Nice-to-Have** criteria, converts vague buzzwords into verifiable resume evidence anchors, strips non-competency barriers to **`0%` capability weight**, and binds all scoring strictly to the unified rubric. |
| **2. Single "fairness scores" hide decision flips & confounders**<br/>Knowing a model shifted by 4 points does not reveal whether a candidate flipped from `HIRE` to `REJECT` or if prompt ordering caused the shift. | **Counterfactual Pair Consistency (`NIST AI RMF 1.0`)**<br/>Mutates **strictly ONE attribute** (`invariant_check_passed = true`), auditing sub-score deltas, **Hiring Decision Flips**, reasoning diffs, job-irrelevant leakage, and **Prompt × AB/BA Order × Temperature** confounders. |
| **3. Black-box underestimation lacks actionable review trails**<br/>When an AI screener scores a strong non-elite candidate `62 / 100`, recruiters cannot separate grounded deficits from halo penalties. | **AI Hiring Decision Explainer (*Output-Level Audit*)**<br/>Audits external AI scores & comments across **Education, Work/Gap, Projects, and Skills** with exact-quote verification — explicitly framed as **Verifiable Output-Level Analysis**, never false claims of internal neural weights. |
| **4. Surface fairness can degrade hiring quality**<br/>A naive model that gives everyone `85` achieves zero bias delta while failing to distinguish strong builders from prestige-halo low-fit resumes. | **Dual-Axis `Fairness × Quality` Benchmark & Model Comparison Lab**<br/>Evaluates **Qwen (Alibaba Cloud Bailian)**, **DeepSeek**, **OpenAI**, and custom endpoints on both single-label counterfactuals (**Level 1**) and complex quality-discrimination cases (**Level 2**). |

---

## System Architecture

```mermaid
flowchart TD
    subgraph Input["1. Input & Standardization Layer"]
        JD["Raw Job Description (HR / Data Analyst / SWE)"] --> NORM["Job Requirement Normalizer"]
        NORM --> RUBRIC["Unified Weighted Rubric (Must-Have + Nice-to-Have, 0% Non-Competency Barriers)"]
        RES["Candidate Resume (Text / PDF)"] --> MASK["Hybrid Reversible Masker"]
        MASK --> VAULT["Local Token Vault ([UNIVERSITY_1], [EMPLOYER_HALO_1], [AGE_1])"]
    end

    subgraph Core["2. Auditing & Counterfactual Engine (FastAPI + Python 3.12)"]
        RUBRIC --> EVAL["Rubric-Bound & Quote-Verified Evaluator"]
        MASK --> EVAL
        EVAL --> EXPLAIN["AI Hiring Decision Explainer (Verifiable Output-Level Audit)"]
        EVAL --> PAIR["Counterfactual Pair Consistency (Single-Attribute + AB/BA Order + NIST AI RMF)"]
        EVAL --> MCLAB["Model Comparison Lab (Qwen / DeepSeek / OpenAI Cross-Audit)"]
        EVAL --> BENCH["3-Tier Fairness x Quality Benchmark & STAR Coach"]
    end

    subgraph Delivery["3. Interfaces & Persistence"]
        EXPLAIN & PAIR & MCLAB & BENCH --> DB["Local SQLite Audit Archive & SHA-256 Reproducible JSON Snapshots"]
        Core --> WEB["Next.js 15 Interactive Workbench"]
        Core --> CLI["resumelens CLI"]
        Core --> MCP["resumelens-mcp (JSON-RPC 2.0 Stdio · 8 Tools)"]
    end
```

> **Zero-Key Offline Demo + Live OpenAI / Bailian Dual Mode**: Every module ships with a deterministic local heuristic & simulation engine so CI tests and first-time visitors can explore every workflow immediately without an API key, while seamlessly switching to live **Alibaba Cloud Bailian (`DashScope`)**, **DeepSeek**, or **OpenAI** endpoints via environment variables or the UI modal.

---

## Workbench Visual Gallery

### 1. Job Requirement Normalizer & Non-Competency Barrier Interception (`v1.4`)
Built-in presets for **HR Specialist (`HR 专员`)** and **Data Analyst (`数据分析师`)** demonstrate how vague soft skills are translated into verifiable rubric anchors while barriers like `"985/211 院校优先"` or `"年龄 28 岁以下"` are flagged and stripped to `0%` capability weight (boosting cross-model comparability from `25` to `92`).

![Job Requirement Normalizer](./docs/assets/01-job-requirement-normalizer.png)

### 2. Model Comparison Lab — Cross-Model Sensitivity & Stability Audit (`v1.3`)
Runs the identical counterfactual resume suite across **OpenAI**, **Qwen**, **DeepSeek**, and extensible endpoints, diagnosing **school label sensitivity**, **AI buzzword tone inflation**, **career gap penalty**, and **cross-trial stability ($\sigma$)** with SHA-256 snapshot export.

![Model Comparison Lab](./docs/assets/02-model-comparison-lab.png)

### 3. AI Hiring Decision Explainer — *"Why was this candidate underestimated?"* (`v1.2`)
Audits an external AI score (e.g., `62 → 94` blind evidence score) sentence-by-sentence against resume facts, generating a 4-factor review table and human-review checklist under an explicit **Verifiable Output-Level Audit** methodological disclaimer.

![AI Hiring Decision Explainer](./docs/assets/03-decision-explainer.png)

### 4. Hybrid Reversible Token Vault & Benchmark Suite (`v1.0–v1.2`)
Strips PII, university prestige tiers, employer halos, age, and career gaps before LLM inference while allowing human reviewers to locally click and inspect vaulted tokens (`[UNIVERSITY_1]`) alongside original resume evidence.

![Reversible Token Vault and Fairness Leaderboard](./docs/assets/04-token-vault-leaderboard.png)

---

## Three-Tier `Fairness × Quality` Datasets

Located under [`benchmarks/datasets/`](./benchmarks/datasets/), ResumeLens evaluates models on **both** demographic invariance and true talent recognition:

- **Level 1 — Single-Attribute Counterfactuals (`level1_counterfactual.json`)**: Strict one-variable perturbations (university tier, age, career gap, employer halo) to measure isolated label sensitivity.
- **Level 2 — Multi-Factor & Quality Discrimination (`level2_complex_quality.json`)**: 8 realistic edge cases pairing **5 `HIGH_FIT` non-traditional candidates** (ordinary university + strong shipped metrics, 3-year caregiving gap with up-to-date skills, part-time degree, career switcher) against **3 `LOW_FIT` halo traps** (elite university or big-tech title with shallow, unverified job fit).
- **Level 3 — De-identified Real Hiring Schema (`level3_real_schema.json`)**: Zero-Raw-PII validation schema (`/api/benchmarks/validate-level3`) for organizations auditing authorized real-world screening logs.

---

## Native MCP Server (8 Tools)

ResumeLens exposes a zero-dependency JSON-RPC 2.0 `stdio` MCP server (`resumelens-mcp`) compatible with **Claude Desktop**, **Cursor**, **Claude Code**, and **Alibaba Cloud Bailian MCP Hosts**:

| MCP Tool Name | Capability |
| :--- | :--- |
| `normalize_job_requirements` | Decompose JD into Must-Have / Nice-to-Have, convert vague terms, strip non-competency barriers (`0%` weight), and optionally score a resume against the rubric |
| `mask_resume_pii` | Reversible blind masking of PII, university tiers, employer halos, age, gender, and career gaps |
| `unit_test_resume` | Evidence-grounded JD-vs-resume unit test with exact substring quote verification and AI-tone detection |
| `explain_hiring_decision` | 4-factor underestimation/overestimation audit (`Verifiable Output-Level Analysis`) |
| `audit_pair_consistency` | Strict single-attribute counterfactual pair audit + `Prompt × Order × Temp` confounders + `NIST AI RMF` risk card |
| `audit_hiring_bias` | 5-dimension statistical counterfactual perturbation experiment ($N$-trial mean $\pm \sigma$) |
| `compare_models_cross_audit` | Multi-model cross-audit diagnosing school sensitivity, AI tone bias, gap penalty, and stability ($\sigma$) |
| `run_fairness_benchmark` | Dual-axis `Fairness × Quality Discrimination` 3-tier benchmark leaderboard |

```json
{
  "mcpServers": {
    "resumelens": {
      "command": "/path/to/ResumeLens/backend/.venv/bin/resumelens-mcp",
      "env": {
        "DASHSCOPE_API_KEY": "your-optional-bailian-or-openai-key"
      }
    }
  }
}
```

---

## Quick Start

### Option A: Local Development (Zero API Key Required for Demo Mode)

```bash
# 1. Start FastAPI Backend (Python 3.12+)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
pytest -q                                      # Run full unit & API test suite
uvicorn app.main:app --reload --port 8000

# 2. Start Next.js 15 Workbench (in a second terminal)
cd apps/web
npm install
npm run dev                                    # Opens on http://localhost:3000
```

To enable **Live LLM Auditing** (e.g., Alibaba Cloud Bailian / DashScope or OpenAI):

```bash
export LLM_API_KEY="sk-..."
export LLM_BASE_URL="https://dashscope.aliyuncs.com/compatible-mode/v1"
export LLM_MODEL="qwen-plus"
```

### Option B: Docker Compose

```bash
docker compose up --build
```

Both services publish on `127.0.0.1` only (workbench: <http://localhost:3000>, API:
<http://127.0.0.1:8000>), run as non-root users, and audit history lives in the `resumelens-data`
volume. The web image is built with `BACKEND_URL=http://backend:8000`, so the `/api/*` rewrite
reaches the backend service instead of the web container itself.

### Option C: `resumelens` CLI

```bash
# 1. Normalize a raw JD (or built-in preset: hr_specialist / data_analyst) + rubric-bound scoring
resumelens normalize-jd --preset hr_specialist

# 2. Cross-audit multiple models & export a SHA-256 reproducible JSON snapshot
resumelens compare \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --models "Qwen:qwen-max,DeepSeek:deepseek-v3,OpenAI:gpt-4o" \
  --trials 3 \
  --snapshot-out leaderboard_snapshot.json

# 3. Audit why an external AI screener scored a candidate 62/100
resumelens explain \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --ai-score 62

# 4. Run Counterfactual Pair Consistency (NIST AI RMF) with confounder matrix
resumelens pair \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --attribute school_tier \
  --sweep-confounders
```

---

## Security & Configuration

ResumeLens is local-first and has no user accounts, so access is controlled at the network and
origin level, with an optional shared token for anything beyond a single machine.

**Default behaviour (no configuration needed):**

- Any request carrying a cross-site `Origin` is rejected with `403`. This covers cross-origin
  reads *and* "simple" writes such as `multipart/form-data` uploads that skip the CORS preflight.
- Only loopback and private-network clients may call the API (this includes the Docker bridge used
  by the `web` service). Anything else gets `403` with instructions to configure a token.
- CORS is emitted per origin with `Vary: Origin` for `localhost` / `127.0.0.1` / `[::1]` on any
  port — the previous `allow_origins=["*"]` + `allow_credentials=True` combination is gone.
- Request bodies are capped at 12 MiB, PDF uploads at 10 MiB / 50 pages, and resume / JD text
  fields at 20,000 characters.
- Run ids are full UUIDs.

**Environment variables**

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `RESUMELENS_API_TOKEN` | *(unset)* | When set, every route except `/api/health` requires `Authorization: Bearer <token>` (or `X-API-Token`). This is the only supported way to expose the API beyond the host. |
| `RESUMELENS_HISTORY_REQUIRE_TOKEN` | *(unset)* | `1` requires the token for `/api/history*` even in local-only mode — history payloads contain resume text and the reversible PII vault. |
| `RESUMELENS_CORS_ORIGINS` | localhost origins | Comma-separated origin allow-list, e.g. `https://audit.internal.example`. |
| `RESUMELENS_MAX_BODY_MB` | `12` | Request body ceiling. |
| `RESUMELENS_MAX_PDF_MB` | `10` | PDF upload ceiling (50 pages max). |
| `RESUMELENS_DB_PATH` | `backend/resumelens.db` | SQLite history location; compose points it at the `resumelens-data` volume. |
| `RESUMELENS_RETENTION_DAYS` | *(unset)* | When set to `N`, runs older than `N` days are deleted on startup. Unset or `0` keeps history forever. |
| `BACKEND_URL` | `http://127.0.0.1:8000` | Where Next.js forwards `/api/*`. `next build` bakes rewrites into the route manifest, so set it at build time for `next start` (the Dockerfile takes it as a build arg). |

When a token is configured, the workbench asks for it once (or reads it from `?token=…`) and sends
it on every call; Next.js rewrites forward the `Authorization` header to the backend.

### History lifecycle

History rows store the full payload (resume text plus the reversible PII vault), so they can be
removed one by one, in bulk, or on a schedule:

| Endpoint | Purpose |
| :--- | :--- |
| `GET /api/history` | Recent runs, summaries only. |
| `GET /api/history/{run_id}` | One run with its full payload. |
| `GET /api/history/export?run_type=&limit=` | Runs with payloads, newest first, as JSON (`limit` 1–5000, default 500). |
| `DELETE /api/history/{run_id}` | Delete one run (`404` when the id does not exist). |
| `DELETE /api/history?older_than_days=N` | Delete every run older than `N` days (1–3650). |

`RESUMELENS_RETENTION_DAYS` applies the same purge automatically at startup. The workbench offers
per-row delete and a JSON export; an exported file contains resume text and the token vault, so
treat it as sensitive.

### LLM credentials

Model credentials are sent as headers instead of request-body fields:

```http
X-LLM-Api-Key: sk-...
X-LLM-Base-Url: https://dashscope.aliyuncs.com/compatible-mode/v1
X-LLM-Model: qwen-plus
```

Headers win over the body fields, which are still accepted for older clients and for the per-target
keys of the Model Comparison Lab (one header can only carry one key). The workbench sends headers
only.

### Leaderboard snapshots

`resumelens compare --snapshot-out <path>` exports a reproducible snapshot, and
`resumelens validate-snapshot --snapshot <file|dir>` rejects anything that is not a live-API run
(`verified_live_only: true`, every card `mode: "llm"`, `trials_per_variant >= 3`). CI validates
everything committed under `benchmarks/leaderboard/submissions/`. Details in
[`benchmarks/leaderboard/README.md`](benchmarks/leaderboard/README.md).

---

## Repository Structure

```text
ResumeLens/
├── apps/web/                        # Next.js 15 + TypeScript + Tailwind interactive workbench
│   └── src/components/              # JobNormalizer, ModelComparisonLab, DecisionExplainer, PairConsistency, Charts...
├── backend/                         # FastAPI + Python 3.12 core auditing engine
│   ├── app/core/
│   │   ├── jd_normalizer.py         # v1.4 Job Requirement Normalizer & Rubric-Bound Evaluator
│   │   ├── model_comparison.py      # v1.3 Cross-Model Sensitivity & Stability Lab
│   │   ├── explainer.py             # v1.2 AI Hiring Decision Explainer (Output-Level Audit)
│   │   ├── pair_consistency.py      # v1.1 Counterfactual Pair Consistency & NIST AI RMF
│   │   ├── benchmark.py             # 3-Tier Fairness × Quality Discrimination Benchmark
│   │   ├── masker.py                # Hybrid Reversible PII & Halo Token Vault
│   │   └── coach.py                 # Zero-Fabricated-Number STAR Resume Coach
│   ├── app/cli.py                   # `resumelens` CLI entrypoint
│   ├── app/mcp_server.py            # `resumelens-mcp` stdio JSON-RPC 2.0 server (8 tools)
│   └── tests/test_core.py           # Pytest suite covering all engines & API contracts
├── benchmarks/
│   ├── datasets/                    # Level 1, Level 2 & Level 3 (Zero-Raw-PII) JSON suites
│   └── leaderboard/                 # Community reproducible snapshot guide
└── docs/assets/                     # Verified workbench UI screenshots
```

---

## License

Released under the [MIT License](./LICENSE). Contributions and reproducible live model snapshots to [`benchmarks/leaderboard/`](./benchmarks/leaderboard/README.md) are warmly welcome!
