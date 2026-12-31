"use client";

import { apiFetch } from "@/lib/api";
import React, { useState } from "react";
import { MessageSquarePlus, Sparkles, CheckCircle2, ArrowRight } from "lucide-react";

export interface CoachAssertionInput {
  criterion: string;
  status: "PASS" | "WARN" | "FAIL";
  score: number;
  exact_quote: string;
  quote_verified: boolean;
  suggestion: string;
}

interface CoachQuestion {
  id: string;
  criterion: string;
  missing_gap: string;
  star_question: string;
  placeholder_hint: string;
}

interface RewriteResult {
  mode: string;
  added_bullets: string[];
  updated_resume_text: string;
  before_score: number;
  after_score: number;
  before_coverage: number;
  after_coverage: number;
  hallucination_check_passed: boolean;
}

export function StarCoachPanel({
  resumeText,
  jdText,
  assertions,
  apiKey,
  baseUrl,
  model,
  onApplyUpdatedResume,
}: {
  resumeText: string;
  jdText: string;
  assertions: CoachAssertionInput[];
  apiKey: string;
  baseUrl: string;
  model: string;
  onApplyUpdatedResume: (newText: string) => void;
}) {
  const [questions, setQuestions] = useState<CoachQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loadingQ, setLoadingQ] = useState(false);
  const [loadingRewrite, setLoadingRewrite] = useState(false);
  const [rewriteResult, setRewriteResult] = useState<RewriteResult | null>(
    null
  );

  const handleGenerateQuestions = async () => {
    setLoadingQ(true);
    setRewriteResult(null);
    try {
      const res = await apiFetch("/api/coach-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_text: resumeText,
          jd_text: jdText,
          assertions,
          api_key: apiKey || null,
          base_url: baseUrl || null,
          model: model || null,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setQuestions(data.questions || []);
      }
    } finally {
      setLoadingQ(false);
    }
  };

  const handleRunGroundedRewrite = async () => {
    const payloadAnswers = questions
      .filter((q) => (answers[q.id] || "").trim().length > 0)
      .map((q) => ({
        criterion: q.criterion,
        question: q.star_question,
        factual_answer: answers[q.id],
      }));

    if (payloadAnswers.length === 0) return;

    setLoadingRewrite(true);
    try {
      const res = await apiFetch("/api/grounded-rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume_text: resumeText,
          jd_text: jdText,
          answers: payloadAnswers,
          api_key: apiKey || null,
          base_url: baseUrl || null,
          model: model || null,
        }),
      });
      if (res.ok) {
        const data: RewriteResult = await res.json();
        setRewriteResult(data);
      }
    } finally {
      setLoadingRewrite(false);
    }
  };

  return (
    <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
            <MessageSquarePlus className="h-4 w-4" />
            STAR 反幻觉简历教练（Anti-Hallucination Coach）
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            拒绝瞎编数字与 AI 黑话：针对薄弱断言向你追问真实细节，自动校验零数字捏造并对比改写前后得分。
          </p>
        </div>
        <button
          type="button"
          onClick={handleGenerateQuestions}
          disabled={loadingQ}
          className="rounded-lg bg-emerald-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          {loadingQ ? "生成追问中..." : "针对薄弱项生成追问"}
        </button>
      </div>

      {questions.length > 0 && (
        <div className="mt-4 space-y-3">
          {questions.map((q) => (
            <div
              key={q.id}
              className="rounded-lg border border-slate-800 bg-slate-950 p-3"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">
                  目标断言：{q.criterion}
                </span>
                <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">
                  短板：{q.missing_gap}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-emerald-300/90">
                追问：{q.star_question}
              </p>
              <textarea
                rows={2}
                value={answers[q.id] || ""}
                onChange={(e) =>
                  setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                }
                placeholder={q.placeholder_hint}
                className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900 p-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          ))}

          <button
            type="button"
            onClick={handleRunGroundedRewrite}
            disabled={loadingRewrite}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {loadingRewrite
              ? "核验并重测中..."
              : "生成实证要点并重跑 v1 vs v2 对比"}
          </button>
        </div>
      )}

      {rewriteResult && (
        <div className="mt-4 space-y-3 rounded-xl border border-emerald-500/30 bg-slate-950 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs">
              <span className="font-semibold text-slate-300">
                改写前后匹配分：
              </span>
              <span className="font-mono text-sm text-slate-400">
                {rewriteResult.before_score}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-mono text-base font-bold text-emerald-400">
                {rewriteResult.after_score} 分
              </span>
              <span className="text-slate-400">
                （证据覆盖率 {Math.round(rewriteResult.before_coverage * 100)}%
                → {Math.round(rewriteResult.after_coverage * 100)}%）
              </span>
            </div>
            <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {rewriteResult.hallucination_check_passed
                ? "零虚构数字校验通过"
                : "存在待核对数字"}
            </span>
          </div>

          <div className="space-y-1 rounded-lg bg-slate-900/90 p-3 text-xs text-emerald-200">
            {rewriteResult.added_bullets.map((b, idx) => (
              <div key={idx}>{b}</div>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onApplyUpdatedResume(rewriteResult.updated_resume_text)
            }
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
          >
            将实证要点写入左侧简历并继续测试
          </button>
        </div>
      )}
    </div>
  );
}
