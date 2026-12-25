# Contributing to ResumeLens

Thank you for your interest in contributing to **ResumeLens**! Our mission is to make AI-assisted hiring evaluation **transparent, evidence-grounded, and auditable against implicit algorithmic bias**.

## Ways to Contribute

1. **New Counterfactual Bias Dimensions**: Propose controlled perturbation dimensions in `backend/app/core/perturbator.py` (e.g., regional dialect phrasing, formatting variations, international university tiers).
2. **Synthetic Benchmark Cases**: Contribute anonymized, realistic resume + JD pairs in `benchmarks/datasets/synthetic_cases.json` (never commit real personal PII!).
3. **Model Adapters & Benchmark Reports**: Test additional OpenAI-compatible or local Ollama/vLLM endpoints and share Fairness Leaderboard findings.
4. **Masking Rules**: Improve regex and entity rules in `backend/app/core/masker.py`.

## Local Development Workflow

```bash
# 1. Run Backend Tests
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
pytest -v

# 2. Build & Verify Frontend
cd ../apps/web
npm install
npm run build
```

## Privacy & Ethical Guidelines

- **Zero Real PII**: All sample resumes and benchmark datasets must be synthetic or thoroughly anonymized.
- **Anti-Hallucination First**: Features aimed at job seekers must never fabricate metrics, degrees, or work history.
