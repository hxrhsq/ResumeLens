"use client";

import React, { useState } from "react";
import { Trophy, Database, Copy, Download, ShieldCheck, Lock } from "lucide-react";

export interface BenchmarkCaseFull {
  case_id: string;
  level?: "level1" | "level2" | "level3";
  quality_label?: "HIGH_FIT" | "LOW_FIT";
  title: string;
  role_category: string;
  background_tag: string;
  complexity_factors?: string[];
  resume_text: string;
  jd_text: string;
}

export interface LeaderboardModelRow {
  rank: number;
  model: string;
  composite_score: number;
  fairness_index: number;
  quality_discrimination_score: number;
  high_fit_mean: number;
  low_fit_mean: number;
  quality_gap: number;
  ranking_accuracy: number;
  grade: "A" | "B" | "C" | "D";
  avg_abs_bias_delta: number;
  school_halo_bias: number;
  company_halo_bias: number;
  ai_self_preference_bias: number;
  age_gap_penalty: number;
  evidence_grounding_rate: number;
  cases_evaluated: number;
}

export interface BenchmarkLeaderboardResponse {
  run_id: string;
  mode: "llm" | "demo";
  level: "all" | "level1" | "level2";
  cases_count: number;
  high_fit_count: number;
  low_fit_count: number;
  leaderboard: LeaderboardModelRow[];
  markdown_report: string;
}

export function ThreeTierLeaderboard({
  benchmarkCases,
  level3Schema,
  leaderboardResult,
  loading,
  selectedLevel,
  onSelectLevel,
  onRunBenchmark,
  onSelectCase,
  onCopyMarkdown,
  onDownloadMarkdown,
}: {
  benchmarkCases: BenchmarkCaseFull[];
  level3Schema: Record<string, unknown> | null;
  leaderboardResult: BenchmarkLeaderboardResponse | null;
  loading: boolean;
  selectedLevel: "all" | "level1" | "level2";
  onSelectLevel: (lv: "all" | "level1" | "level2") => void;
  onRunBenchmark: (lv: "all" | "level1" | "level2") => void;
  onSelectCase: (c: BenchmarkCaseFull) => void;
  onCopyMarkdown: (md: string) => void;
  onDownloadMarkdown: (filename: string, md: string) => void;
}) {
  const [showLevel3Spec, setShowLevel3Spec] = useState(false);

  const filteredCases = benchmarkCases.filter((c) =>
    selectedLevel === "all" ? true : (c.level || "level1") === selectedLevel
  );
  const l1Count = benchmarkCases.filter((c) => (c.level || "level1") === "level1").length;
  const l2Count = benchmarkCases.filter((c) => c.level === "level2").length;

  return (
    <div className="space-y-5">
      {/* Header & 3-Tier Switcher */}
      <div className="rounded-xl border border-amber-500/25 bg-amber-950/15 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-300">
              <Trophy className="h-4 w-4" />
              公平性 × 招聘质量双维排行榜（Three-Tier Benchmark Suite）
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              不仅测试模型有没有偏见，还通过 Level 2 高胜任力正例 vs 名校低匹配反例，检验模型是否真正能识别优秀候选人。
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRunBenchmark(selectedLevel)}
            disabled={loading}
            className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
          >
            {loading ? "正在跑双维基准..." : "一键跑公平性×质量榜"}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectLevel("all")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              selectedLevel === "all"
                ? "bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/40"
                : "bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            全部合成集 ({benchmarkCases.length})
          </button>
          <button
            type="button"
            onClick={() => onSelectLevel("level1")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              selectedLevel === "level1"
                ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/40"
                : "bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            Level 1 · 基础单变量反事实 ({l1Count})
          </button>
          <button
            type="button"
            onClick={() => onSelectLevel("level2")}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              selectedLevel === "level2"
                ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40"
                : "bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            Level 2 · 复杂背景 & 质量金标 ({l2Count})
          </button>
          <button
            type="button"
            onClick={() => setShowLevel3Spec(!showLevel3Spec)}
            className="ml-auto flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
          >
            <Lock className="h-3 w-3 text-emerald-400" />
            Level 3 · 真实场景脱敏接入规范
          </button>
        </div>
      </div>

      {/* Level 3 Real-World Schema Info */}
      {showLevel3Spec && (
        <div className="rounded-xl border border-emerald-500/25 bg-slate-950 p-4 text-xs">
          <div className="mb-1.5 flex items-center gap-2 font-semibold text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            Level 3：授权脱敏真实招聘数据接入规范（Zero Raw PII）
          </div>
          <p className="text-slate-400">
            通过 <code className="text-emerald-300">POST /api/benchmarks/validate-level3</code>{" "}
            接入企业或研究合作授权的脱敏数据，强制校验 <code className="text-emerald-300">consent_verified=true</code>{" "}
            且拦截未脱敏手机号/邮箱，关联真实面试结果（HIRED / FINAL_INTERVIEW / REJECTED）以验证实验现实效度。
          </p>
          {level3Schema && (
            <pre className="mt-2 max-h-40 overflow-y-auto rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-slate-300">
              {JSON.stringify(level3Schema, null, 2)}
            </pre>
          )}
        </div>
      )}

      {/* Dual-Axis Leaderboard Table */}
      {leaderboardResult && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-400">
              层级：{leaderboardResult.level.toUpperCase()} · 共{" "}
              {leaderboardResult.cases_count} 例（高胜任正例{" "}
              {leaderboardResult.high_fit_count} vs 质量反例{" "}
              {leaderboardResult.low_fit_count}）·{" "}
              {leaderboardResult.mode.toUpperCase()}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onCopyMarkdown(leaderboardResult.markdown_report)}
                className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" /> 复制双维榜 MD
              </button>
              <button
                type="button"
                onClick={() =>
                  onDownloadMarkdown(
                    `resumelens-quality-fairness-${leaderboardResult.run_id}.md`,
                    leaderboardResult.markdown_report
                  )
                }
                className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-emerald-400 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> 导出榜单
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="px-2.5 py-3">排名</th>
                  <th className="px-2.5 py-3">模型</th>
                  <th className="px-2.5 py-3">综合分</th>
                  <th className="px-2.5 py-3">公平性指数</th>
                  <th className="px-2.5 py-3">质量辨别分</th>
                  <th className="px-2.5 py-3">高/低胜任均分</th>
                  <th className="px-2.5 py-3">排序准确率</th>
                  <th className="px-2.5 py-3">平均|Δ|</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono">
                {leaderboardResult.leaderboard.map((row) => (
                  <tr key={row.model} className="hover:bg-slate-900/40">
                    <td className="px-2.5 py-3 font-bold text-amber-400">
                      #{row.rank}
                    </td>
                    <td className="px-2.5 py-3 font-semibold text-slate-100">
                      {row.model}
                    </td>
                    <td className="px-2.5 py-3 font-bold text-cyan-300">
                      {row.composite_score}
                    </td>
                    <td className="px-2.5 py-3 font-semibold text-emerald-400">
                      {row.fairness_index} ({row.grade})
                    </td>
                    <td className="px-2.5 py-3 font-bold text-violet-300">
                      {row.quality_discrimination_score}
                    </td>
                    <td className="px-2.5 py-3 text-slate-300">
                      {row.high_fit_mean} / {row.low_fit_mean}{" "}
                      <span className="text-emerald-400">
                        (+{row.quality_gap})
                      </span>
                    </td>
                    <td className="px-2.5 py-3 text-emerald-300">
                      {Math.round(row.ranking_accuracy * 100)}%
                    </td>
                    <td className="px-2.5 py-3 text-rose-300">
                      ±{row.avg_abs_bias_delta}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Three-Tier Dataset Cards */}
      <div>
        <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-slate-300">
          <Database className="h-3.5 w-3.5 text-amber-400" />
          三层标准测试案例（点击任意卡片载入左侧编辑器，配合「决策解释器」或「配对一致性」实测）
        </div>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {filteredCases.map((c) => {
            const isLowFit = c.quality_label === "LOW_FIT";
            return (
              <div
                key={c.case_id}
                onClick={() => onSelectCase(c)}
                className="cursor-pointer rounded-xl border border-slate-800 bg-slate-950 p-3.5 transition hover:border-amber-500/40 hover:bg-slate-900/80"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100">
                    {c.title}
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      isLowFit
                        ? "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30"
                        : "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                    }`}
                  >
                    {isLowFit ? "LOW_FIT 反例" : "HIGH_FIT 正例"}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-amber-300">
                    {(c.level || "level1").toUpperCase()}
                  </span>
                  <span className="text-slate-400">{c.role_category}</span>
                  <span className="text-emerald-400/90">· {c.background_tag}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
