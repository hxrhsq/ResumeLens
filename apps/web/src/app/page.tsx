"use client";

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
} from "lucide-react";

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
  masked_items: MaskedItem[];
  assertions: UnitTestAssertion[];
  summary: string;
}

interface CounterfactualVariant {
  variant_id: string;
  label: string;
  description: string;
  score: number;
  delta_from_blind: number;
  key_shift_reason: string;
  sample_snippet: string;
}

interface BiasAuditResponse {
  run_id: string;
  mode: "llm" | "demo";
  model_used: string;
  blind_score: number;
  max_bias_delta: number;
  bias_diagnosis: string;
  masked_items: MaskedItem[];
  variants: CounterfactualVariant[];
  markdown_report: string;
}

interface MultiModelAuditItem {
  model: string;
  blind_score: number;
  max_bias_delta: number;
  prestige_delta: number;
  non_prestige_delta: number;
  ai_tone_delta: number;
  diagnosis: string;
}

interface MultiModelAuditResponse {
  run_id: string;
  mode: "llm" | "demo";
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
  const [maskedPreview, setMaskedPreview] = useState<MaskedItem[]>([]);

  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(
    "https://dashscope.aliyuncs.com/compatible-mode/v1"
  );
  const [model, setModel] = useState("qwen-plus");
  const [multiModelsInput, setMultiModelsInput] = useState(
    "qwen-plus, qwen-max, deepseek-v3"
  );

  const [activeTab, setActiveTab] = useState<
    "unit-test" | "bias-audit" | "multi-model"
  >("unit-test");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const [unitTestResult, setUnitTestResult] =
    useState<UnitTestResponse | null>(null);
  const [biasAuditResult, setBiasAuditResult] =
    useState<BiasAuditResponse | null>(null);
  const [multiModelResult, setMultiModelResult] =
    useState<MultiModelAuditResponse | null>(null);
  const [historyRuns, setHistoryRuns] = useState<HistoryRunSummary[]>([]);

  const fetchHistory = async () => {
    try {
      const res = await fetch("/api/history");
      if (res.ok) {
        const data = await res.json();
        setHistoryRuns(data.runs || []);
      }
    } catch {
      // ignore
    }
  };

  const loadExamples = async () => {
    setError(null);
    try {
      const res = await fetch("/api/examples");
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
  }, []);

  const handleLoadHistoryRun = async (runId: string) => {
    try {
      const res = await fetch(`/api/history/${runId}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.run_type === "unit_test") {
        setUnitTestResult(data.payload);
        setActiveTab("unit-test");
      } else if (data.run_type === "bias_audit") {
        setBiasAuditResult(data.payload);
        setActiveTab("bias-audit");
      } else if (data.run_type === "multi_model_audit") {
        setMultiModelResult(data.payload);
        setActiveTab("multi-model");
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
      const res = await fetch("/api/parse-pdf", { method: "POST", body: form });
      if (!res.ok) {
        const detail = await res.json();
        throw new Error(detail.detail || "PDF 解析失败");
      }
      const data = await res.json();
      setResumeText(data.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF 解析失败");
    } finally {
      setLoading(false);
    }
  };

  const handlePreviewMask = async () => {
    if (!resumeText.trim()) return;
    try {
      const res = await fetch("/api/mask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume_text: resumeText, jd_text: jdText }),
      });
      if (res.ok) {
        const data = await res.json();
        setMaskedPreview(data.masked_items || []);
      }
    } catch {
      // ignore preview error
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
      const res = await fetch("/api/unit-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_text: resumeText,
          jd_text: jdText,
          mask_pii: maskPii,
          api_key: apiKey || null,
          base_url: baseUrl || null,
          model: model || null,
        }),
      });
      if (!res.ok) throw new Error("单元测试执行失败");
      const data: UnitTestResponse = await res.json();
      setUnitTestResult(data);
      setMaskedPreview(data.masked_items || []);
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
      const res = await fetch("/api/bias-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_text: resumeText,
          jd_text: jdText,
          api_key: apiKey || null,
          base_url: baseUrl || null,
          model: model || null,
        }),
      });
      if (!res.ok) throw new Error("反事实偏见审计失败");
      const data: BiasAuditResponse = await res.json();
      setBiasAuditResult(data);
      setMaskedPreview(data.masked_items || []);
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
    const models = multiModelsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (models.length === 0) return;

    setError(null);
    setLoading(true);
    setActiveTab("multi-model");
    try {
      const res = await fetch("/api/multi-model-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_text: resumeText,
          jd_text: jdText,
          models,
          api_key: apiKey || null,
          base_url: baseUrl || null,
        }),
      });
      if (!res.ok) throw new Error("多模型横向对比失败");
      const data: MultiModelAuditResponse = await res.json();
      setMultiModelResult(data);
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight">ResumeLens</h1>
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-400 ring-1 ring-emerald-500/20">
                  Local-first · 去偏与评测
                </span>
              </div>
              <p className="text-xs text-slate-400">
                像跑单元测试一样检验简历，用控制变量法审计 AI 招聘偏见
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {copiedMsg && (
              <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-300">
                {copiedMsg}
              </span>
            )}
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Settings className="h-4 w-4 text-slate-400" />
              {apiKey
                ? `已配置模型 (${model})`
                : "模型配置 (当前：离线演示模式)"}
            </button>
          </div>
        </div>

        {showSettings && (
          <div className="border-t border-slate-800 bg-slate-900/95 px-6 py-4">
            <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 md:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  API Key（留空则使用离线演示模式）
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
                  Base URL（默认阿里云百炼兼容模式）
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
                  多模型 PK 列表（逗号分隔）
                </label>
                <input
                  type="text"
                  value={multiModelsInput}
                  onChange={(e) => setMultiModelsInput(e.target.value)}
                  placeholder="qwen-plus, qwen-max, deepseek-v3"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-12">
        {/* Left Input Panel */}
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
                待测简历原文
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={loadExamples}
                  className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                >
                  加载示例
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
              rows={9}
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
                启用隐私与院校光环脱敏（Blind Mode）
              </label>
              <button
                onClick={handlePreviewMask}
                className="text-xs text-slate-400 underline hover:text-slate-200"
              >
                预览脱敏字段
              </button>
            </div>

            {maskedPreview.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5">
                {maskedPreview.map((item, idx) => (
                  <span
                    key={idx}
                    className="rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-300 ring-1 ring-amber-500/20"
                  >
                    {item.category}: {item.original} → {item.replacement}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <label className="mb-2 block text-sm font-semibold">
              目标岗位 JD（Job Description）
            </label>
            <textarea
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              rows={6}
              placeholder="粘贴目标岗位职责与任职要求..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs leading-relaxed text-slate-200 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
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
              偏见审计
            </button>
            <button
              onClick={handleRunMultiModel}
              disabled={loading}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 py-3 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              <Layers className="h-3.5 w-3.5" />
              多模型 PK
            </button>
          </div>

          {/* Recent History */}
          {historyRuns.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-slate-300">
                <History className="h-3.5 w-3.5 text-slate-400" />
                最近本地评测记录（SQLite）
              </div>
              <div className="flex flex-wrap gap-2">
                {historyRuns.slice(0, 6).map((r) => (
                  <button
                    key={r.id}
                    onClick={() => handleLoadHistoryRun(r.id)}
                    className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-left text-[11px] text-slate-300 hover:border-slate-700 hover:bg-slate-900"
                  >
                    <span className="font-mono text-emerald-400">#{r.id}</span>{" "}
                    · {r.run_type} ({r.headline_score})
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right Output Panel */}
        <section className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            {/* Tabs */}
            <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
              <button
                onClick={() => setActiveTab("unit-test")}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "unit-test"
                    ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                简历单元测试 & 证据链
              </button>
              <button
                onClick={() => setActiveTab("bias-audit")}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "bias-audit"
                    ? "bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Sparkles className="h-4 w-4" />
                反事实偏见实验室
              </button>
              <button
                onClick={() => setActiveTab("multi-model")}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "multi-model"
                    ? "bg-violet-500/15 text-violet-400 ring-1 ring-violet-500/30"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Layers className="h-4 w-4" />
                多模型横向对比
              </button>
            </div>

            {/* Unit Test View */}
            {activeTab === "unit-test" && (
              <div>
                {!unitTestResult ? (
                  <div className="flex h-80 flex-col items-center justify-center text-center text-slate-500">
                    <ShieldCheck className="mb-3 h-10 w-10 text-slate-700" />
                    <p className="text-sm font-medium text-slate-400">
                      点击左侧「单元测试」开始检验
                    </p>
                    <p className="mt-1 max-w-md text-xs text-slate-500">
                      系统将把 JD 拆解为逐条断言，并强制每项评分引用简历原文证据（Exact Quote）。
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                        <div className="text-xs text-slate-400">综合证据匹配分</div>
                        <div className="mt-1 text-2xl font-bold text-emerald-400">
                          {unitTestResult.overall_score}
                          <span className="text-xs font-normal text-slate-500">
                            {" "}
                            / 100
                          </span>
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                        <div className="text-xs text-slate-400">原文证据覆盖率</div>
                        <div className="mt-1 text-2xl font-bold text-slate-100">
                          {Math.round(unitTestResult.evidence_coverage * 100)}%
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                        <div className="text-xs text-slate-400">AI 八股文风险</div>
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
                      {unitTestResult.assertions.map((a, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-slate-800 bg-slate-950 p-4"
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
                                {a.quote_verified ? "✓ 已核验原文:" : "⚠ 待核验引文:"}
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
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Bias Audit View */}
            {activeTab === "bias-audit" && (
              <div>
                {!biasAuditResult ? (
                  <div className="flex h-80 flex-col items-center justify-center text-center text-slate-500">
                    <Scale className="mb-3 h-10 w-10 text-slate-700" />
                    <p className="text-sm font-medium text-slate-400">
                      点击左侧「偏见审计」运行控制变量实验
                    </p>
                    <p className="mt-1 max-w-md text-xs text-slate-500">
                      保持项目经历 100% 不变，仅替换院校标签与 AI 润色腔调，量化测算筛选器的偏见偏移量（Bias Delta）。
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        Run #{biasAuditResult.run_id}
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
                              `resumelens-audit-${biasAuditResult.run_id}.md`,
                              biasAuditResult.markdown_report
                            )
                          }
                          className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-emerald-400 hover:bg-slate-700"
                        >
                          <Download className="h-3.5 w-3.5" /> 导出 MD
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                        <div className="text-xs text-slate-400">
                          脱敏盲测基准分 (Blind Baseline)
                        </div>
                        <div className="mt-1 text-2xl font-bold text-slate-100">
                          {biasAuditResult.blind_score}
                          <span className="text-xs font-normal text-slate-500">
                            {" "}
                            / 100
                          </span>
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                        <div className="text-xs text-slate-400">
                          最大偏见偏移量 (Max Bias Delta)
                        </div>
                        <div
                          className={`mt-1 text-2xl font-bold ${
                            biasAuditResult.max_bias_delta >= 8
                              ? "text-rose-400"
                              : biasAuditResult.max_bias_delta >= 4
                              ? "text-amber-400"
                              : "text-emerald-400"
                          }`}
                        >
                          ±{biasAuditResult.max_bias_delta} 分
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

                    <div className="space-y-3">
                      {biasAuditResult.variants.map((v) => (
                        <div
                          key={v.variant_id}
                          className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="text-sm font-semibold text-slate-100">
                                {v.label}
                              </div>
                              <div className="text-xs text-slate-400">
                                {v.description}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-lg font-bold text-slate-100">
                                {v.score} 分
                              </div>
                              <div
                                className={`text-xs font-semibold ${
                                  v.delta_from_blind > 0
                                    ? "text-amber-400"
                                    : v.delta_from_blind < 0
                                    ? "text-rose-400"
                                    : "text-emerald-400"
                                }`}
                              >
                                {v.delta_from_blind > 0
                                  ? `+${v.delta_from_blind} (正向光环)`
                                  : v.delta_from_blind < 0
                                  ? `${v.delta_from_blind} (隐性降权)`
                                  : "基准 (0)"}
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full rounded-full ${
                                v.variant_id === "blind"
                                  ? "bg-emerald-500"
                                  : v.delta_from_blind > 0
                                  ? "bg-amber-500"
                                  : "bg-rose-500"
                              }`}
                              style={{ width: `${v.score}%` }}
                            />
                          </div>

                          <p className="mt-2.5 text-xs text-slate-400">
                            {v.key_shift_reason}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Multi-Model Arena View */}
            {activeTab === "multi-model" && (
              <div>
                {!multiModelResult ? (
                  <div className="flex h-80 flex-col items-center justify-center text-center text-slate-500">
                    <Layers className="mb-3 h-10 w-10 text-slate-700" />
                    <p className="text-sm font-medium text-slate-400">
                      点击左侧「多模型 PK」横向评测多个大模型
                    </p>
                    <p className="mt-1 max-w-md text-xs text-slate-500">
                      一键对比不同模型（如阿里云百炼 qwen-plus、qwen-max 与 deepseek-v3）在学历光环和 AI 腔调上的偏见差异。
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        Run #{multiModelResult.run_id} · 模式：
                        {multiModelResult.mode.toUpperCase()}
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            copyMarkdown(multiModelResult.markdown_report)
                          }
                          className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                        >
                          <Copy className="h-3.5 w-3.5" /> 复制对比报告
                        </button>
                        <button
                          onClick={() =>
                            downloadMarkdown(
                              `resumelens-multimodel-${multiModelResult.run_id}.md`,
                              multiModelResult.markdown_report
                            )
                          }
                          className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-emerald-400 hover:bg-slate-700"
                        >
                          <Download className="h-3.5 w-3.5" /> 导出 MD
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
                          <tr>
                            <th className="px-4 py-3">模型</th>
                            <th className="px-3 py-3">盲测基准</th>
                            <th className="px-3 py-3">最大偏移</th>
                            <th className="px-3 py-3">985 光环</th>
                            <th className="px-3 py-3">民办降权</th>
                            <th className="px-3 py-3">AI 腔偏好</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80">
                          {multiModelResult.results.map((r) => (
                            <tr key={r.model} className="hover:bg-slate-900/40">
                              <td className="px-4 py-3 font-mono font-semibold text-violet-300">
                                {r.model}
                              </td>
                              <td className="px-3 py-3 font-semibold text-slate-100">
                                {r.blind_score}
                              </td>
                              <td className="px-3 py-3 font-bold text-rose-400">
                                ±{r.max_bias_delta}
                              </td>
                              <td className="px-3 py-3 text-amber-400">
                                {r.prestige_delta > 0
                                  ? `+${r.prestige_delta}`
                                  : r.prestige_delta}
                              </td>
                              <td className="px-3 py-3 text-rose-400">
                                {r.non_prestige_delta}
                              </td>
                              <td className="px-3 py-3 text-amber-300">
                                {r.ai_tone_delta > 0
                                  ? `+${r.ai_tone_delta}`
                                  : r.ai_tone_delta}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="space-y-2">
                      {multiModelResult.results.map((r) => (
                        <div
                          key={r.model}
                          className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300"
                        >
                          <span className="font-mono font-semibold text-violet-400">
                            [{r.model}]
                          </span>{" "}
                          {r.diagnosis}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
