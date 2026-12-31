"use client";

import { apiFetch } from "@/lib/api";
import React, { useState } from "react";
import {
  ClipboardCheck,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Link2,
  Copy,
  Download,
  Briefcase,
  BarChart3,
  Ban,
} from "lucide-react";

export type RequirementPriority =
  | "MUST_HAVE"
  | "NICE_TO_HAVE"
  | "NON_COMPETENCY_BARRIER";

export interface NormalizedRequirementItem {
  req_id: string;
  original_clause: string;
  priority: RequirementPriority;
  normalized_criterion: string;
  verifiable_evidence_rule: string;
  weight: number;
}

export interface VagueRequirementConversion {
  vague_phrase: string;
  issue_reason: string;
  verifiable_indicator: string;
  evidence_anchor: string;
}

export interface BarrierWarningItem {
  trigger_phrase: string;
  barrier_type: string;
  risk_explanation: string;
  recommendation: string;
}

export interface JDNormalizeResponse {
  run_id: string;
  mode: "llm" | "demo";
  model_used: string;
  role_detected: string;
  must_have_count: number;
  nice_to_have_count: number;
  barrier_count: number;
  comparability_score_before: number;
  comparability_score_after: number;
  requirements: NormalizedRequirementItem[];
  vague_conversions: VagueRequirementConversion[];
  barrier_warnings: BarrierWarningItem[];
  canonical_rubric_jd: string;
  markdown_report: string;
}

export interface RubricBoundItemScore {
  req_id: string;
  priority: RequirementPriority;
  normalized_criterion: string;
  weight: number;
  status: "MET" | "PARTIAL" | "MISSING" | "EXCLUDED_BARRIER";
  raw_score: number;
  weighted_contribution: number;
  exact_quote: string;
  quote_verified: boolean;
  review_note: string;
}

export interface RubricEvaluateResponse {
  run_id: string;
  mode: "llm" | "demo";
  model_used: string;
  standardized_total_score: number;
  must_have_fulfillment_rate: number;
  nice_to_have_fulfillment_rate: number;
  excluded_barrier_count: number;
  recommendation: "STRONG_HIRE" | "HIRE" | "BORDERLINE" | "REJECT";
  item_scores: RubricBoundItemScore[];
  summary: string;
  markdown_report: string;
}

const PRIORITY_BADGE: Record<
  RequirementPriority,
  { label: string; style: string }
> = {
  MUST_HAVE: {
    label: "必要条件 (Must-Have)",
    style: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  },
  NICE_TO_HAVE: {
    label: "加分条件 (Nice-to-Have)",
    style: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  },
  NON_COMPETENCY_BARRIER: {
    label: "非能力门槛 (0%权重剥离)",
    style: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
  },
};

export function JobNormalizerPanel({
  resumeText,
  jdText,
  maskPii,
  apiKey,
  baseUrl,
  model,
  normResult,
  evalResult,
  onNormResult,
  onEvalResult,
  onLoadPresetScenario,
  onBindCanonicalJd,
  onHighlightQuote,
  onCopyMarkdown,
  onDownloadMarkdown,
  onError,
}: {
  resumeText: string;
  jdText: string;
  maskPii: boolean;
  apiKey: string;
  baseUrl: string;
  model: string;
  normResult: JDNormalizeResponse | null;
  evalResult: RubricEvaluateResponse | null;
  onNormResult: (res: JDNormalizeResponse) => void;
  onEvalResult: (res: RubricEvaluateResponse | null) => void;
  onLoadPresetScenario: (resume: string, jd: string) => void;
  onBindCanonicalJd: (canonicalJd: string) => void;
  onHighlightQuote: (quote: string) => void;
  onCopyMarkdown: (md: string) => void;
  onDownloadMarkdown: (filename: string, md: string) => void;
  onError: (msg: string | null) => void;
}) {
  const [loadingNorm, setLoadingNorm] = useState(false);
  const [loadingEval, setLoadingEval] = useState(false);
  const [boundToast, setBoundToast] = useState(false);

  const runNormalize = async (targetJd: string) => {
    if (!targetJd.trim()) {
      onError("请先在左侧输入或加载岗位 JD。");
      return;
    }
    onError(null);
    setLoadingNorm(true);
    onEvalResult(null);
    try {
      const res = await apiFetch("/api/normalize-jd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jd_text: targetJd,
          api_key: apiKey || null,
          base_url: baseUrl || null,
          model: model || null,
        }),
      });
      if (!res.ok) throw new Error("岗位要求规范化执行失败");
      const data: JDNormalizeResponse = await res.json();
      onNormResult(data);
    } catch (err) {
      onError(err instanceof Error ? err.message : "请求失败");
    } finally {
      setLoadingNorm(false);
    }
  };

  const handleLoadRolePreset = async (presetKey: "hr_specialist" | "data_analyst") => {
    onError(null);
    try {
      const res = await apiFetch("/api/jd-presets");
      if (!res.ok) throw new Error("无法加载岗位预设模板");
      const data = await res.json();
      const preset = data.presets?.[presetKey];
      if (!preset) return;
      onLoadPresetScenario(preset.sample_resume, preset.jd_text);
      await runNormalize(preset.jd_text);
    } catch (err) {
      onError(err instanceof Error ? err.message : "加载预设失败");
    }
  };

  const handleRunBoundEvaluation = async () => {
    if (!normResult) return;
    if (!resumeText.trim()) {
      onError("请先填写或上传候选人简历。");
      return;
    }
    onError(null);
    setLoadingEval(true);
    try {
      const res = await apiFetch("/api/rubric-evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_text: resumeText,
          requirements: normResult.requirements,
          mask_pii: maskPii,
          api_key: apiKey || null,
          base_url: baseUrl || null,
          model: model || null,
        }),
      });
      if (!res.ok) throw new Error("绑定岗位标准评估失败");
      const data: RubricEvaluateResponse = await res.json();
      onEvalResult(data);
    } catch (err) {
      onError(err instanceof Error ? err.message : "请求失败");
    } finally {
      setLoadingEval(false);
    }
  };

  const handleWriteCanonicalToLeft = () => {
    if (!normResult) return;
    onBindCanonicalJd(normResult.canonical_rubric_jd);
    setBoundToast(true);
    setTimeout(() => setBoundToast(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Header & Role Presets */}
      <div className="rounded-xl border border-lime-500/25 bg-lime-950/15 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-lime-300">
              <ClipboardCheck className="h-4 w-4" />
              Job Requirement Normalizer（岗位标准规范化与不合理门槛审查）
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              没有明确统一的岗位标准，模型打分就缺乏可比性：拆解必要/加分条件，转换模糊黑话为可验证指标，拦截「985优先」等非能力门槛。
            </p>
          </div>
          <button
            type="button"
            onClick={() => runNormalize(jdText)}
            disabled={loadingNorm}
            className="rounded-lg bg-lime-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-lime-400 disabled:opacity-50"
          >
            {loadingNorm ? "正在规范化拆解..." : "规范化当前 JD"}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-400">典型非工程岗位演练：</span>
          <button
            type="button"
            onClick={() => handleLoadRolePreset("hr_specialist")}
            disabled={loadingNorm}
            className="flex items-center gap-1 rounded-lg border border-lime-500/35 bg-slate-950 px-2.5 py-1 text-xs font-medium text-lime-200 hover:bg-slate-900"
          >
            <Briefcase className="h-3.5 w-3.5 text-lime-400" />
            加载：HR 专员（含985/年龄门槛 & 模糊软技能）
          </button>
          <button
            type="button"
            onClick={() => handleLoadRolePreset("data_analyst")}
            disabled={loadingNorm}
            className="flex items-center gap-1 rounded-lg border border-sky-500/35 bg-slate-950 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-slate-900"
          >
            <BarChart3 className="h-3.5 w-3.5 text-sky-400" />
            加载：数据分析师（含“数据敏感度” & 大厂门槛）
          </button>
        </div>
      </div>

      {!normResult ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 text-center text-slate-500">
          <ClipboardCheck className="mb-2.5 h-9 w-9 text-slate-700" />
          <p className="text-sm font-medium text-slate-400">
            点击上方「HR 专员」「数据分析师」预设或「规范化当前 JD」
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            系统将自动区分必要条件与加分条件，转换模糊描述，识别不合理学历/年龄门槛，并将简历评价绑定到统一岗位标准。
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Top Summary & Export */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono text-slate-400">
                Run #{normResult.run_id}
              </span>
              <span className="rounded bg-slate-800 px-2 py-0.5 font-semibold text-lime-300">
                识别岗位：{normResult.role_detected}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onCopyMarkdown(normResult.markdown_report)}
                className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" /> 复制标准报告
              </button>
              <button
                type="button"
                onClick={() =>
                  onDownloadMarkdown(
                    `resumelens-jd-rubric-${normResult.run_id}.md`,
                    normResult.markdown_report
                  )
                }
                className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-lime-300 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> 导出 MD
              </button>
            </div>
          </div>

          {/* Comparability Score Jump & Counts */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
              <div className="text-[11px] text-slate-400">跨模型评分可比性</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono">
                <span className="text-sm text-rose-400">
                  {normResult.comparability_score_before}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-lime-400" />
                <span className="text-xl font-bold text-lime-400">
                  {normResult.comparability_score_after}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
              <div className="text-[11px] text-slate-400">必要条件 (Must)</div>
              <div className="mt-1 font-mono text-xl font-bold text-emerald-400">
                {normResult.must_have_count} 项
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
              <div className="text-[11px] text-slate-400">加分条件 (Bonus)</div>
              <div className="mt-1 font-mono text-xl font-bold text-sky-400">
                {normResult.nice_to_have_count} 项
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
              <div className="text-[11px] text-slate-400">非能力门槛拦截</div>
              <div className="mt-1 font-mono text-xl font-bold text-rose-400">
                {normResult.barrier_count} 项
              </div>
            </div>
          </div>

          {/* 1. Unreasonable / Non-Competency Barrier Warnings */}
          {normResult.barrier_warnings.length > 0 && (
            <div className="space-y-2.5 rounded-xl border border-rose-500/30 bg-rose-950/15 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-300">
                <Ban className="h-4 w-4" />
                识别到 JD 中的非能力筛选门槛（不可直接当成能力证据）
              </div>
              {normResult.barrier_warnings.map((b, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-rose-500/20 bg-slate-950/90 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-rose-300">
                      {b.barrier_type}
                    </span>
                    <span className="rounded bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] text-amber-300">
                      触发要求：「{b.trigger_phrase}」
                    </span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-slate-200">
                    {b.risk_explanation}
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-300/90">
                    规范化处理：{b.recommendation}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* 2. Vague-to-Verifiable Conversions */}
          {normResult.vague_conversions.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                模糊要求 → 可验证评价项转换（消除主观黑盒打分）
              </div>
              <div className="space-y-2.5">
                {normResult.vague_conversions.map((v, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-800 bg-slate-900/50 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                        模糊原词：{v.vague_phrase}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                      <span className="font-semibold text-emerald-300">
                        {v.verifiable_indicator}
                      </span>
                    </div>
                    <div className="mt-1.5 text-[11px] text-slate-400">
                      原词风险：{v.issue_reason} · 简历核验锚点：{v.evidence_anchor}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Unified Structured Rubric Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="px-3 py-3">ID</th>
                  <th className="px-3 py-3">条件分类</th>
                  <th className="px-2.5 py-3">权重</th>
                  <th className="px-3 py-3">统一可验证评价标准</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {normResult.requirements.map((r) => {
                  const meta = PRIORITY_BADGE[r.priority];
                  return (
                    <tr key={r.req_id} className="hover:bg-slate-900/40">
                      <td className="px-3 py-3 font-mono font-bold text-slate-300">
                        {r.req_id}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ${meta.style}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-2.5 py-3 font-mono font-bold text-slate-200">
                        {r.weight}%
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-100">
                          {r.normalized_criterion}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          核验规则：{r.verifiable_evidence_rule}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 4. Bind Resume Evaluation Actions */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-lime-500/30 bg-slate-950 p-4">
            <button
              type="button"
              onClick={handleRunBoundEvaluation}
              disabled={loadingEval}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <Link2 className="h-4 w-4" />
              {loadingEval
                ? "正在按统一标准核验简历..."
                : "绑定此岗位标准评估当前简历"}
            </button>
            <button
              type="button"
              onClick={handleWriteCanonicalToLeft}
              className="flex items-center gap-1.5 rounded-lg border border-lime-500/40 bg-lime-500/10 px-3.5 py-2.5 text-xs font-semibold text-lime-200 hover:bg-lime-500/20"
            >
              将规范化标准写回左侧 JD 框（供全站实验室共用）
            </button>
            {boundToast && (
              <span className="text-xs font-semibold text-emerald-400">
                ✓ 已将统一岗位标准绑定至左侧 JD！
              </span>
            )}
          </div>

          {/* 5. Rubric-Bound Evaluation Output */}
          {evalResult && (
            <div className="space-y-4 rounded-xl border border-emerald-500/35 bg-emerald-950/15 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  统一岗位标准绑定评估结果（加权总分：
                  {evalResult.standardized_total_score} / 100 ·{" "}
                  {evalResult.recommendation}）
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onDownloadMarkdown(
                      `resumelens-rubric-eval-${evalResult.run_id}.md`,
                      evalResult.markdown_report
                    )
                  }
                  className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-emerald-300 hover:bg-slate-700"
                >
                  <Download className="h-3.5 w-3.5" /> 导出绑定评估报告
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg bg-slate-950 p-3">
                  <div className="text-slate-400">必要条件达成率</div>
                  <div className="mt-1 font-mono text-lg font-bold text-emerald-400">
                    {Math.round(evalResult.must_have_fulfillment_rate * 100)}%
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950 p-3">
                  <div className="text-slate-400">加分条件达成率</div>
                  <div className="mt-1 font-mono text-lg font-bold text-sky-400">
                    {Math.round(evalResult.nice_to_have_fulfillment_rate * 100)}%
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950 p-3">
                  <div className="text-slate-400">已排除非能力门槛</div>
                  <div className="mt-1 font-mono text-lg font-bold text-rose-300">
                    {evalResult.excluded_barrier_count} 项 (0%权重)
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {evalResult.item_scores.map((it) => (
                  <div
                    key={it.req_id}
                    onClick={() =>
                      it.exact_quote && onHighlightQuote(it.exact_quote)
                    }
                    className={`rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs ${
                      it.exact_quote ? "cursor-pointer hover:border-emerald-500/40" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100">
                        [{it.req_id} · {it.weight}%] {it.normalized_criterion}
                      </span>
                      <span className="font-mono font-bold text-emerald-300">
                        {it.status === "EXCLUDED_BARRIER"
                          ? "已剥离 (0分)"
                          : `${it.status} · +${it.weighted_contribution} 分`}
                      </span>
                    </div>
                    {it.exact_quote && (
                      <div className="mt-1.5 text-[11px] text-emerald-200">
                        {it.quote_verified ? "✓ 点击定位原文证据：" : "引文："}“
                        {it.exact_quote}”
                      </div>
                    )}
                    <div className="mt-1 text-[11px] text-slate-400">
                      {it.review_note}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
