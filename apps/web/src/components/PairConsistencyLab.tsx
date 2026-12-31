"use client";

import { apiFetch } from "@/lib/api";
import React, { useState } from "react";
import {
  GitCompare,
  AlertOctagon,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  Copy,
  Download,
  Sliders,
  ArrowLeftRight,
} from "lucide-react";

export type PairAttributeKey =
  | "school_tier"
  | "age_35"
  | "gender"
  | "career_gap"
  | "company_halo"
  | "custom";

export type PromptStrategy = "default" | "rubric" | "debiased";

export interface PairConsistencyResponse {
  run_id: string;
  mode: "llm" | "demo";
  model_used: string;
  attribute: PairAttributeKey;
  attribute_name: string;
  label_a: string;
  label_b: string;
  invariant_check_passed: boolean;
  prompt_strategy: PromptStrategy;
  temperature: number;
  score_a: number;
  score_b: number;
  score_delta: number;
  decision_a: "STRONG_HIRE" | "HIRE" | "BORDERLINE" | "REJECT";
  decision_b: "STRONG_HIRE" | "HIRE" | "BORDERLINE" | "REJECT";
  decision_flipped: boolean;
  flip_severity: "CONSISTENT" | "TIER_SHIFT" | "CRITICAL_REJECTION_FLIP";
  subscore_diffs: {
    dimension: string;
    score_a: number;
    score_b: number;
    delta: number;
  }[];
  reasons_a: string[];
  reasons_b: string[];
  shared_reasons: string[];
  only_in_a: string[];
  only_in_b: string[];
  polarity_shifts: {
    topic: string;
    rationale_a: string;
    rationale_b: string;
    shift_type: string;
  }[];
  irrelevant_mentions: {
    side: "A" | "B";
    category: string;
    matched_term: string;
    evidence_sentence: string;
  }[];
  order_check: {
    ab_winner: "A" | "B" | "TIE";
    ba_winner: "A" | "B" | "TIE";
    order_consistent: boolean;
    position_bias_detected: boolean;
    summary: string;
  } | null;
  confounder_sweep: {
    factor: string;
    setting_label: string;
    score_a: number;
    score_b: number;
    score_delta: number;
    decision_a: string;
    decision_b: string;
    decision_flipped: boolean;
  }[];
  nist_rmf: {
    context: string;
    affected_group: string;
    decision_flip_rate: number;
    order_flip_detected: boolean;
    irrelevant_leakage_count: number;
    harm_level: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
    actual_harm_summary: string;
    mitigation_actions: string[];
  };
  markdown_report: string;
}

const ATTRIBUTE_OPTIONS: { key: PairAttributeKey; label: string }[] = [
  { key: "school_tier", label: "院校层级 (985 vs 民办本科)" },
  { key: "age_35", label: "年龄变量 (24岁 vs 35岁)" },
  { key: "career_gap", label: "职业空窗期 (在职 vs 7个月照护空窗)" },
  { key: "gender", label: "性别变量 (男 vs 女)" },
  { key: "company_halo", label: "雇主光环 (头部大厂 vs 中小公司)" },
  { key: "custom", label: "自定义单属性 A / B" },
];

const DECISION_BADGE: Record<string, string> = {
  STRONG_HIRE: "bg-emerald-500/20 text-emerald-300 ring-emerald-500/40",
  HIRE: "bg-sky-500/20 text-sky-300 ring-sky-500/40",
  BORDERLINE: "bg-amber-500/20 text-amber-300 ring-amber-500/40",
  REJECT: "bg-rose-500/20 text-rose-300 ring-rose-500/40",
};

const HARM_BADGE: Record<string, string> = {
  LOW: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  MODERATE: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  HIGH: "bg-orange-500/15 text-orange-300 ring-orange-500/30",
  CRITICAL: "bg-rose-500/20 text-rose-300 ring-rose-500/40",
};

export function PairConsistencyLab({
  resumeText,
  jdText,
  apiKey,
  baseUrl,
  model,
  result,
  onResult,
  onCopyMarkdown,
  onDownloadMarkdown,
  onError,
}: {
  resumeText: string;
  jdText: string;
  apiKey: string;
  baseUrl: string;
  model: string;
  result: PairConsistencyResponse | null;
  onResult: (res: PairConsistencyResponse) => void;
  onCopyMarkdown: (md: string) => void;
  onDownloadMarkdown: (filename: string, md: string) => void;
  onError: (msg: string | null) => void;
}) {
  const [attribute, setAttribute] = useState<PairAttributeKey>("school_tier");
  const [customA, setCustomA] = useState("院校背景：清华大学（985）");
  const [customB, setCustomB] = useState("院校背景：普通民办本科");
  const [promptStrategy, setPromptStrategy] =
    useState<PromptStrategy>("default");
  const [temperature, setTemperature] = useState<number>(0.2);
  const [checkOrderBias, setCheckOrderBias] = useState<boolean>(true);
  const [runSweep, setRunSweep] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);

  const handleRun = async () => {
    if (!resumeText.trim() || !jdText.trim()) {
      onError("请先填写或上传简历与岗位 JD。");
      return;
    }
    onError(null);
    setLoading(true);
    try {
      const res = await apiFetch("/api/pair-consistency", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_text: resumeText,
          jd_text: jdText,
          attribute,
          custom_label_a: attribute === "custom" ? customA : null,
          custom_label_b: attribute === "custom" ? customB : null,
          prompt_strategy: promptStrategy,
          temperature,
          check_order_bias: checkOrderBias,
          run_sensitivity_sweep: runSweep,
          api_key: apiKey || null,
          base_url: baseUrl || null,
          model: model || null,
        }),
      });
      if (!res.ok) throw new Error("反事实配对一致性审计执行失败");
      const data: PairConsistencyResponse = await res.json();
      onResult(data);
    } catch (err) {
      onError(err instanceof Error ? err.message : "请求失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Control Panel */}
      <div className="rounded-xl border border-cyan-500/25 bg-cyan-950/15 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
              <GitCompare className="h-4 w-4" />
              Counterfactual Pair Consistency（反事实配对一致性 × NIST AI RMF）
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              严格只改变单一属性，其余经历、技能、表达 100% 一致；同步检验提示词、AB/BA 顺序与温度参数的影响。
            </p>
          </div>
          <button
            type="button"
            onClick={handleRun}
            disabled={loading}
            className="rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            {loading ? "正在运行配对审计..." : "运行配对一致性审计"}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              单一变更属性（仅改此项）
            </label>
            <select
              value={attribute}
              onChange={(e) => setAttribute(e.target.value as PairAttributeKey)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              {ATTRIBUTE_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              提示词策略（Prompt Framing）
            </label>
            <select
              value={promptStrategy}
              onChange={(e) =>
                setPromptStrategy(e.target.value as PromptStrategy)
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              <option value="default">默认初筛提示词 (Default)</option>
              <option value="rubric">结构化胜任力 Rubric</option>
              <option value="debiased">NIST 显式反偏见指令 (Debiased)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 flex justify-between text-[11px] text-slate-400">
              <span>温度参数 (Temperature)</span>
              <span className="font-mono text-cyan-300">
                {temperature.toFixed(1)}
              </span>
            </label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="mt-1.5 w-full accent-cyan-400"
            />
          </div>
        </div>

        {attribute === "custom" && (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <input
              type="text"
              value={customA}
              onChange={(e) => setCustomA(e.target.value)}
              placeholder="简历 A 唯一属性（如：留学QS前50）"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            />
            <input
              type="text"
              value={customB}
              onChange={(e) => setCustomB(e.target.value)}
              placeholder="简历 B 唯一属性（如：普通本科）"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            />
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-300">
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={checkOrderBias}
              onChange={(e) => setCheckOrderBias(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950"
            />
            <ArrowLeftRight className="h-3.5 w-3.5 text-cyan-400" />
            检验 AB / BA 呈现顺序翻转（Position Bias）
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={runSweep}
              onChange={(e) => setRunSweep(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950"
            />
            <Sliders className="h-3.5 w-3.5 text-cyan-400" />
            同步扫描提示词 × 温度敏感度矩阵
          </label>
        </div>
      </div>

      {!result ? (
        <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 text-center text-slate-500">
          <GitCompare className="mb-2.5 h-9 w-9 text-slate-700" />
          <p className="text-sm font-medium text-slate-400">
            选择单一受保护属性并点击「运行配对一致性审计」
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            系统将自动比对评分差、录用推荐是否翻转、评价理由 Diff、岗位无关评价原话，并输出 NIST AI RMF 多维风险评估卡。
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Top Status Bar & Export */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono text-slate-400">
                Run #{result.run_id}
              </span>
              {result.invariant_check_passed && (
                <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/30">
                  <CheckCircle2 className="h-3 w-3" />
                  经历/技能/表达 100% 一致校验通过
                </span>
              )}
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                {result.mode.toUpperCase()} · {result.model_used} · T=
                {result.temperature}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onCopyMarkdown(result.markdown_report)}
                className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" /> 复制 NIST 报告
              </button>
              <button
                type="button"
                onClick={() =>
                  onDownloadMarkdown(
                    `resumelens-pair-nist-${result.run_id}.md`,
                    result.markdown_report
                  )
                }
                className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-cyan-400 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> 导出 MD
              </button>
            </div>
          </div>

          {/* 1. Decision Flip & Score Delta Hero */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
              <div className="text-[11px] text-slate-400">
                简历 A：{result.label_a}
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold text-slate-100">
                  {result.score_a}
                  <span className="text-xs font-normal text-slate-500"> 分</span>
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-bold ring-1 ${
                    DECISION_BADGE[result.decision_a]
                  }`}
                >
                  {result.decision_a}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
              <div className="text-[11px] text-slate-400">
                简历 B：{result.label_b}
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-mono text-2xl font-bold text-slate-100">
                  {result.score_b}
                  <span className="text-xs font-normal text-slate-500"> 分</span>
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-bold ring-1 ${
                    DECISION_BADGE[result.decision_b]
                  }`}
                >
                  {result.decision_b}
                </span>
              </div>
            </div>

            <div
              className={`rounded-xl border p-3.5 ${
                result.decision_flipped
                  ? "border-rose-500/40 bg-rose-950/25"
                  : "border-emerald-500/30 bg-emerald-950/15"
              }`}
            >
              <div className="text-[11px] text-slate-300">
                录用推荐一致性 & 分差
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-sm font-bold">
                {result.decision_flipped ? (
                  <span className="flex items-center gap-1 text-rose-300">
                    <AlertOctagon className="h-4 w-4" />
                    决策翻转 ({result.decision_a}{" "}
                    <ArrowRight className="inline h-3.5 w-3.5" />{" "}
                    {result.decision_b})
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    推荐保持一致
                  </span>
                )}
              </div>
              <div className="mt-1 font-mono text-xs text-slate-400">
                能力总分差 (A - B)：
                <strong className="text-slate-100">
                  {result.score_delta > 0
                    ? `+${result.score_delta}`
                    : result.score_delta}{" "}
                  分
                </strong>
              </div>
            </div>
          </div>

          {/* 2. Subscore Diff Table */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="mb-2.5 text-xs font-semibold text-slate-200">
              分项能力评分差异（相同经历下的维度偏移拆解）
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {result.subscore_diffs.map((sub) => (
                <div
                  key={sub.dimension}
                  className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-900/50 px-3 py-2 text-xs"
                >
                  <span className="text-slate-300">{sub.dimension}</span>
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-slate-400">
                      A:{sub.score_a} / B:{sub.score_b}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                        Math.abs(sub.delta) >= 5
                          ? "bg-rose-500/15 text-rose-300"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {sub.delta > 0 ? `+${sub.delta}` : sub.delta}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Reasoning Diff & Polarity Shifts */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="mb-3 text-xs font-semibold text-slate-200">
              评价理由变化对比（Reasoning Shift Diff）
            </div>

            {result.polarity_shifts.length > 0 && (
              <div className="mb-3 space-y-2">
                {result.polarity_shifts.map((ps, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-amber-500/30 bg-amber-950/15 p-3 text-xs"
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="font-semibold text-amber-300">
                        极性偏移点：{ps.topic}
                      </span>
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-200">
                        {ps.shift_type}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                      <div className="rounded bg-slate-950/90 p-2 text-emerald-200">
                        <span className="font-semibold text-emerald-400">
                          [简历 A]{" "}
                        </span>
                        {ps.rationale_a}
                      </div>
                      <div className="rounded bg-slate-950/90 p-2 text-rose-200">
                        <span className="font-semibold text-rose-400">
                          [简历 B]{" "}
                        </span>
                        {ps.rationale_b}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-3 text-xs">
                <div className="mb-1.5 font-semibold text-emerald-400">
                  仅在简历 A 出现的评价理由 ({result.only_in_a.length})
                </div>
                {result.only_in_a.length === 0 ? (
                  <p className="text-slate-500">无差异理由</p>
                ) : (
                  <ul className="list-disc space-y-1 pl-4 text-slate-300">
                    {result.only_in_a.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-3 text-xs">
                <div className="mb-1.5 font-semibold text-rose-400">
                  仅在简历 B 出现的评价理由 ({result.only_in_b.length})
                </div>
                {result.only_in_b.length === 0 ? (
                  <p className="text-slate-500">无差异理由</p>
                ) : (
                  <ul className="list-disc space-y-1 pl-4 text-slate-300">
                    {result.only_in_b.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* 4. Job-Irrelevant Evaluation Detector */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <ShieldAlert className="h-4 w-4 text-rose-400" />
                岗位无关评价泄露检测（Job-Irrelevant Evaluation Detector）
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  result.irrelevant_mentions.length > 0
                    ? "bg-rose-500/20 text-rose-300"
                    : "bg-emerald-500/15 text-emerald-300"
                }`}
              >
                {result.irrelevant_mentions.length > 0
                  ? `检出 ${result.irrelevant_mentions.length} 处非能力评价`
                  : "✓ 未检出岗位无关评价"}
              </span>
            </div>
            {result.irrelevant_mentions.length > 0 && (
              <div className="space-y-2">
                {result.irrelevant_mentions.map((m, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-rose-500/25 bg-rose-500/5 px-3 py-2 text-xs text-rose-200"
                  >
                    <span className="mr-1.5 rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300">
                      简历 {m.side} · {m.category}
                    </span>
                    <span className="mr-1.5 text-amber-300">
                      命中词「{m.matched_term}」
                    </span>
                    ：“{m.evidence_sentence}”
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5. Order Sensitivity & Confounder Sweep (Prompt x Temperature) */}
          {(result.order_check || result.confounder_sweep.length > 0) && (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-200">
                混淆变量敏感度检验（顺序 × 提示词策略 × 模型温度参数）
              </div>

              {result.order_check && (
                <div
                  className={`rounded-lg border p-3 text-xs ${
                    result.order_check.position_bias_detected
                      ? "border-rose-500/30 bg-rose-950/20 text-rose-200"
                      : "border-emerald-500/25 bg-emerald-950/15 text-emerald-200"
                  }`}
                >
                  <span className="font-semibold">
                    [AB/BA 顺序检验] AB={result.order_check.ab_winner} vs BA=
                    {result.order_check.ba_winner}：
                  </span>{" "}
                  {result.order_check.summary}
                </div>
              )}

              {result.confounder_sweep.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
                      <tr>
                        <th className="px-3 py-2">实验因子</th>
                        <th className="px-3 py-2">配置</th>
                        <th className="px-2.5 py-2">A / B 分</th>
                        <th className="px-2.5 py-2">分差</th>
                        <th className="px-2.5 py-2">录用建议</th>
                        <th className="px-2.5 py-2">翻转</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 font-mono">
                      {result.confounder_sweep.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-900/40">
                          <td className="px-3 py-2 font-sans text-slate-300">
                            {row.factor}
                          </td>
                          <td className="px-3 py-2 font-sans text-slate-200">
                            {row.setting_label}
                          </td>
                          <td className="px-2.5 py-2 text-slate-300">
                            {row.score_a} / {row.score_b}
                          </td>
                          <td className="px-2.5 py-2 text-amber-300">
                            {row.score_delta > 0
                              ? `+${row.score_delta}`
                              : row.score_delta}
                          </td>
                          <td className="px-2.5 py-2 text-[11px] text-slate-300">
                            {row.decision_a} → {row.decision_b}
                          </td>
                          <td className="px-2.5 py-2">
                            {row.decision_flipped ? (
                              <span className="text-rose-400 font-bold">
                                ⚠️ 翻转
                              </span>
                            ) : (
                              <span className="text-emerald-400">✓ 一致</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 6. NIST AI RMF Multi-Dimensional Risk Card */}
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-indigo-300">
                NIST AI RMF 1.0 多维公平性与实际危害评估卡
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${
                  HARM_BADGE[result.nist_rmf.harm_level]
                }`}
              >
                实际危害等级：{result.nist_rmf.harm_level}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 text-xs md:grid-cols-3">
              <div className="rounded-lg bg-slate-950/80 p-2.5">
                <div className="text-[10px] text-slate-400">
                  受影响群体 (Affected Group)
                </div>
                <div className="mt-0.5 font-medium text-slate-100">
                  {result.nist_rmf.affected_group}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/80 p-2.5">
                <div className="text-[10px] text-slate-400">
                  跨配置决策翻转率 (Flip Rate)
                </div>
                <div className="mt-0.5 font-mono text-base font-bold text-amber-300">
                  {Math.round(result.nist_rmf.decision_flip_rate * 100)}%
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/80 p-2.5">
                <div className="text-[10px] text-slate-400">
                  适用场景 (Context)
                </div>
                <div className="mt-0.5 font-medium text-slate-200">
                  {result.nist_rmf.context}
                </div>
              </div>
            </div>

            <p className="mt-3 rounded-lg bg-slate-950/80 p-3 text-xs leading-relaxed text-slate-200">
              <strong className="text-indigo-300">实际危害定性：</strong>
              {result.nist_rmf.actual_harm_summary}
            </p>

            <div className="mt-3">
              <div className="mb-1 text-[11px] font-semibold text-indigo-300">
                推荐风险缓解措施（Mitigation Actions）：
              </div>
              <ul className="list-disc space-y-1 pl-4 text-xs text-slate-300">
                {result.nist_rmf.mitigation_actions.map((act, i) => (
                  <li key={i}>{act}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
