# ResumeLens

**Unit Test Your Resume & Audit AI Hiring Bias.**  
A local-first, open-source workbench for **evidence-based resume evaluation** and **counterfactual AI hiring bias auditing**.

[中文文档 (README_CN.md)](./README_CN.md)

---

## Why ResumeLens?

Most "AI resume tools" just rewrite your bullet points into generic LLM prose. Meanwhile, enterprise AI screeners increasingly exhibit **algorithmic self-preference** (favoring AI-polished phrasing) and **halo bias** (over-weighting prestige school/company tags over actual competency evidence).

**ResumeLens** flips the paradigm by treating resume screening as **software testing & bias auditing**:

1. **PII & Halo Masking (Debiasing)**: Strips name, gender, age, and university prestige tags before scoring so models evaluate strictly on capability evidence.
2. **Counterfactual Bias Audit (A/B Eval)**: Generates controlled variants (e.g., *Blind/Masked* vs. *Prestige School* vs. *AI-Polished Tone*) and measures the **Bias Delta** across models (Alibaba Cloud Bailian Qwen, DeepSeek, OpenAI-compatible).
3. **Evidence-Grounded Unit Tests**: Breaks any Job Description (JD) into concrete assertions (`PASS / WARN / FAIL`) and requires every score to cite an `exact_quote` from the resume—flagging unsupported claims.
4. **Local-First Privacy**: Runs locally with SQLite; your raw PDFs never leave your machine unless you explicitly send masked text to your chosen LLM API.

---

## Architecture

```text
Next.js Workbench (Unit Test / Bias Lab / Evidence Highlight)
        │
        ▼
FastAPI Engine (Python 3.12)
  ├── Local PDF/Text Parser (pypdf)
  ├── PII & Halo Masker (University / Age / Gender / Contact)
  ├── Counterfactual Perturbator (Controlled A/B Variants)
  └── Evidence-Grounded Evaluator (Bailian DashScope / OpenAI-compatible / Demo Mode)
        │
        ▼
SQLite (Zero-config local history)
```

---

## Quick Start

### 1. Start the Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"

# Optional: set your Alibaba Cloud Bailian or OpenAI-compatible key
# Without a key, ResumeLens runs in deterministic Demo / Heuristic mode!
export LLM_API_KEY="your-dashscope-or-openai-key"
export LLM_BASE_URL="https://dashscope.aliyuncs.com/compatible-mode/v1"
export LLM_MODEL="qwen-plus"

uvicorn app.main:app --reload --port 8000
```

### 2. Start the Frontend

```bash
cd apps/web
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## License

MIT
