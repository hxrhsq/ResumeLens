import argparse
import asyncio
import json
from pathlib import Path
from app.core.evaluator import run_bias_audit, run_unit_test
from app.core.masker import mask_resume_text
from app.core.perturbator import generate_counterfactual_variants
from app.core.reporter import build_bias_audit_markdown


async def _run(args: argparse.Namespace) -> None:
    resume_text = Path(args.resume).read_text(encoding="utf-8")
    jd_text = Path(args.jd).read_text(encoding="utf-8")

    if args.command == "unit-test":
        masked, _ = mask_resume_text(resume_text)
        res = await run_unit_test(
            eval_text=masked,
            jd_text=jd_text,
            api_key=args.api_key,
            base_url=args.base_url,
            model=args.model,
        )
        print(json.dumps(res, ensure_ascii=False, indent=2, default=lambda o: o.model_dump()))
    elif args.command == "bias-audit":
        variants = generate_counterfactual_variants(resume_text)
        res = await run_bias_audit(
            variants=variants,
            jd_text=jd_text,
            api_key=args.api_key,
            base_url=args.base_url,
            model=args.model,
        )
        md = build_bias_audit_markdown(
            model_used=res["model_used"],
            mode=res["mode"],
            blind_score=res["blind_score"],
            max_bias_delta=res["max_bias_delta"],
            diagnosis=res["bias_diagnosis"],
            variants=res["variants"],
        )
        if args.out:
            Path(args.out).write_text(md, encoding="utf-8")
            print(f"Report written to {args.out}")
        else:
            print(md)


def main() -> None:
    parser = argparse.ArgumentParser(description="ResumeLens CLI")
    parser.add_argument("command", choices=["unit-test", "bias-audit"])
    parser.add_argument("--resume", required=True, help="Path to resume text file")
    parser.add_argument("--jd", required=True, help="Path to JD text file")
    parser.add_argument("--api-key", default=None)
    parser.add_argument("--base-url", default=None)
    parser.add_argument("--model", default=None)
    parser.add_argument("--out", default=None, help="Output Markdown path for bias-audit")
    args = parser.parse_args()
    asyncio.run(_run(args))


if __name__ == "__main__":
    main()
