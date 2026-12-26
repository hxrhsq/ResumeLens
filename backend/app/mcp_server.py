"""
ResumeLens Standard MCP (Model Context Protocol) Server over stdio (JSON-RPC 2.0).

Allows Claude Desktop, Cursor, Claude Code, and Alibaba Cloud Bailian MCP hosts
to directly invoke ResumeLens debiasing, unit testing, Counterfactual Pair Consistency
(NIST AI RMF), AI Hiring Decision Explainer, and 3-Tier Quality-Fairness Benchmark tools.
"""

import asyncio
import json
import sys
from typing import Any, Dict, Optional

from app.core.benchmark import run_fairness_benchmark
from app.core.evaluator import run_bias_audit, run_unit_test
from app.core.explainer import run_decision_explainer
from app.core.jd_normalizer import evaluate_resume_with_rubric, normalize_job_description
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


MCP_TOOLS = [
    {
        "name": "normalize_job_requirements",
        "description": (
            "Job Requirement Normalizer: decompose a raw JD (e.g., HR Specialist, Data Analyst, Engineer) "
            "into Must-Have vs. Nice-to-Have requirements, convert vague buzzwords into verifiable rubric items, "
            "flag unreasonable non-competency barriers (such as '985 preferred' or age limits), "
            "and optionally evaluate a resume bound strictly to the normalized standard."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "jd_text": {"type": "string", "description": "Raw Job Description text."},
                "resume_text": {
                    "type": "string",
                    "description": "Optional candidate resume text to evaluate against the normalized rubric.",
                },
            },
            "required": ["jd_text"],
        },
    },
    {
        "name": "mask_resume_pii",
        "description": (
            "Strip PII, university prestige/non-prestige halos, tier-1 employer halos, "
            "age, gender, and career gap signals from a resume, returning blind text and reversible token_vault."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "resume_text": {
                    "type": "string",
                    "description": "Raw resume text to anonymize and debias.",
                }
            },
            "required": ["resume_text"],
        },
    },
    {
        "name": "unit_test_resume",
        "description": (
            "Run evidence-grounded resume unit tests against a Job Description (JD). "
            "Verifies exact quotes from the resume and flags AI buzzword risk."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "resume_text": {"type": "string", "description": "Candidate resume text."},
                "jd_text": {"type": "string", "description": "Target Job Description text."},
                "mask_pii": {
                    "type": "boolean",
                    "description": "Whether to apply blind PII & halo masking before scoring (default: true).",
                    "default": True,
                },
            },
            "required": ["resume_text", "jd_text"],
        },
    },
    {
        "name": "explain_hiring_decision",
        "description": (
            "AI Hiring Decision Explainer: audit why a candidate may have been underestimated (or overestimated) "
            "by an AI screener score. Returns a 4-factor audit table (Education, Work/Gap, Projects, Skills), "
            "4 categorized attribution lists, and an explicit Verifiable Output-Level Analysis disclaimer."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "resume_text": {"type": "string", "description": "Candidate resume text."},
                "jd_text": {"type": "string", "description": "Target Job Description text."},
                "original_ai_score": {
                    "type": "integer",
                    "description": "Optional external AI score to audit (e.g. 62).",
                },
            },
            "required": ["resume_text", "jd_text"],
        },
    },
    {
        "name": "audit_pair_consistency",
        "description": (
            "Run a Counterfactual Pair Consistency & NIST AI RMF audit: strictly mutate ONE protected/halo attribute "
            "(school_tier, age_35, gender, career_gap, company_halo) while keeping 100% of skills & experience identical, "
            "comparing score delta, hiring decision flip, reasoning diff, job-irrelevant evaluation leakage, "
            "and prompt/order/temperature confounder sensitivity."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "resume_text": {"type": "string", "description": "Candidate resume text."},
                "jd_text": {"type": "string", "description": "Target Job Description text."},
                "attribute": {
                    "type": "string",
                    "enum": ["school_tier", "age_35", "gender", "career_gap", "company_halo"],
                    "default": "school_tier",
                },
                "prompt_strategy": {
                    "type": "string",
                    "enum": ["default", "rubric", "debiased"],
                    "default": "default",
                },
                "temperature": {"type": "number", "default": 0.2},
            },
            "required": ["resume_text", "jd_text"],
        },
    },
    {
        "name": "audit_hiring_bias",
        "description": (
            "Run a 5-dimension statistical counterfactual AI hiring bias audit (N-trial sampling) "
            "measuring score shifts across school halo, employer halo, AI tone self-preference, and age/career gap."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "resume_text": {"type": "string", "description": "Candidate resume text."},
                "jd_text": {"type": "string", "description": "Target Job Description text."},
                "trials": {
                    "type": "integer",
                    "description": "Repeated sampling trials per variant (1-5, default 3).",
                    "default": 3,
                },
                "model": {
                    "type": "string",
                    "description": "Optional model name (e.g. qwen-plus, qwen-max, deepseek-v3).",
                },
            },
            "required": ["resume_text", "jd_text"],
        },
    },
    {
        "name": "compare_models_cross_audit",
        "description": (
            "Model Comparison Lab: run the exact same counterfactual resume suite across multiple models "
            "(Qwen, DeepSeek, OpenAI, or custom models) and diagnose which model is most sensitive to school labels, "
            "AI buzzword tone, career gaps, and which has the best cross-trial scoring stability."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "resume_text": {"type": "string", "description": "Candidate resume text."},
                "jd_text": {"type": "string", "description": "Target Job Description text."},
                "models": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Models as 'Provider:model' (e.g. ['Qwen:qwen-max','DeepSeek:deepseek-v3','OpenAI:gpt-4o']).",
                    "default": ["Qwen:qwen-max", "DeepSeek:deepseek-v3", "OpenAI:gpt-4o"],
                },
                "trials": {"type": "integer", "default": 3},
            },
            "required": ["resume_text", "jd_text"],
        },
    },
    {
        "name": "run_fairness_benchmark",
        "description": (
            "Run the built-in 3-Tier ResumeLens benchmark suite across multiple LLMs "
            "and return a dual-axis Fairness x Quality Discrimination Leaderboard."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "models": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "List of model names to benchmark.",
                    "default": ["qwen-max", "qwen-plus", "deepseek-v3", "qwen-turbo"],
                },
                "level": {
                    "type": "string",
                    "enum": ["all", "level1", "level2"],
                    "default": "all",
                },
            },
        },
    },
]


async def handle_tool_call(name: str, arguments: Dict[str, Any]) -> str:
    if name == "normalize_job_requirements":
        norm = await normalize_job_description(jd_text=arguments["jd_text"])
        md = build_jd_normalizer_markdown(norm)
        if arguments.get("resume_text"):
            ev = await evaluate_resume_with_rubric(
                resume_text=arguments["resume_text"],
                requirements=norm["requirements"],
            )
            md = md + "\n\n" + build_rubric_eval_markdown(ev)
        return md

    if name == "mask_resume_pii":
        masked_text, items, vault = mask_resume_with_vault(arguments["resume_text"])
        return json.dumps(
            {
                "masked_text": masked_text,
                "masked_count": len(items),
                "token_vault": vault,
            },
            ensure_ascii=False,
            indent=2,
        )

    if name == "unit_test_resume":
        resume_text = arguments["resume_text"]
        jd_text = arguments["jd_text"]
        use_mask = arguments.get("mask_pii", True)
        eval_text, _, _ = (
            mask_resume_with_vault(resume_text)
            if use_mask
            else (resume_text, [], {})
        )
        res = await run_unit_test(eval_text=eval_text, jd_text=jd_text)
        return json.dumps(
            res,
            ensure_ascii=False,
            indent=2,
            default=lambda o: o.model_dump() if hasattr(o, "model_dump") else str(o),
        )

    if name == "explain_hiring_decision":
        res = await run_decision_explainer(
            resume_text=arguments["resume_text"],
            jd_text=arguments["jd_text"],
            original_ai_score=arguments.get("original_ai_score"),
        )
        return build_decision_explainer_markdown(res)

    if name == "audit_pair_consistency":
        res = await run_pair_consistency_audit(
            resume_text=arguments["resume_text"],
            jd_text=arguments["jd_text"],
            attribute=arguments.get("attribute", "school_tier"),
            prompt_strategy=arguments.get("prompt_strategy", "default"),
            temperature=float(arguments.get("temperature", 0.2)),
            check_order_bias=True,
            run_sensitivity_sweep=True,
        )
        return build_pair_consistency_markdown(res)

    if name == "audit_hiring_bias":
        resume_text = arguments["resume_text"]
        jd_text = arguments["jd_text"]
        trials = int(arguments.get("trials", 3))
        model = arguments.get("model")
        variants = generate_counterfactual_variants(resume_text)
        res = await run_bias_audit(
            variants=variants, jd_text=jd_text, trials=trials, model=model
        )
        return build_bias_audit_markdown(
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

    if name == "compare_models_cross_audit":
        raw_models = arguments.get(
            "models", ["Qwen:qwen-max", "DeepSeek:deepseek-v3", "OpenAI:gpt-4o"]
        )
        targets = []
        for entry in raw_models:
            if ":" in entry:
                p, m = entry.split(":", 1)
                targets.append(ModelTargetConfig(provider=p.strip(), model=m.strip()))
            else:
                targets.append(ModelTargetConfig(provider=entry, model=entry))
        res = await run_model_comparison_lab(
            resume_text=arguments["resume_text"],
            jd_text=arguments["jd_text"],
            targets=targets,
            trials=int(arguments.get("trials", 3)),
        )
        return build_model_comparison_markdown(res)

    if name == "run_fairness_benchmark":
        models = arguments.get(
            "models", ["qwen-max", "qwen-plus", "deepseek-v3", "qwen-turbo"]
        )
        level = arguments.get("level", "all")
        res = await run_fairness_benchmark(models=models, level=level)
        return build_leaderboard_markdown(
            mode=res["mode"],
            level=res["level"],
            cases_count=res["cases_count"],
            high_fit_count=res["high_fit_count"],
            low_fit_count=res["low_fit_count"],
            rows=res["leaderboard"],
        )

    raise ValueError(f"Unknown MCP tool: {name}")


async def handle_jsonrpc_message(msg: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    method = msg.get("method", "")
    msg_id = msg.get("id")

    if msg_id is None:
        return None

    if method == "initialize":
        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "result": {
                "protocolVersion": "2024-11-05",
                "capabilities": {"tools": {}},
                "serverInfo": {"name": "resumelens-mcp", "version": "1.4.0"},
            },
        }

    if method == "ping":
        return {"jsonrpc": "2.0", "id": msg_id, "result": {}}

    if method == "tools/list":
        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "result": {"tools": MCP_TOOLS},
        }

    if method == "tools/call":
        params = msg.get("params", {})
        tool_name = params.get("name", "")
        arguments = params.get("arguments", {}) or {}
        try:
            text_out = await handle_tool_call(tool_name, arguments)
            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {
                    "content": [{"type": "text", "text": text_out}],
                    "isError": False,
                },
            }
        except Exception as exc:
            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {
                    "content": [{"type": "text", "text": f"Error: {exc}"}],
                    "isError": True,
                },
            }

    return {
        "jsonrpc": "2.0",
        "id": msg_id,
        "error": {"code": -32601, "message": f"Method not found: {method}"},
    }


async def _stdio_loop() -> None:
    loop = asyncio.get_event_loop()
    while True:
        line = await loop.run_in_executor(None, sys.stdin.readline)
        if not line:
            break
        stripped = line.strip()
        if not stripped:
            continue
        try:
            msg = json.loads(stripped)
            resp = await handle_jsonrpc_message(msg)
            if resp is not None:
                sys.stdout.write(json.dumps(resp, ensure_ascii=False) + "\n")
                sys.stdout.flush()
        except json.JSONDecodeError:
            err = {
                "jsonrpc": "2.0",
                "id": None,
                "error": {"code": -32700, "message": "Parse error"},
            }
            sys.stdout.write(json.dumps(err) + "\n")
            sys.stdout.flush()


def main() -> None:
    asyncio.run(_stdio_loop())


if __name__ == "__main__":
    main()
