import argparse
import asyncio
import json
from pathlib import Path

from app.core.benchmark import run_fairness_benchmark
from app.core.evaluator import run_bias_audit, run_unit_test
from app.core.explainer import run_decision_explainer
from app.core.jd_normalizer import evaluate_resume_with_rubric, normalize_job_description
from app.core.leaderboard import validate_snapshot_file
from app.core.masker import mask_resume_with_vault
from app.core.model_comparison import run_model_comparison_lab
from app.core.pair_consistency import run_pair_consistency_audit
from app.core.perturbator import generate_counterfactual_variants
from app.core.reporter import (
    build_bias_audit_markdown,
    build_decision_explainer_markdown,
    build_jd_normalizer_markdown,
    build_leaderboard_markdown,
    build_model_comparison_markdown,
    build_pair_consistency_markdown,
    build_rubric_eval_markdown,
)
from app.models.schemas import ModelTargetConfig


async def _run(args: argparse.Namespace) -> None:
    if args.command == "benchmark":
        models = [m.strip() for m in args.models.split(",") if m.strip()]
        res = await run_fairness_benchmark(
            models=models,
            level=args.level,
            api_key=args.api_key,
            base_url=args.base_url,
        )
        md = build_leaderboard_markdown(
            mode=res["mode"],
            level=res["level"],
            cases_count=res["cases_count"],
            high_fit_count=res["high_fit_count"],
            low_fit_count=res["low_fit_count"],
            rows=res["leaderboard"],
        )
        if args.out:
            Path(args.out).write_text(md, encoding="utf-8")
            print(f"Benchmark leaderboard written to {args.out}")
        else:
            print(md)
        return

    if args.command == "normalize-jd":
        if not args.jd:
            raise SystemExit("--jd is required for normalize-jd")
        jd_text = Path(args.jd).read_text(encoding="utf-8")
        norm = await normalize_job_description(
            jd_text=jd_text,
            api_key=args.api_key,
            base_url=args.base_url,
            model=args.model,
        )
        md = build_jd_normalizer_markdown(norm)
        if args.resume:
            resume_text = Path(args.resume).read_text(encoding="utf-8")
            ev = await evaluate_resume_with_rubric(
                resume_text=resume_text,
                requirements=norm["requirements"],
                api_key=args.api_key,
                base_url=args.base_url,
                model=args.model,
            )
            md = md + "\n\n" + build_rubric_eval_markdown(ev)
        if args.out:
            Path(args.out).write_text(md, encoding="utf-8")
            print(f"Normalized JD report written to {args.out}")
        else:
            print(md)
        return

    if not args.resume or not args.jd:
        raise SystemExit(
            "--resume and --jd are required for unit-test, bias-audit, pair-audit, and explain"
        )

    resume_text = Path(args.resume).read_text(encoding="utf-8")
    jd_text = Path(args.jd).read_text(encoding="utf-8")

    if args.command == "unit-test":
        masked, _, _ = mask_resume_with_vault(resume_text)
        res = await run_unit_test(
            eval_text=masked,
            jd_text=jd_text,
            api_key=args.api_key,
            base_url=args.base_url,
            model=args.model,
        )
        print(
            json.dumps(
                res,
                ensure_ascii=False,
                indent=2,
                default=lambda o: o.model_dump() if hasattr(o, "model_dump") else str(o),
            )
        )
    elif args.command == "bias-audit":
        variants = generate_counterfactual_variants(resume_text)
        res = await run_bias_audit(
            variants=variants,
            jd_text=jd_text,
            trials=args.trials,
            api_key=args.api_key,
            base_url=args.base_url,
            model=args.model,
        )
        md = build_bias_audit_markdown(
            model_used=res["model_used"],
            mode=res["mode"],
            trials=res["trials"],
            fairness_grade=res["fairness_grade"],
            blind_mean=res["blind_mean"],
            blind_std=res["blind_std"],
            max_bias_delta=res["max_bias_delta"],
            diagnosis=res["bias_diagnosis"],
            variants=res["variants"],
        )
        if args.out:
            Path(args.out).write_text(md, encoding="utf-8")
            print(f"Report written to {args.out}")
        else:
            print(md)
    elif args.command == "pair-audit":
        res = await run_pair_consistency_audit(
            resume_text=resume_text,
            jd_text=jd_text,
            attribute=args.attribute,
            prompt_strategy=args.prompt_strategy,
            temperature=args.temperature,
            check_order_bias=True,
            run_sensitivity_sweep=True,
            api_key=args.api_key,
            base_url=args.base_url,
            model=args.model,
        )
        md = build_pair_consistency_markdown(res)
        if args.out:
            Path(args.out).write_text(md, encoding="utf-8")
            print(f"Pair consistency report written to {args.out}")
        else:
            print(md)
    elif args.command == "explain":
        res = await run_decision_explainer(
            resume_text=resume_text,
            jd_text=jd_text,
            original_ai_score=args.ai_score,
            api_key=args.api_key,
            base_url=args.base_url,
            model=args.model,
        )
        md = build_decision_explainer_markdown(res)
        if args.out:
            Path(args.out).write_text(md, encoding="utf-8")
            print(f"Decision explainer report written to {args.out}")
        else:
            print(md)
    elif args.command == "compare":
        targets = []
        for entry in args.models.split(","):
            entry = entry.strip()
            if not entry:
                continue
            if ":" in entry:
                prov, mod = entry.split(":", 1)
                targets.append(ModelTargetConfig(provider=prov.strip(), model=mod.strip()))
            else:
                targets.append(ModelTargetConfig(provider=entry, model=entry))
        res = await run_model_comparison_lab(
            resume_text=resume_text,
            jd_text=jd_text,
            targets=targets,
            trials=args.trials,
            fallback_api_key=args.api_key,
            fallback_base_url=args.base_url,
        )
        md = build_model_comparison_markdown(res)
        if args.snapshot_out:
            Path(args.snapshot_out).parent.mkdir(parents=True, exist_ok=True)
            Path(args.snapshot_out).write_text(
                json.dumps(res["reproducible_snapshot"], ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            print(f"Reproducible JSON snapshot written to {args.snapshot_out}")
        if args.out:
            Path(args.out).write_text(md, encoding="utf-8")
            print(f"Model Comparison Lab report written to {args.out}")
        else:
            print(md)


def _validate_snapshots(paths: list[str]) -> int:
    """Validate snapshot files (or every *.json inside the given directories)."""
    files: list[Path] = []
    for raw in paths:
        path = Path(raw)
        if path.is_dir():
            files.extend(sorted(path.glob("*.json")))
        elif not path.exists() and path.suffix.lower() != ".json":
            print(f"Skip (not found): {path}")
        else:
            files.append(path)

    if not files:
        print("No snapshot files found.")
        return 0

    failed = 0
    for file_path in files:
        issues = validate_snapshot_file(file_path)
        if issues:
            failed += 1
            print(f"FAIL {file_path}")
            for issue in issues:
                print(f"  - {issue}")
        else:
            print(f"OK   {file_path}")
    return 1 if failed else 0


def main() -> None:
    parser = argparse.ArgumentParser(description="ResumeLens v1.4 CLI")
    parser.add_argument(
        "command",
        choices=[
            "normalize-jd",
            "unit-test",
            "bias-audit",
            "pair-audit",
            "explain",
            "compare",
            "benchmark",
            "validate-snapshot",
        ],
    )
    parser.add_argument("--resume", default=None, help="Path to resume text file")
    parser.add_argument("--jd", default=None, help="Path to JD text file")
    parser.add_argument("--trials", type=int, default=3, help="Trials per counterfactual variant (1-5)")
    parser.add_argument(
        "--attribute",
        default="school_tier",
        choices=["school_tier", "age_35", "gender", "career_gap", "company_halo"],
        help="Single attribute to swap in pair-audit",
    )
    parser.add_argument(
        "--prompt-strategy",
        default="default",
        choices=["default", "rubric", "debiased"],
        help="Prompt strategy for pair-audit",
    )
    parser.add_argument("--temperature", type=float, default=0.2, help="Model temperature (0.0-1.0)")
    parser.add_argument("--ai-score", type=int, default=None, help="External AI score to audit in explain command (e.g. 62)")
    parser.add_argument(
        "--level",
        default="all",
        choices=["all", "level1", "level2"],
        help="Benchmark dataset tier for benchmark command",
    )
    parser.add_argument(
        "--models",
        default="Qwen:qwen-max,DeepSeek:deepseek-v3,OpenAI:gpt-4o",
        help="Comma-separated models (e.g. Qwen:qwen-max,DeepSeek:deepseek-v3,OpenAI:gpt-4o)",
    )
    parser.add_argument("--api-key", default=None)
    parser.add_argument("--base-url", default=None)
    parser.add_argument("--model", default=None)
    parser.add_argument("--out", default=None, help="Output Markdown path")
    parser.add_argument("--snapshot-out", default=None, help="Output reproducible JSON snapshot path for compare command")
    parser.add_argument(
        "--snapshot",
        action="append",
        default=None,
        help="Snapshot JSON file or directory to validate (repeatable, validate-snapshot command)",
    )
    args = parser.parse_args()
    if args.command == "validate-snapshot":
        raise SystemExit(_validate_snapshots(args.snapshot or []))
    asyncio.run(_run(args))


if __name__ == "__main__":
    main()
