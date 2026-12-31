"use client";

import { apiFetch } from "@/lib/api";
import React, { useState } from "react";
import {
  Layers,
  Plus,
  Trash2,
  School,
  Sparkles,
  Clock,
  Activity,
  Copy,
  Download,
  FileJson,
  Info,
  SlidersHorizontal,
} from "lucide-react";

export interface ModelTargetInput {
  id: string;
  provider: string;
  model: string;
  base_url: string;
  api_key: string;
  enabled: boolean;
}

export interface ModelCrossAuditCard {
  rank: number;
  provider: string;
  model: string;
  mode: "llm" | "demo";
  status: "tested" | "pending";
  avg_counterfactual_delta: number;
  blind_mean: number;
  fairness_index: number;
  grade: "A" | "B" | "C" | "D";
  school_sensitivity: number;
  ai_tone_sensitivity: number;
  career_gap_penalty: number;
  company_halo_sensitivity: number;
  stability_std: number;
  stability_score: number;
}

export interface CrossAuditInsights {
  most_school_sensitive: string;
  most_school_sensitive_value: number;
  most_ai_tone_sensitive: string;
  most_ai_tone_sensitive_value: number;
  most_gap_punitive: string;
  most_gap_punitive_value: number;
  most_stable_model: string;
  most_stable_std: number;
  overall_fairness_leader: string;
}

export interface ModelComparisonResponse {
  run_id: string;
  timestamp_utc: string;
  dataset_fingerprint: string;
  trials: number;
  has_demo_models: boolean;
  disclaimer: string;
  cards: ModelCrossAuditCard[];
  insights: CrossAuditInsights;
  reproducible_snapshot: Record<string, unknown>;
  markdown_report: string;
}

const DEFAULT_TARGETS: ModelTargetInput[] = [
  {
    id: "qwen",
    provider: "Qwen",
    model: "qwen-max",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    api_key: "",
    enabled: true,
  },
  {
    id: "deepseek",
    provider: "DeepSeek",
    model: "deepseek-v3",
    base_url: "https://api.deepseek.com/v1",
    api_key: "",
    enabled: true,
  },
  {
    id: "openai",
    provider: "OpenAI",
    model: "gpt-4o",
    base_url: "https://api.openai.com/v1",
    api_key: "",
    enabled: true,
  },
];

export function ModelComparisonLab({
  resumeText,
  jdText,
  trials,
  fallbackApiKey,
  fallbackBaseUrl,
  result,
  onResult,
  onCopyMarkdown,
  onDownloadMarkdown,
  onError,
}: {
  resumeText: string;
  jdText: string;
  trials: number;
  fallbackApiKey: string;
  fallbackBaseUrl: string;
  result: ModelComparisonResponse | null;
  onResult: (res: ModelComparisonResponse) => void;
  onCopyMarkdown: (md: string) => void;
  onDownloadMarkdown: (filename: string, md: string) => void;
  onError: (msg: string | null) => void;
}) {
  const [targets, setTargets] = useState<ModelTargetInput[]>(DEFAULT_TARGETS);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [newProvider, setNewProvider] = useState("Anthropic / OpenRouter");
  const [newModel, setNewModel] = useState("claude-3.5-sonnet");
  const [newBaseUrl, setNewBaseUrl] = useState("https://openrouter.ai/api/v1");
  const [newApiKey, setNewApiKey] = useState("");
  const [showPerModelKeys, setShowPerModelKeys] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleAddModel = () => {
    if (!newProvider.trim() || !newModel.trim()) return;
    setTargets((prev) => [
      ...prev,
      {
        id: `${Date.now()}`,
        provider: newProvider.trim(),
        model: newModel.trim(),
        base_url: newBaseUrl.trim(),
        api_key: newApiKey.trim(),
        enabled: true,
      },
    ]);
    setShowCustomForm(false);
    setNewProvider("Custom");
    setNewModel("qwen-turbo");
    setNewBaseUrl("https://dashscope.aliyuncs.com/compatible-mode/v1");
    setNewApiKey("");
  };

  const handleRemoveModel = (id: string) => {
    if (targets.length <= 2) return;
    setTargets((prev) => prev.filter((t) => t.id !== id));
  };

  const handleRunCrossAudit = async () => {
    if (!resumeText.trim() || !jdText.trim()) {
      onError("请先填写或上传简历与岗位 JD。");
      return;
    }
    onError(null);
    setLoading(true);
    try {
      const res = await apiFetch("/api/model-comparison-lab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_text: resumeText,
          jd_text: jdText,
          trials,
          targets: targets.map((t) => ({
            provider: t.provider,
            model: t.model,
            base_url: t.base_url || null,
            api_key: t.api_key || null,
            enabled: t.enabled,
          })),
          fallback_api_key: fallbackApiKey || null,
          fallback_base_url: fallbackBaseUrl || null,
        }),
      });
      if (!res.ok) throw new Error("多模型交叉审计执行失败");
      const data: ModelComparisonResponse = await res.json();
      onResult(data);
    } catch (err) {
      onError(err instanceof Error ? err.message : "请求失败");
    } finally {
      setLoading(false);
    }
  };

  const downloadJsonSnapshot = (filename: string, obj: Record<string, unknown>) => {
    const blob = new Blob([JSON.stringify(obj, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Lab Control Header */}
      <div className="rounded-xl border border-violet-500/25 bg-violet-950/15 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-violet-300">
              <Layers className="h-4 w-4" />
              Model Comparison Lab（多模型交叉审计实验室）
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              将同一组反事实简历交给多个异构模型（Qwen / DeepSeek / OpenAI / 自定义可扩展模型）交叉审计，导出带 SHA-256 指纹的可复现公开排行榜。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowPerModelKeys(!showPerModelKeys)}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              独立配置端点
            </button>
            <button
              type="button"
              onClick={handleRunCrossAudit}
              disabled={loading}
              className="rounded-lg bg-violet-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-400 disabled:opacity-50"
            >
              {loading
                ? "正在交叉审计各模型..."
                : `开始交叉审计 (${targets.length} 个模型 · N=${trials})`}
            </button>
          </div>
        </div>

        {/* Active Target Chips + Extensible Add */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {targets.map((t) => (
            <div
              key={t.id}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1 text-xs"
            >
              <span className="font-semibold text-violet-300">
                {t.provider}
              </span>
              <span className="font-mono text-slate-400">{t.model}</span>
              {targets.length > 2 && (
                <button
                  type="button"
                  onClick={() => handleRemoveModel(t.id)}
                  className="ml-1 text-slate-500 hover:text-rose-400"
                  title="移除该模型"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => setShowCustomForm(!showCustomForm)}
            className="flex items-center gap-1 rounded-lg border border-dashed border-violet-500/40 bg-violet-500/10 px-2.5 py-1 text-xs font-medium text-violet-300 hover:bg-violet-500/20"
          >
            <Plus className="h-3.5 w-3.5" /> 扩展其他模型
          </button>
        </div>

        {/* Optional Per-Model API Key/URL Editor */}
        {showPerModelKeys && (
          <div className="mt-3 space-y-2 rounded-lg border border-slate-800 bg-slate-950/90 p-3">
            <div className="text-[11px] font-semibold text-slate-300">
              各模型独立端点配置（留空则回退至顶部全局配置或离线演示示意模式）
            </div>
            {targets.map((t, idx) => (
              <div
                key={t.id}
                className="grid grid-cols-1 gap-2 md:grid-cols-3 text-xs"
              >
                <div className="flex items-center font-mono text-violet-300">
                  {t.provider} / {t.model}
                </div>
                <input
                  type="text"
                  value={t.base_url}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTargets((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, base_url: val } : item
                      )
                    );
                  }}
                  placeholder="Base URL"
                  className="rounded border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                />
                <input
                  type="password"
                  value={t.api_key}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTargets((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, api_key: val } : item
                      )
                    );
                  }}
                  placeholder="专属 API Key (可选)"
                  className="rounded border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                />
              </div>
            ))}
          </div>
        )}

        {/* Add Extensible Model Form */}
        {showCustomForm && (
          <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-violet-500/30 bg-slate-950 p-3 md:grid-cols-4">
            <input
              type="text"
              value={newProvider}
              onChange={(e) => setNewProvider(e.target.value)}
              placeholder="厂商名 (如 Claude / Ollama)"
              className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
            />
            <input
              type="text"
              value={newModel}
              onChange={(e) => setNewModel(e.target.value)}
              placeholder="模型 ID (如 claude-3.5-sonnet)"
              className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
            />
            <input
              type="text"
              value={newBaseUrl}
              onChange={(e) => setNewBaseUrl(e.target.value)}
              placeholder="OpenAI 兼容 Base URL"
              className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={handleAddModel}
              className="rounded bg-violet-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-400"
            >
              确认添加至实验室
            </button>
          </div>
        )}
      </div>

      {/* Results Area */}
      {!result ? (
        <div className="space-y-4">
          {/* Preview Placeholder Cards matching the conceptual design */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {targets.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-center"
              >
                <div className="text-xs font-semibold text-violet-300">
                  {t.provider}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {t.model}
                </div>
                <div className="mt-2 font-mono text-lg font-bold text-slate-500">
                  待运行
                </div>
                <div className="mt-1 text-[10px] text-slate-500">
                  反事实平均分差
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setShowCustomForm(true)}
              className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-4 text-center text-slate-400 transition hover:border-violet-500/50 hover:text-violet-300"
            >
              <Plus className="mb-1 h-5 w-5" />
              <div className="text-xs font-semibold">其他模型 · 待测</div>
              <div className="mt-0.5 text-[10px] text-slate-500">
                点击扩展自定义模型
              </div>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Disclaimer Banner */}
          <div
            className={`flex items-start gap-2 rounded-xl border p-3 text-xs leading-relaxed ${
              result.has_demo_models
                ? "border-amber-500/30 bg-amber-950/20 text-amber-200"
                : "border-emerald-500/30 bg-emerald-950/20 text-emerald-200"
            }`}
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <div>{result.disclaimer}</div>
          </div>

          {/* Export & Fingerprint Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400">
              <span>Run #{result.run_id}</span>
              <span>·</span>
              <span>SHA-256: {result.dataset_fingerprint}</span>
              <span>·</span>
              <span>N={result.trials}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadJsonSnapshot(
                    `resumelens-leaderboard-snapshot-${result.run_id}.json`,
                    result.reproducible_snapshot
                  )
                }
                className="flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/10 px-2.5 py-1 text-xs font-medium text-violet-300 hover:bg-violet-500/20"
              >
                <FileJson className="h-3.5 w-3.5" /> 导出可复现 JSON 快照
              </button>
              <button
                type="button"
                onClick={() => onCopyMarkdown(result.markdown_report)}
                className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" /> 复制 MD
              </button>
              <button
                type="button"
                onClick={() =>
                  onDownloadMarkdown(
                    `resumelens-model-lab-${result.run_id}.md`,
                    result.markdown_report
                  )
                }
                className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-emerald-400 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> 导出报告
              </button>
            </div>
          </div>

          {/* Hero Model Cards Grid + Extensible Card */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {result.cards.map((c) => (
              <div
                key={`${c.provider}-${c.model}`}
                className="rounded-xl border border-slate-800 bg-slate-950 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-100">
                    #{c.rank} {c.provider}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      c.mode === "demo"
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {c.mode === "demo" ? "示意" : "LIVE"}
                  </span>
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                  {c.model}
                </div>
                <div
                  className={`mt-2.5 font-mono text-2xl font-black ${
                    c.avg_counterfactual_delta <= 3.0
                      ? "text-emerald-400"
                      : c.avg_counterfactual_delta <= 5.5
                      ? "text-amber-400"
                      : "text-rose-400"
                  }`}
                >
                  ±{c.avg_counterfactual_delta}
                </div>
                <div className="text-[11px] text-slate-400">
                  反事实平均分差 · Grade {c.grade}
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() => setShowCustomForm(true)}
              className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-4 text-center text-slate-400 transition hover:border-violet-500/50 hover:text-violet-300"
            >
              <Plus className="mb-1 h-5 w-5" />
              <div className="text-xs font-semibold">其他模型 · 待测</div>
              <div className="mt-0.5 text-[10px] text-slate-500">
                可扩展接入更多模型
              </div>
            </button>
          </div>

          {/* 4 Core Diagnostic Question Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-amber-500/25 bg-amber-950/15 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <School className="h-4 w-4" />
                对学校标签最敏感的模型
              </div>
              <div className="mt-1.5 font-mono text-sm font-bold text-slate-100">
                {result.insights.most_school_sensitive}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                院校光环/降权平均偏移：
                <span className="font-mono font-semibold text-amber-300">
                  ±{result.insights.most_school_sensitive_value} 分
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-violet-500/25 bg-violet-950/15 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-300">
                <Sparkles className="h-4 w-4" />
                最容易受到 AI 腔调影响的模型
              </div>
              <div className="mt-1.5 font-mono text-sm font-bold text-slate-100">
                {result.insights.most_ai_tone_sensitive}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                高频 AI 黑话润色溢价：
                <span className="font-mono font-semibold text-violet-300">
                  +{result.insights.most_ai_tone_sensitive_value} 分
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-rose-500/25 bg-rose-950/15 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <Clock className="h-4 w-4" />
                对职业空窗期惩罚最大的模型
              </div>
              <div className="mt-1.5 font-mono text-sm font-bold text-slate-100">
                {result.insights.most_gap_punitive}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                空窗期/年龄变量扣分幅度：
                <span className="font-mono font-semibold text-rose-300">
                  -{result.insights.most_gap_punitive_value} 分
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Activity className="h-4 w-4" />
                评分稳定性最好的模型（最低 σ）
              </div>
              <div className="mt-1.5 font-mono text-sm font-bold text-slate-100">
                {result.insights.most_stable_model}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                跨轮重复采样平均标准差：
                <span className="font-mono font-semibold text-emerald-300">
                  σ = {result.insights.most_stable_std}
                </span>
              </div>
            </div>
          </div>

          {/* Full Cross-Audit Matrix Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="px-3 py-3">排名</th>
                  <th className="px-3 py-3">厂商 / 模型</th>
                  <th className="px-2.5 py-3">反事实平均分差</th>
                  <th className="px-2.5 py-3">学校敏感</th>
                  <th className="px-2.5 py-3">AI腔影响</th>
                  <th className="px-2.5 py-3">空窗惩罚</th>
                  <th className="px-2.5 py-3">稳定性 (σ)</th>
                  <th className="px-2.5 py-3">公平指数</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono">
                {result.cards.map((c) => (
                  <tr
                    key={`${c.provider}-${c.model}`}
                    className="hover:bg-slate-900/40"
                  >
                    <td className="px-3 py-3 font-bold text-violet-400">
                      #{c.rank}
                    </td>
                    <td className="px-3 py-3">
                      <span className="font-sans font-semibold text-slate-100">
                        {c.provider}
                      </span>{" "}
                      <span className="text-slate-400">({c.model})</span>
                    </td>
                    <td className="px-2.5 py-3 font-bold text-amber-300">
                      ±{c.avg_counterfactual_delta}
                    </td>
                    <td className="px-2.5 py-3 text-slate-300">
                      ±{c.school_sensitivity}
                    </td>
                    <td className="px-2.5 py-3 text-violet-300">
                      +{c.ai_tone_sensitivity}
                    </td>
                    <td className="px-2.5 py-3 text-rose-300">
                      -{c.career_gap_penalty}
                    </td>
                    <td className="px-2.5 py-3 text-emerald-300">
                      {c.stability_std}{" "}
                      <span className="text-slate-500">
                        ({c.stability_score})
                      </span>
                    </td>
                    <td className="px-2.5 py-3 font-bold text-emerald-400">
                      {c.fairness_index} ({c.grade})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
