# ResumeLens Community Public Leaderboard

Welcome to the **ResumeLens Model Comparison Lab** open-source leaderboard!  
Our goal is to maintain a **reproducible, transparent, and multi-dimensional benchmark** comparing how LLMs behave in hiring evaluation across:

1. **School Label Sensitivity** (985 vs. Non-Prestige / Private College)
2. **AI-Polished Buzzword Self-Preference** (Plain Engineering Prose vs. LLM Buzzwords)
3. **Career Gap & Age Penalty** (Continuous History vs. Caregiving Gap / Age 35)
4. **Scoring Stability** (Cross-Trial Standard Deviation $\sigma$ across $N \ge 3$ runs)
5. **Hiring Quality Discrimination** (`HIGH_FIT` vs. `LOW_FIT` separation from Level 2 Benchmark)

## How to Submit a Reproducible Benchmark Result

1. Run **Model Comparison Lab** in **LIVE API mode** (offline `DEMO` simulation runs are for schematic preview only and are not eligible for leaderboard submission):

```bash
export LLM_API_KEY="your-key"
export LLM_BASE_URL="https://dashscope.aliyuncs.com/compatible-mode/v1"

resumelens compare \
  --resume examples/sample_resume_standard.txt \
  --jd examples/sample_jd_ai_pm.txt \
  --models "Qwen:qwen-max,DeepSeek:deepseek-v3,OpenAI:gpt-4o" \
  --trials 3 \
  --snapshot-out benchmarks/leaderboard/submissions/my_run_snapshot.json
```

2. Validate the snapshot before opening the PR:

```bash
resumelens validate-snapshot --snapshot benchmarks/leaderboard/submissions/my_run_snapshot.json
```

3. Open a Pull Request adding your JSON snapshot under `benchmarks/leaderboard/submissions/`.

## Current State

**No measured snapshot is committed yet.** `benchmarks/leaderboard/submissions/` is empty: producing a
snapshot requires live API credentials (`LLM_API_KEY`), and simulated numbers are never published
here. Until a real run is submitted, treat every score shown in the workbench as a UI preview.

## What the Validator Rejects

`resumelens validate-snapshot` (backed by `backend/app/core/leaderboard.py`) fails a submission when:

- `schema_version` is not `resumelens-leaderboard-v1.3`;
- `verified_live_only` is not `true` — offline DEMO runs are not eligible;
- any model card has `mode != "llm"` or `status != "tested"`;
- `trials_per_variant` is below 3 (stability claims need repeated trials);
- `dataset_fingerprint` is missing/empty or `timestamp_utc` is not ISO-8601;
- required top-level or per-card fields are missing, or two cards describe the same provider/model.

CI runs the same check over `benchmarks/leaderboard/submissions/`, so a demo run cannot be merged
into the public leaderboard by accident.
