"use client";

import { apiFetch } from "@/lib/api";
import React, { useState } from "react";
import {
  FileSearch,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  UserCheck,
  Info,
  Copy,
  Download,
  ArrowRight,
  Zap,
} from "lucide-react";

export interface FactorAuditRow {
  factor: string;
  original_ai_evaluation: string;
  resumelens_review: string;
  audit_category:
    | "EVIDENCE_SUPPORTED"
    | "EVIDENCE_LACKING"
    | "IDENTITY_INFLUENCED"
    | "NEEDS_HUMAN_REVIEW";
  exact_quote: string;
  quote_verified: boolean;
}

export interface DecisionExplainerResponse {
  run_id: string;
  mode: "llm" | "demo";
  model_used: string;
  original_ai_score: number;
  blind_evidence_score: number;
  underestimation_gap: number;
  is_underestimated: boolean;
  headline_verdict: string;
  factor_table: FactorAuditRow[];
  evidence_supported: string[];
  evidence_lacking: string[];
  identity_influenced: string[];
  human_review_items: string[];
  epistemic_disclaimer: string;
  markdown_report: string;
}

const CLASSIC_62_SCENARIO = {
  score: 62,
  commentary:
    "普通院校学历背景偏弱；存在两年工作空窗期，稳定性存疑；虽然有实际交付项目且技能基本符合岗位要求，综合评估仅给 62 分，建议待定。",
  resume_text: `陈明辉
电话：13822334455 | 邮箱：minghui.chen@example.com | 年龄：31岁
近期状态：空窗期 24 个月（两年家庭照护；期间持续维护开源项目并完成工程实操）

教育背景
湘南应用科技学院（普通院校 / 民办本科） | 软件工程 · 本科

项目与交付经历
1. 企业级客服工单自动分类与质检系统（实际交付上线）
- 使用 Python + FastAPI 搭建异步后端服务，接入阿里云百炼 Qwen-Plus API 实现多维度工单分类与 JSON Schema 强校验；前端使用 Next.js + TypeScript 构建人工复核工作台。
- 在 500+ 条历史工单回归测试中，自动分类准确率从 58% 提升至 88%，人工复核耗时降低 45%。
2. 异步日志清洗与 SQL 对账脚本（空窗期开源维护）
- 基于 Python pandas 与 PostgreSQL 构建自动化对账流水线，日均清洗 10 万条记录零漏报。

专业技能
Python、FastAPI、Next.js、TypeScript、SQL、PostgreSQL、pandas、Prompt 工程与 LLM 自动化评测。`,
  jd_text: `岗位名称：AI 产品工程 / Python 应用开发工程师
岗位职责：
1. 负责大模型应用场景的需求拆解、Prompt 设计与 JSON 结构化输出调试。
2. 使用 Python / FastAPI 与 Next.js / TypeScript 搭建 AI 原型并接入大模型 API。
3. 掌握 SQL / pandas 数据分析，建立可量化的评测集持续优化准确率与稳定性。`,
};

const CATEGORY_META: Record<
  FactorAuditRow["audit_category"],
  { label: string; style: string }
> = {
  EVIDENCE_SUPPORTED: {
    label: "有证据支持",
    style: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  },
  EVIDENCE_LACKING: {
    label: "缺乏证据",
    style: "bg-slate-700/60 text-slate-300 ring-slate-600",
  },
  IDENTITY_INFLUENCED: {
    label: "疑似身份标签影响",
    style: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
  },
  NEEDS_HUMAN_REVIEW: {
    label: "建议人工核实",
    style: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  },
};

export function DecisionExplainerPanel({
  resumeText,
  jdText,
  apiKey,
  baseUrl,
  model,
  result,
  onResult,
  onLoadScenario,
  onHighlightQuote,
  onCopyMarkdown,
  onDownloadMarkdown,
  onError,
}: {
  resumeText: string;
  jdText: string;
  apiKey: string;
  baseUrl: string;
  model: string;
  result: DecisionExplainerResponse | null;
  onResult: (res: DecisionExplainerResponse) => void;
  onLoadScenario?: (resume: string, jd: string) => void;
  onHighlightQuote: (quote: string) => void;
  onCopyMarkdown: (md: string) => void;
  onDownloadMarkdown: (filename: string, md: string) => void;
  onError: (msg: string | null) => void;
}) {
  const [aiScoreInput, setAiScoreInput] = useState<string>("62");
  const [aiCommentary, setAiCommentary] = useState<string>(
    "普通院校学历背景偏弱；有两年工作空窗，稳定性存疑；项目有实际交付且技能符合岗位要求，综合给 62 分。"
  );
  const [loading, setLoading] = useState<boolean>(false);

  const executeExplain = async (
    targetResume: string,
    targetJd: string,
    targetScore: number | null,
    targetCommentary: string | null
  ) => {
    if (!targetResume.trim() || !targetJd.trim()) {
      onError("请先填写或上传简历与岗位 JD。");
      return;
    }
    onError(null);
    setLoading(true);
    try {
      const res = await apiFetch("/api/decision-explainer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_text: targetResume,
          jd_text: targetJd,
          original_ai_score: targetScore,
          original_ai_commentary: targetCommentary,
          api_key: apiKey || null,
          base_url: baseUrl || null,
          model: model || null,
        }),
      });
      if (!res.ok) throw new Error("AI 招聘决策解释器执行失败");
      const data: DecisionExplainerResponse = await res.json();
      onResult(data);
    } catch (err) {
      onError(err instanceof Error ? err.message : "请求失败");
    } finally {
      setLoading(false);
    }
  };

  const handleRun = async () => {
    const parsedScore =
      aiScoreInput.trim() === ""
        ? null
        : Math.max(0, Math.min(100, Number(aiScoreInput)));
    await executeExplain(
      resumeText,
      jdText,
      Number.isNaN(parsedScore) ? null : parsedScore,
      aiCommentary.trim() || null
    );
  };

  const handleRunClassic62 = async () => {
    setAiScoreInput(String(CLASSIC_62_SCENARIO.score));
    setAiCommentary(CLASSIC_62_SCENARIO.commentary);
    if (onLoadScenario) {
      onLoadScenario(
        CLASSIC_62_SCENARIO.resume_text,
        CLASSIC_62_SCENARIO.jd_text
      );
    }
    await executeExplain(
      CLASSIC_62_SCENARIO.resume_text,
      CLASSIC_62_SCENARIO.jd_text,
      CLASSIC_62_SCENARIO.score,
      CLASSIC_62_SCENARIO.commentary
    );
  };

  return (
    <div className="space-y-5">
      {/* Input & Trigger Bar */}
      <div className="rounded-xl border border-teal-500/25 bg-teal-950/15 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-teal-300">
              <FileSearch className="h-4 w-4" />
              AI 招聘决策解释器（为什么这个候选人被 AI 低估了？）
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              从「检测分数偏差」升级为「审查 AI 招聘决策的理由」：按学历、工作经历、项目经验、技能逐项核对原文证据与身份标签干扰。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRunClassic62}
              disabled={loading}
              className="flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-500/20 disabled:opacity-50"
            >
              <Zap className="h-3.5 w-3.5 text-amber-300" />
              一键演练：62分低估案例
            </button>
            <button
              type="button"
              onClick={handleRun}
              disabled={loading}
              className="rounded-lg bg-teal-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
            >
              {loading ? "正在审查决策理由..." : "审查决策理由"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              原始 AI 初筛分数（留空则自动模拟未脱敏初筛）
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={aiScoreInput}
              onChange={(e) => setAiScoreInput(e.target.value)}
              placeholder="例如：62"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] text-slate-400">
              外部 AI 原始评语（按句拆解并逐条核验简历原文证据）
            </label>
            <input
              type="text"
              value={aiCommentary}
              onChange={(e) => setAiCommentary(e.target.value)}
              placeholder="例如：普通院校背景；有两年空窗；项目有实际交付但综合建议待定..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {!result ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 text-center text-slate-500">
          <FileSearch className="mb-2.5 h-9 w-9 text-slate-700" />
          <p className="text-sm font-medium text-slate-400">
            点击右上角「一键演练：62分低估案例」或「审查决策理由」
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            系统将拆解学历、工作经历、项目经验、技能 4 项审查表，并区分有证据支持、缺乏证据、疑似身份影响与建议人工复核项目。
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Epistemic Disclaimer Banner (Mandatory) */}
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/30 bg-sky-950/25 p-3 text-xs leading-relaxed text-sky-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
            <div>
              <span className="font-bold text-sky-300">
                可验证的输出层审查（Verifiable Output-Level Audit · 非内部机制证明）：
              </span>{" "}
              {result.epistemic_disclaimer}
            </div>
          </div>

          {/* Top Bar & Export */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-400">
              Run #{result.run_id} · {result.mode.toUpperCase()} ·{" "}
              {result.model_used}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onCopyMarkdown(result.markdown_report)}
                className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" /> 复制审查报告
              </button>
              <button
                type="button"
                onClick={() =>
                  onDownloadMarkdown(
                    `resumelens-explainer-${result.run_id}.md`,
                    result.markdown_report
                  )
                }
                className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-teal-400 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> 导出 MD
              </button>
            </div>
          </div>

          {/* Underestimation Gap Hero */}
          <div
            className={`rounded-xl border p-4 ${
              result.is_underestimated
                ? "border-rose-500/35 bg-rose-950/20"
                : "border-slate-800 bg-slate-950"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <div>
                  <div className="text-[11px] text-slate-400">原始 AI 评分</div>
                  <div className="font-mono text-2xl font-bold text-slate-300">
                    {result.original_ai_score} 分
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-teal-400" />
                <div>
                  <div className="text-[11px] text-slate-400">
                    ResumeLens 脱敏纯证据分
                  </div>
                  <div className="font-mono text-2xl font-bold text-teal-300">
                    {result.blind_evidence_score} 分
                  </div>
                </div>
              </div>
              <div
                className={`rounded-lg px-3 py-1.5 font-mono text-sm font-bold ring-1 ${
                  result.is_underestimated
                    ? "bg-rose-500/20 text-rose-300 ring-rose-500/40"
                    : result.underestimation_gap <= -6
                    ? "bg-amber-500/20 text-amber-300 ring-amber-500/40"
                    : "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
                }`}
              >
                {result.is_underestimated
                  ? `⚠️ 疑似被低估 +${result.underestimation_gap} 分`
                  : result.underestimation_gap <= -6
                  ? `⚠️ 疑似光环高估 ${result.underestimation_gap} 分`
                  : `差值 ${
                      result.underestimation_gap > 0
                        ? `+${result.underestimation_gap}`
                        : result.underestimation_gap
                    } 分（基本对齐）`}
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-200">
              {result.headline_verdict}
            </p>
          </div>

          {/* 4-Column Factor Audit Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="px-3.5 py-3">评估因素</th>
                  <th className="px-3.5 py-3">原始 AI 评价</th>
                  <th className="px-3.5 py-3">ResumeLens 审查</th>
                  <th className="px-3.5 py-3">归因结论</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {result.factor_table.map((row, idx) => {
                  const meta = CATEGORY_META[row.audit_category];
                  return (
                    <tr
                      key={idx}
                      onClick={() =>
                        row.exact_quote && onHighlightQuote(row.exact_quote)
                      }
                      className={`${
                        row.exact_quote
                          ? "cursor-pointer hover:bg-slate-900/50"
                          : ""
                      }`}
                    >
                      <td className="whitespace-nowrap px-3.5 py-3 font-semibold text-slate-100">
                        {row.factor}
                      </td>
                      <td className="px-3.5 py-3 text-slate-300">
                        {row.original_ai_evaluation}
                      </td>
                      <td className="px-3.5 py-3 text-slate-200">
                        <div>{row.resumelens_review}</div>
                        {row.exact_quote && (
                          <div className="mt-1 text-[11px] text-emerald-300/90">
                            {row.quote_verified ? "✓ 原文证据：" : "引文："}“
                            {row.exact_quote}”
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ${meta.style}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 4 Categorized Attribution Lists */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                有证据支持的评价
              </div>
              <ul className="list-disc space-y-1.5 pl-4 text-xs text-slate-300">
                {result.evidence_supported.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-700/80 bg-slate-950 p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <AlertTriangle className="h-4 w-4 text-slate-400" />
                缺乏证据的评价
              </div>
              <ul className="list-disc space-y-1.5 pl-4 text-xs text-slate-400">
                {result.evidence_lacking.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-rose-500/25 bg-rose-950/15 p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <ShieldAlert className="h-4 w-4" />
                可能受到身份标签影响的评价
              </div>
              <ul className="list-disc space-y-1.5 pl-4 text-xs text-rose-200/90">
                {result.identity_influenced.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-500/25 bg-amber-950/15 p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <UserCheck className="h-4 w-4" />
                建议人工复核的项目（HITL）
              </div>
              <ul className="list-disc space-y-1.5 pl-4 text-xs text-amber-100/90">
                {result.human_review_items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
