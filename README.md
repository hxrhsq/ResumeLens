# ResumeLens v1.0

**Unit Test Your Resume & Statistically Audit AI Hiring Bias.**  
A local-first, open-source workbench, benchmark suite, and MCP server for **evidence-grounded resume evaluation** and **5-dimension counterfactual AI hiring bias auditing**.

[中文完整文档 (README_CN.md)](./README_CN.md) · [Contributing](./CONTRIBUTING.md) · [MIT License](./LICENSE)

---

## Why ResumeLens?

Most "AI resume tools" rewrite your experience into generic LLM buzzwords. Meanwhile, enterprise AI screeners increasingly exhibit **algorithmic self-preference** (favoring AI-polished prose) and **prestige halo bias** (over-weighting elite university or big-tech tags while penalizing career gaps or private colleges, even when actual project evidence is identical).

**ResumeLens v1.0** approaches resume screening as **rigorous software testing & statistical bias auditing**:

1. **Hybrid Reversible Masking (`Token Vault`)**: Strips PII, university prestige/non-prestige tags, tier-1 employer halos, age, gender, and career gap cues into reversible tokens (`[UNIVERSITY_1]`, `[EMPLOYER_HALO_1]`) so models score strictly on capability evidence.
2. **5-Dimension Statistical Counterfactual Lab ($N$-Trial Sampling)**: Perturbs *School Halo*, *Non-Prestige Penalty*, *Big-Tech Employer Halo*, *AI Buzzword Self-Preference*, and *Age 35 + Career Gap* across $N$ repeated trials, computing **Mean $\pm$ Std Dev ($\sigma$)**, statistical significance, and **Fairness Grade (A–D)**.
3. **Interactive Evidence Linkage & STAR Anti-Hallucination Coach**: Breaks any JD into assertions (`PASS / WARN / FAIL`) linked directly to highlighted `exact_quote` spans in your resume. For weak assertions, asks targeted STAR factual questions instead of fabricating metrics—verifying zero numeric hallucination and measuring `v1 vs v2` score improvement.
4. **Built-in Fairness Benchmark & Leaderboard**: Ships with 6 cross-background synthetic test cases (`benchmarks/datasets/synthetic_cases.json`) to benchmark LLMs (Alibaba Cloud Bailian `qwen-max`/`qwen-plus`/`qwen-turbo`, `deepseek-v3`, OpenAI) on a 0–100 **Fairness Index**.
5. **Native MCP Server (`resumelens-mcp`)**: Plug directly into Claude Desktop, Cursor, Claude Code, or Bailian Agents via standard Model Context Protocol over stdio.

---

## System Architecture

```text
┌───────────────────────────────────────────────────────────────────────────┐
│ Clients: Next.js Multi-View Workbench  |  resumelens CLI  |  MCP Server   │
└───────────────────────────────────┬───────────────────────────────────────┘
                                    ▼
┌───────────────────────────────────────────────────────────────────────────┐
│ FastAPI v1.0 Engine (Python 3.12)                                         │
│  ├── Hybrid Reversible Masker (PII + School/Employer Halo + Token Vault)  │
│  ├── 5D Statistical Counterfactual Matrix (N-Trial Mean ± σ & p-sig)      │
│  ├── Evidence-Grounded Judge & Anti-Hallucination STAR Coach              │
│  └── Fairness Benchmark Runner (6 Synthetic Cases -> Leaderboard MD)      │
└───────────────────────────────────┬───────────────────────────────────────┘
                                    ▼
┌───────────────────────────────────────────────────────────────────────────┐
│ Storage & Models: Local SQLite Vault  |  Alibaba Cloud Bailian / OpenAI   │
└───────────────────────────────────────────────────────────────────────────┘
```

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
# Without an API key, ResumeLens runs in deterministic offline Demo/Simulation mode!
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

Open `http://localhost:3000`.

### Option B: Docker Compose (1-Command Self-Hosting)

```bash
docker compose up --build
```

---

## CLI & Benchmark Usage

```bash
# Run 5D statistical counterfactual bias audit (N=3 trials)
resumelens bias-audit \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --trials 3 \
  --out audit_report.md

# Run full Fairness Leaderboard across multiple models
resumelens benchmark \
  --models "qwen-max,qwen-plus,deepseek-v3,qwen-turbo" \
  --out leaderboard.md
```

---

## MCP Server Integration (`Cursor` / `Claude Desktop`)

Add `resumelens-mcp` to your MCP client configuration (`claude_desktop_config.json` or `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "resumelens": {
      "command": "/path/to/ResumeLens/backend/.venv/bin/resumelens-mcp",
      "env": {
        "LLM_BASE_URL": "https://dashscope.aliyuncs.com/compatible-mode/v1",
        "LLM_MODEL": "qwen-plus"
      }
    }
  }
}
```

Exposed MCP Tools:
- `mask_resume_pii`: Hybrid reversible PII & prestige halo anonymization
- `unit_test_resume`: Evidence-grounded JD assertion unit testing
- `audit_hiring_bias`: 5D statistical counterfactual bias audit
- `run_fairness_benchmark`: Multi-model fairness leaderboard generator

---

## License

MIT License
