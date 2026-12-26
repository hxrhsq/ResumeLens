import argparse
import asyncio
import json
from pathlib import Path
from app.core.benchmark import run_fairness_benchmark
from app.core.evaluator import run_bias_audit, run_unit_test
from app.core.explainer import run_decision_explainer
from app.core.masker import mask_resume_with_vault
from app.core.pair_consistency import run_pair_consistency_audit
from app.core.perturbator import generate_counterfactual_variants
from app.core.reporter import (
    build_bias_audit_markdown,
    build_decision_explainer_markdown,
    build_leaderboard_markdown,
    build_pair_consistency_markdown,
)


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


def main() -> None:
    parser = argparse.ArgumentParser(description="ResumeLens v1.2 CLI")
    parser.add_argument(
        "command", choices=["unit-test", "bias-audit", "pair-audit", "explain", "benchmark"]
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
        default="qwen-max,qwen-plus,deepseek-v3,qwen-turbo",
        help="Comma-separated models for benchmark command",
    )
    parser.add_argument("--api-key", default=None)
    parser.add_argument("--base-url", default=None)
    parser.add_argument("--model", default=None)
    parser.add_argument("--out", default=None, help="Output Markdown path")
    args = parser.parse_args()
    asyncio.run(_run(args))


if __name__ == "__main__":
    main()
