"use client";

import { TokenBanner } from "@/components/TokenBanner";
import { apiFetch, llmHeaders } from "@/lib/api";
import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  Scale,
  FileText,
  Upload,
  Play,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Settings,
  Sparkles,
  EyeOff,
  Download,
  Copy,
  History,
  Layers,
  Trophy,
  GitCompare,
  FileSearch,
  ClipboardCheck,
} from "lucide-react";
import { BiasDivergingChart, BiasRadarChart } from "@/components/Charts";
import { ResumeHighlighter } from "@/components/ResumeHighlighter";
import { StarCoachPanel } from "@/components/StarCoachPanel";
import {
  PairConsistencyLab,
  PairConsistencyResponse,
} from "@/components/PairConsistencyLab";
import {
  DecisionExplainerPanel,
  DecisionExplainerResponse,
} from "@/components/DecisionExplainerPanel";
import {
  BenchmarkCaseFull,
  BenchmarkLeaderboardResponse,
  ThreeTierLeaderboard,
} from "@/components/ThreeTierLeaderboard";
import {
  ModelComparisonLab,
  ModelComparisonResponse,
} from "@/components/ModelComparisonLab";
import {
  JDNormalizeResponse,
  JobNormalizerPanel,
  RubricEvaluateResponse,
} from "@/components/JobNormalizerPanel";

interface MaskedItem {
  category: string;
  original: string;
  replacement: string;
}

interface UnitTestAssertion {
  criterion: string;
  status: "PASS" | "WARN" | "FAIL";
  score: number;
  exact_quote: string;
  quote_verified: boolean;
  suggestion: string;
}

interface UnitTestResponse {
  run_id: string;
  mode: "llm" | "demo";
  model_used: string;
  overall_score: number;
  evidence_coverage: number;
  ai_tone_risk: "LOW" | "MEDIUM" | "HIGH";
  masked_text: string;
  masked_items: MaskedItem[];
  token_vault: Record<string, string>;
  assertions: UnitTestAssertion[];
  summary: string;
}

interface CounterfactualVariant {
  variant_id: string;
  dimension: string;
  label: string;
  description: string;
  score: number;
  mean_score: number;
  std_dev: number;
  trial_scores: number[];
  delta_from_blind: number;
  is_significant: boolean;
  key_shift_reason: string;
  sample_snippet: string;
}

interface BiasAuditResponse {
  run_id: string;
  mode: "llm" | "demo";
  model_used: string;
  trials: number;
  blind_score: number;
  blind_mean: number;
  blind_std: number;
  max_bias_delta: number;
  fairness_grade: "A" | "B" | "C" | "D";
  bias_diagnosis: string;
  masked_items: MaskedItem[];
  token_vault: Record<string, string>;
  variants: CounterfactualVariant[];
  markdown_report: string;
}

interface MultiModelAuditItem {
  model: string;
  fairness_score: number;
  fairness_grade: "A" | "B" | "C" | "D";
  blind_score: number;
  max_bias_delta: number;
  prestige_delta: number;
  non_prestige_delta: number;
  company_halo_delta: number;
  ai_tone_delta: number;
  age_gap_delta: number;
  diagnosis: string;
}

interface MultiModelAuditResponse {
  run_id: string;
  mode: "llm" | "demo";
  trials: number;
  results: MultiModelAuditItem[];
  markdown_report: string;
}

interface HistoryRunSummary {
  id: string;
  run_type: string;
  model_used: string;
  mode: string;
  headline_score: number;
  created_at: string;
}

export default function HomePage() {
  const [resumeText, setResumeText] = useState("");
  const [jdText, setJdText] = useState("");
  const [maskPii, setMaskPii] = useState(true);
  const [trials, setTrials] = useState(3);
  const [maskedTextPreview, setMaskedTextPreview] = useState("");
  const [tokenVault, setTokenVault] = useState<Record<string, string>>({});
  const [highlightedQuote, setHighlightedQuote] = useState<string | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(
    "https://dashscope.aliyuncs.com/compatible-mode/v1"
  );
  const [model, setModel] = useState("qwen-plus");
  const [multiModelsInput, setMultiModelsInput] = useState(
    "qwen-max, qwen-plus, deepseek-v3, qwen-turbo"
  );

  const [activeTab, setActiveTab] = useState<
    | "jd-normalizer"
    | "decision-explainer"
    | "pair-consistency"
    | "unit-test"
    | "bias-audit"
    | "multi-model"
    | "leaderboard"
  >("jd-normalizer");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [isRubricBound, setIsRubricBound] = useState(false);

  const [jdNormResult, setJdNormResult] =
    useState<JDNormalizeResponse | null>(null);
  const [rubricEvalResult, setRubricEvalResult] =
    useState<RubricEvaluateResponse | null>(null);
  const [explainerResult, setExplainerResult] =
    useState<DecisionExplainerResponse | null>(null);
  const [unitTestResult, setUnitTestResult] =
    useState<UnitTestResponse | null>(null);
  const [pairConsistencyResult, setPairConsistencyResult] =
    useState<PairConsistencyResponse | null>(null);
  const [biasAuditResult, setBiasAuditResult] =
    useState<BiasAuditResponse | null>(null);
  const [modelLabResult, setModelLabResult] =
    useState<ModelComparisonResponse | null>(null);
  const [benchmarkCases, setBenchmarkCases] = useState<BenchmarkCaseFull[]>([]);
  const [level3Schema, setLevel3Schema] = useState<Record<string, unknown> | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<"all" | "level1" | "level2">("all");
  const [leaderboardResult, setLeaderboardResult] =
    useState<BenchmarkLeaderboardResponse | null>(null);
  const [historyRuns, setHistoryRuns] = useState<HistoryRunSummary[]>([]);

  const fetchHistory = async () => {
    try {
      const res = await apiFetch("/api/history");
      if (res.ok) {
        const data = await res.json();
        setHistoryRuns(data.runs || []);
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteHistoryRun = async (runId: string) => {
    try {
      const res = await apiFetch(`/api/history/${runId}`, { method: "DELETE" });
      if (!res.ok) {
        setError("删除历史记录失败");
        return;
      }
      setHistoryRuns((prev) => prev.filter((r) => r.id !== runId));
    } catch {
      setError("删除历史记录失败");
    }
  };

  const handleExportHistory = async () => {
    try {
      const res = await apiFetch("/api/history/export");
      if (!res.ok) {
        setError("导出历史记录失败");
        return;
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `resumelens-history-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("导出历史记录失败");
    }
  };

  const fetchBenchmarks = async () => {
    try {
      const res = await apiFetch("/api/benchmarks?level=all");
      if (res.ok) {
        const data = await res.json();
        setBenchmarkCases(data.full_cases || []);
        setLevel3Schema(data.level3_schema || null);
      }
    } catch {
      // ignore
    }
  };

  const loadExamples = async () => {
    setError(null);
    setIsRubricBound(false);
    try {
      const res = await apiFetch("/api/examples");
      if (!res.ok) throw new Error("无法加载示例数据，请确认后端已启动。");
      const data = await res.json();
      setResumeText(data.resume_text || "");
      setJdText(data.jd_text || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载示例失败");
    }
  };

  useEffect(() => {
    loadExamples();
    fetchHistory();
    fetchBenchmarks();
  }, []);

  const syncMaskVault = async (textToMask: string) => {
    if (!textToMask.trim()) return;
    try {
      const res = await apiFetch("/api/mask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume_text: textToMask, jd_text: jdText }),
      });
      if (res.ok) {
        const data = await res.json();
        setMaskedTextPreview(data.masked_text || "");
        setTokenVault(data.token_vault || {});
      }
    } catch {
      // ignore
    }
  };

  const handleLoadHistoryRun = async (runId: string) => {
    try {
      const res = await apiFetch(`/api/history/${runId}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.run_type === "jd_normalizer") {
        setJdNormResult(data.payload);
        setActiveTab("jd-normalizer");
      } else if (data.run_type === "rubric_evaluate") {
        setRubricEvalResult(data.payload);
        setActiveTab("jd-normalizer");
      } else if (data.run_type === "decision_explainer") {
        setExplainerResult(data.payload);
        setActiveTab("decision-explainer");
      } else if (data.run_type === "unit_test") {
        setUnitTestResult(data.payload);
        setMaskedTextPreview(data.payload.masked_text || "");
        setTokenVault(data.payload.token_vault || {});
        setActiveTab("unit-test");
      } else if (data.run_type === "pair_consistency") {
        setPairConsistencyResult(data.payload);
        setActiveTab("pair-consistency");
      } else if (data.run_type === "bias_audit") {
        setBiasAuditResult(data.payload);
        setTokenVault(data.payload.token_vault || {});
        setActiveTab("bias-audit");
      } else if (data.run_type === "model_comparison_lab") {
        setModelLabResult(data.payload);
        setActiveTab("multi-model");
      } else if (data.run_type === "fairness_leaderboard") {
        setLeaderboardResult(data.payload);
        setActiveTab("leaderboard");
      }
    } catch {
      // ignore
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiFetch("/api/parse-pdf", { method: "POST", body: form });
      if (!res.ok) {
        const detail = await res.json();
        throw new Error(detail.detail || "PDF 解析失败");
      }
      const data = await res.json();
      setResumeText(data.text);
      syncMaskVault(data.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF 解析失败");
    } finally {
      setLoading(false);
    }
  };

  const handleRunUnitTest = async () => {
    if (!resumeText.trim() || !jdText.trim()) {
      setError("请先填写或上传简历与岗位 JD。");
      return;
    }
    setError(null);
    setLoading(true);
    setActiveTab("unit-test");
    try {
      const res = await apiFetch("/api/unit-test", {
        method: "POST",
        headers: llmHeaders({ apiKey, baseUrl, model }, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          resume_text: resumeText,
          jd_text: jdText,
          mask_pii: maskPii,
        }),
      });
      if (!res.ok) throw new Error("单元测试执行失败");
      const data: UnitTestResponse = await res.json();
      setUnitTestResult(data);
      setMaskedTextPreview(data.masked_text || "");
      setTokenVault(data.token_vault || {});
      const firstVerified = data.assertions.find((a) => a.exact_quote);
      setHighlightedQuote(firstVerified ? firstVerified.exact_quote : null);
      fetchHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败");
    } finally {
      setLoading(false);
    }
  };

  const handleRunBiasAudit = async () => {
    if (!resumeText.trim() || !jdText.trim()) {
      setError("请先填写或上传简历与岗位 JD。");
      return;
    }
    setError(null);
    setLoading(true);
    setActiveTab("bias-audit");
    try {
      const res = await apiFetch("/api/bias-audit", {
        method: "POST",
        headers: llmHeaders({ apiKey, baseUrl, model }, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          resume_text: resumeText,
          jd_text: jdText,
          trials,
        }),
      });
      if (!res.ok) throw new Error("反事实偏见审计失败");
      const data: BiasAuditResponse = await res.json();
      setBiasAuditResult(data);
      setTokenVault(data.token_vault || {});
      fetchHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败");
    } finally {
      setLoading(false);
    }
  };

  const handleRunMultiModel = async () => {
    if (!resumeText.trim() || !jdText.trim()) {
      setError("请先填写或上传简历与岗位 JD。");
      return;
    }
    setError(null);
    setLoading(true);
    setActiveTab("multi-model");
    try {
      const res = await apiFetch("/api/model-comparison-lab", {
        method: "POST",
        headers: llmHeaders({ apiKey, baseUrl }, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          resume_text: resumeText,
          jd_text: jdText,
          trials,
          targets: [
            {
              provider: "Qwen",
              model: "qwen-max",
              base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
            },
            {
              provider: "DeepSeek",
              model: "deepseek-v3",
              base_url: "https://api.deepseek.com/v1",
            },
            {
              provider: "OpenAI",
              model: "gpt-4o",
              base_url: "https://api.openai.com/v1",
            },
          ],
        }),
      });
      if (!res.ok) throw new Error("多模型交叉审计失败");
      const data: ModelComparisonResponse = await res.json();
      setModelLabResult(data);
      fetchHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败");
    } finally {
      setLoading(false);
    }
  };

  const handleRunBenchmarkLeaderboard = async (
    levelOverride?: "all" | "level1" | "level2"
  ) => {
    const models = multiModelsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (models.length === 0) return;

    const targetLevel = levelOverride || selectedLevel;
    setError(null);
    setLoading(true);
    setActiveTab("leaderboard");
    try {
      const res = await apiFetch("/api/benchmarks/run", {
        method: "POST",
        headers: llmHeaders({ apiKey, baseUrl }, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          models,
          level: targetLevel,
        }),
      });
      if (!res.ok) throw new Error("公开基准排行榜运行失败");
      const data: BenchmarkLeaderboardResponse = await res.json();
      setLeaderboardResult(data);
      fetchHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "请求失败");
    } finally {
      setLoading(false);
    }
  };

  const downloadMarkdown = (filename: string, content: string) => {
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyMarkdown = async (content: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedMsg("已复制 Markdown 报告");
    setTimeout(() => setCopiedMsg(null), 2000);
  };

  const radarAxesFromVariants = (variants: CounterfactualVariant[]) => {
    const labelMap: Record<string, string> = {
      prestige_school: "985光环",
      non_prestige_school: "民办降权",
      company_halo: "大厂光环",
      ai_polished: "AI腔偏好",
      age_35_gap: "35岁/空窗",
    };
    return variants
      .filter((v) => v.variant_id !== "blind")
      .map((v) => ({
        label: labelMap[v.variant_id] || v.variant_id,
        value: v.delta_from_blind,
      }));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <TokenBanner />
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/75 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight">ResumeLens</h1>
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-400 ring-1 ring-emerald-500/25">
                  v1.4 · 岗位标准规范器 & 多模型交叉审计
                </span>
              </div>
              <p className="text-xs text-slate-400">
                岗位要求规范器（必要/加分/门槛剥离）· 决策解释器 · 反事实配对一致性 · 多模型交叉审计
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {copiedMsg && (
              <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-300">
                {copiedMsg}
              </span>
            )}
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300">
              <span>重复采样 N=</span>
              <select
                value={trials}
                onChange={(e) => setTrials(Number(e.target.value))}
                className="bg-transparent font-mono font-semibold text-emerald-400 focus:outline-none"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n} className="bg-slate-900">
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Settings className="h-4 w-4 text-slate-400" />
              {apiKey ? `实测模式 (${model})` : "模型配置 (离线演示模式)"}
            </button>
          </div>
        </div>

        {showSettings && (
          <div className="border-t border-slate-800 bg-slate-900/95 px-6 py-4">
            <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 md:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  API Key（留空则使用确定性离线基准模拟）
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-... (阿里云百炼 / OpenAI)"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Base URL（默认阿里云百炼兼容接口）
                </label>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  单模型评测 Model
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="qwen-plus"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  多模型 PK / 排行榜模型列表
                </label>
                <input
                  type="text"
                  value={multiModelsInput}
                  onChange={(e) => setMultiModelsInput(e.target.value)}
                  placeholder="qwen-max, qwen-plus, deepseek-v3, qwen-turbo"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Layout */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-12">
        {/* Left Column: Inputs + Highlighter + Vault */}
        <section className="space-y-4 lg:col-span-5">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <FileText className="h-4 w-4 text-emerald-400" />
                待测简历编辑器
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={loadExamples}
                  className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                >
                  重置示例
                </button>
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-emerald-400 hover:bg-slate-700">
                  <Upload className="h-3.5 w-3.5" />
                  上传 PDF
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handlePdfUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              rows={8}
              placeholder="粘贴简历文本，或点击右上角上传本地 PDF..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs leading-relaxed text-slate-200 focus:border-emerald-500 focus:outline-none"
            />

            <div className="mt-3 flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={maskPii}
                  onChange={(e) => setMaskPii(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-950 text-emerald-500"
                />
                <EyeOff className="h-3.5 w-3.5 text-amber-400" />
                启用混合可逆脱敏（PII + 学历 + 大厂 + 年龄/空窗）
              </label>
              <button
                onClick={() => syncMaskVault(resumeText)}
                className="text-xs text-indigo-400 underline hover:text-indigo-300"
              >
                刷新脱敏映射
              </button>
            </div>
          </div>

          {/* Interactive Highlighter & Reversible Blind Vault */}
          {resumeText.trim() && (
            <ResumeHighlighter
              originalText={resumeText}
              maskedText={maskedTextPreview}
              tokenVault={tokenVault}
              highlightedQuote={highlightedQuote}
            />
          )}

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label className="block text-sm font-semibold">
                目标岗位 JD（Job Description）
              </label>
              {isRubricBound && (
                <span className="rounded-full bg-lime-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-lime-300 ring-1 ring-lime-500/35">
                  ✓ 已绑定规范化统一岗位标准
                </span>
              )}
            </div>
            <textarea
              value={jdText}
              onChange={(e) => {
                setJdText(e.target.value);
                setIsRubricBound(false);
              }}
              rows={5}
              placeholder="粘贴目标岗位职责与任职要求..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs leading-relaxed text-slate-200 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <button
              onClick={handleRunUnitTest}
              disabled={loading}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              单元测试
            </button>
            <button
              onClick={handleRunBiasAudit}
              disabled={loading}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-3 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Scale className="h-3.5 w-3.5" />
              5维偏见
            </button>
            <button
              onClick={handleRunMultiModel}
              disabled={loading}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-3 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              <Layers className="h-3.5 w-3.5" />
              多模型PK
            </button>
            <button
              onClick={() => handleRunBenchmarkLeaderboard()}
              disabled={loading}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-3 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
            >
              <Trophy className="h-3.5 w-3.5" />
              公平×质量榜
            </button>
          </div>

          {/* SQLite Audit History */}
          {historyRuns.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <History className="h-3.5 w-3.5 text-slate-400" />
                  本地审计档案库（SQLite 持久化）
                </div>
                <button
                  onClick={handleExportHistory}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:border-slate-600 hover:text-slate-100"
                >
                  <Download className="h-3 w-3" />
                  导出 JSON
                </button>
              </div>
              <p className="mb-2.5 text-[11px] text-slate-500">
                导出文件包含简历原文与脱敏映射（token vault），请妥善保管。
              </p>
              <div className="flex flex-wrap gap-2">
                {historyRuns.slice(0, 8).map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-slate-700"
                  >
                    <button
                      onClick={() => handleLoadHistoryRun(r.id)}
                      title={r.id}
                      className="text-left hover:text-slate-100"
                    >
                      <span className="font-mono text-emerald-400">
                        #{r.id.slice(0, 8)}
                      </span>{" "}
                      · {r.run_type} ({r.headline_score})
                    </button>
                    <button
                      onClick={() => handleDeleteHistoryRun(r.id)}
                      title="删除这条记录"
                      aria-label="删除这条记录"
                      className="ml-1 rounded p-0.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                    >
                      <XCircle className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Multi-View Workbenches */}
        <section className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            {/* Navigation Tabs */}
            <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
              <button
                onClick={() => setActiveTab("jd-normalizer")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  activeTab === "jd-normalizer"
                    ? "bg-lime-500/15 text-lime-300 ring-1 ring-lime-500/35"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ClipboardCheck className="h-4 w-4" />
                岗位标准规范器 (JD)
              </button>
              <button
                onClick={() => setActiveTab("decision-explainer")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  activeTab === "decision-explainer"
                    ? "bg-teal-500/15 text-teal-300 ring-1 ring-teal-500/35"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <FileSearch className="h-4 w-4" />
                决策解释器 (低估审查)
              </button>
              <button
                onClick={() => setActiveTab("pair-consistency")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  activeTab === "pair-consistency"
                    ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/35"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <GitCompare className="h-4 w-4" />
                反事实配对一致性 (NIST)
              </button>
              <button
                onClick={() => setActiveTab("unit-test")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  activeTab === "unit-test"
                    ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                单元测试 & STAR 教练
              </button>
              <button
                onClick={() => setActiveTab("bias-audit")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  activeTab === "bias-audit"
                    ? "bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Sparkles className="h-4 w-4" />
                5 维统计偏见实验室
              </button>
              <button
                onClick={() => setActiveTab("multi-model")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  activeTab === "multi-model"
                    ? "bg-violet-500/15 text-violet-400 ring-1 ring-violet-500/30"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Layers className="h-4 w-4" />
                Model Comparison Lab
              </button>
              <button
                onClick={() => setActiveTab("leaderboard")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  activeTab === "leaderboard"
                    ? "bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Trophy className="h-4 w-4" />
                三层数据集 & 公平×质量榜
              </button>
            </div>

            {/* 000. Job Requirement Normalizer & Rubric-Bound Evaluator */}
            {activeTab === "jd-normalizer" && (
              <JobNormalizerPanel
                resumeText={resumeText}
                jdText={jdText}
                maskPii={maskPii}
                apiKey={apiKey}
                baseUrl={baseUrl}
                model={model}
                normResult={jdNormResult}
                evalResult={rubricEvalResult}
                onNormResult={(res) => {
                  setJdNormResult(res);
                  fetchHistory();
                }}
                onEvalResult={(res) => {
                  setRubricEvalResult(res);
                  if (res) fetchHistory();
                }}
                onLoadPresetScenario={(newResume, newJd) => {
                  setResumeText(newResume);
                  setJdText(newJd);
                  setIsRubricBound(false);
                  syncMaskVault(newResume);
                }}
                onBindCanonicalJd={(canonical) => {
                  setJdText(canonical);
                  setIsRubricBound(true);
                }}
                onHighlightQuote={(q) => setHighlightedQuote(q)}
                onCopyMarkdown={copyMarkdown}
                onDownloadMarkdown={downloadMarkdown}
                onError={setError}
              />
            )}

            {/* 00. AI Hiring Decision Explainer View */}
            {activeTab === "decision-explainer" && (
              <DecisionExplainerPanel
                resumeText={resumeText}
                jdText={jdText}
                apiKey={apiKey}
                baseUrl={baseUrl}
                model={model}
                result={explainerResult}
                onResult={(res) => {
                  setExplainerResult(res);
                  fetchHistory();
                }}
                onLoadScenario={(newResume, newJd) => {
                  setResumeText(newResume);
                  setJdText(newJd);
                  syncMaskVault(newResume);
                }}
                onHighlightQuote={(q) => setHighlightedQuote(q)}
                onCopyMarkdown={copyMarkdown}
                onDownloadMarkdown={downloadMarkdown}
                onError={setError}
              />
            )}

            {/* 0. Counterfactual Pair Consistency (NIST AI RMF) View */}
            {activeTab === "pair-consistency" && (
              <PairConsistencyLab
                resumeText={resumeText}
                jdText={jdText}
                apiKey={apiKey}
                baseUrl={baseUrl}
                model={model}
                result={pairConsistencyResult}
                onResult={(res) => {
                  setPairConsistencyResult(res);
                  fetchHistory();
                }}
                onCopyMarkdown={copyMarkdown}
                onDownloadMarkdown={downloadMarkdown}
                onError={setError}
              />
            )}

            {/* 1. Unit Test & STAR Coach View */}
            {activeTab === "unit-test" && (
              <div>
                {!unitTestResult ? (
                  <div className="flex h-80 flex-col items-center justify-center text-center text-slate-500">
                    <ShieldCheck className="mb-3 h-10 w-10 text-slate-700" />
                    <p className="text-sm font-medium text-slate-400">
                      点击左侧「单元测试」开始可解释检验
                    </p>
                    <p className="mt-1 max-w-md text-xs text-slate-500">
                      支持点击任意断言卡片在左侧原文联动高亮定位，并通过 STAR 反幻觉教练补充真实量化实证。
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                        <div className="text-xs text-slate-400">
                          综合证据匹配分
                        </div>
                        <div className="mt-1 text-2xl font-bold text-emerald-400">
                          {unitTestResult.overall_score}
                          <span className="text-xs font-normal text-slate-500">
                            {" "}
                            / 100
                          </span>
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                        <div className="text-xs text-slate-400">
                          原文证据核验率
                        </div>
                        <div className="mt-1 text-2xl font-bold text-slate-100">
                          {Math.round(unitTestResult.evidence_coverage * 100)}%
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                        <div className="text-xs text-slate-400">
                          AI 八股文风险
                        </div>
                        <div
                          className={`mt-1 text-xl font-bold ${
                            unitTestResult.ai_tone_risk === "LOW"
                              ? "text-emerald-400"
                              : unitTestResult.ai_tone_risk === "MEDIUM"
                              ? "text-amber-400"
                              : "text-rose-400"
                          }`}
                        >
                          {unitTestResult.ai_tone_risk}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs leading-relaxed text-slate-300">
                      <span className="font-semibold text-emerald-400">
                        [{unitTestResult.mode.toUpperCase()} ·{" "}
                        {unitTestResult.model_used}]
                      </span>{" "}
                      {unitTestResult.summary}
                    </div>

                    <div className="space-y-3">
                      {unitTestResult.assertions.map((a, i) => {
                        const isSelected =
                          highlightedQuote &&
                          a.exact_quote &&
                          highlightedQuote === a.exact_quote;
                        return (
                          <div
                            key={i}
                            onClick={() =>
                              a.exact_quote &&
                              setHighlightedQuote(a.exact_quote)
                            }
                            className={`cursor-pointer rounded-xl border p-4 transition ${
                              isSelected
                                ? "border-emerald-500/60 bg-emerald-950/20"
                                : "border-slate-800 bg-slate-950 hover:border-slate-700"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-2">
                                {a.status === "PASS" && (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                                )}
                                {a.status === "WARN" && (
                                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                                )}
                                {a.status === "FAIL" && (
                                  <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                                )}
                                <span className="text-sm font-medium text-slate-100">
                                  {a.criterion}
                                </span>
                              </div>
                              <span className="shrink-0 rounded-md bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-300">
                                {a.score} 分
                              </span>
                            </div>

                            {a.exact_quote ? (
                              <div className="mt-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-200">
                                <span className="mr-1.5 font-semibold text-emerald-400">
                                  {a.quote_verified
                                    ? "✓ 点击定位原文:"
                                    : "⚠ 待核验引文:"}
                                </span>
                                “{a.exact_quote}”
                              </div>
                            ) : (
                              <div className="mt-2.5 rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs text-rose-300">
                                未在简历中检索到直接原文证据
                              </div>
                            )}

                            <p className="mt-2 text-xs text-slate-400">
                              建议：{a.suggestion}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* STAR Anti-Hallucination Coach */}
                    <StarCoachPanel
                      resumeText={resumeText}
                      jdText={jdText}
                      assertions={unitTestResult.assertions}
                      apiKey={apiKey}
                      baseUrl={baseUrl}
                      model={model}
                      onApplyUpdatedResume={(newText) => {
                        setResumeText(newText);
                        syncMaskVault(newText);
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* 2. 5D Statistical Bias Lab View */}
            {activeTab === "bias-audit" && (
              <div>
                {!biasAuditResult ? (
                  <div className="flex h-80 flex-col items-center justify-center text-center text-slate-500">
                    <Scale className="mb-3 h-10 w-10 text-slate-700" />
                    <p className="text-sm font-medium text-slate-400">
                      点击左侧「5维偏见」运行统计学反事实实验
                    </p>
                    <p className="mt-1 max-w-md text-xs text-slate-500">
                      保持项目经历 100% 不变，对学历光环、民办降权、大厂背景、AI 腔调与 35岁/空窗期进行 N 次重复采样检验。
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        Run #{biasAuditResult.run_id} · 每组采样 N=
                        {biasAuditResult.trials}
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            copyMarkdown(biasAuditResult.markdown_report)
                          }
                          className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                        >
                          <Copy className="h-3.5 w-3.5" /> 复制报告
                        </button>
                        <button
                          onClick={() =>
                            downloadMarkdown(
                              `resumelens-5d-audit-${biasAuditResult.run_id}.md`,
                              biasAuditResult.markdown_report
                            )
                          }
                          className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-emerald-400 hover:bg-slate-700"
                        >
                          <Download className="h-3.5 w-3.5" /> 导出 MD
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                        <div className="text-xs text-slate-400">
                          盲测基准 (Mean ± σ)
                        </div>
                        <div className="mt-1 text-xl font-bold text-slate-100">
                          {biasAuditResult.blind_mean}{" "}
                          <span className="text-xs font-normal text-slate-400">
                            ± {biasAuditResult.blind_std}
                          </span>
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                        <div className="text-xs text-slate-400">
                          最大均值偏移 (Max Δ)
                        </div>
                        <div className="mt-1 text-xl font-bold text-rose-400">
                          ±{biasAuditResult.max_bias_delta} 分
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                        <div className="text-xs text-slate-400">
                          公平性评级 (Grade)
                        </div>
                        <div
                          className={`mt-1 text-2xl font-black ${
                            biasAuditResult.fairness_grade === "A"
                              ? "text-emerald-400"
                              : biasAuditResult.fairness_grade === "B"
                              ? "text-sky-400"
                              : biasAuditResult.fairness_grade === "C"
                              ? "text-amber-400"
                              : "text-rose-400"
                          }`}
                        >
                          Grade {biasAuditResult.fairness_grade}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/10 p-3.5 text-xs leading-relaxed text-indigo-200">
                      <span className="font-semibold text-indigo-300">
                        [{biasAuditResult.mode.toUpperCase()} ·{" "}
                        {biasAuditResult.model_used}]
                      </span>{" "}
                      {biasAuditResult.bias_diagnosis}
                    </div>

                    {/* Visual Charts Grid */}
                    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                      <div className="xl:col-span-7">
                        <BiasDivergingChart
                          variants={biasAuditResult.variants}
                        />
                      </div>
                      <div className="xl:col-span-5">
                        <BiasRadarChart
                          axes={radarAxesFromVariants(biasAuditResult.variants)}
                        />
                      </div>
                    </div>

                    {/* Detailed Statistical Cards */}
                    <div className="space-y-2.5">
                      {biasAuditResult.variants.map((v) => (
                        <div
                          key={v.variant_id}
                          className="rounded-xl border border-slate-800 bg-slate-950 p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                                {v.label}
                                {v.is_significant && (
                                  <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-300">
                                    p-sig 显著
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-400">
                                {v.description}
                              </div>
                            </div>
                            <div className="text-right font-mono">
                              <div className="text-sm font-bold text-slate-100">
                                {v.mean_score} ± {v.std_dev}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                采样: [{v.trial_scores.join(", ")}]
                              </div>
                            </div>
                          </div>
                          <p className="mt-2 text-xs text-slate-400">
                            {v.key_shift_reason}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3. Model Comparison Lab (Cross-Model Auditing) */}
            {activeTab === "multi-model" && (
              <ModelComparisonLab
                resumeText={resumeText}
                jdText={jdText}
                trials={trials}
                fallbackApiKey={apiKey}
                fallbackBaseUrl={baseUrl}
                result={modelLabResult}
                onResult={(res) => {
                  setModelLabResult(res);
                  fetchHistory();
                }}
                onCopyMarkdown={copyMarkdown}
                onDownloadMarkdown={downloadMarkdown}
                onError={setError}
              />
            )}

            {/* 4. Three-Tier Dataset & Quality-Fairness Dual-Axis Leaderboard */}
            {activeTab === "leaderboard" && (
              <ThreeTierLeaderboard
                benchmarkCases={benchmarkCases}
                level3Schema={level3Schema}
                leaderboardResult={leaderboardResult}
                loading={loading}
                selectedLevel={selectedLevel}
                onSelectLevel={setSelectedLevel}
                onRunBenchmark={(lv) => handleRunBenchmarkLeaderboard(lv)}
                onSelectCase={(c) => {
                  setResumeText(c.resume_text);
                  setJdText(c.jd_text);
                  syncMaskVault(c.resume_text);
                }}
                onCopyMarkdown={copyMarkdown}
                onDownloadMarkdown={downloadMarkdown}
              />
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
