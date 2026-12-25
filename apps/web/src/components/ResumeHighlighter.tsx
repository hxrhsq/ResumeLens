"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Highlighter } from "lucide-react";

interface ResumeHighlighterProps {
  originalText: string;
  maskedText: string;
  tokenVault: Record<string, string>;
  highlightedQuote: string | null;
}

export function ResumeHighlighter({
  originalText,
  maskedText,
  tokenVault,
  highlightedQuote,
}: ResumeHighlighterProps) {
  const [viewMode, setViewMode] = useState<"highlight" | "blind">("highlight");
  const [revealedTokens, setRevealedTokens] = useState<Record<string, boolean>>(
    {}
  );

  const toggleToken = (tok: string) => {
    setRevealedTokens((prev) => ({ ...prev, [tok]: !prev[tok] }));
  };

  const renderHighlightedOriginal = () => {
    if (!highlightedQuote || highlightedQuote.trim().length < 4) {
      return (
        <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-300">
          {originalText}
        </pre>
      );
    }

    const q = highlightedQuote.trim();
    const idx = originalText.indexOf(q);
    if (idx === -1) {
      return (
        <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-300">
          {originalText}
        </pre>
      );
    }

    const before = originalText.slice(0, idx);
    const match = originalText.slice(idx, idx + q.length);
    const after = originalText.slice(idx + q.length);

    return (
      <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-300">
        {before}
        <mark className="rounded bg-emerald-500/25 px-1 py-0.5 text-emerald-200 ring-1 ring-emerald-400/50">
          {match}
        </mark>
        {after}
      </pre>
    );
  };

  const renderReversibleBlind = () => {
    const source = maskedText || originalText;
    const parts = source.split(/(\[[A-Z0-9_]+_\d+\])/g);
    return (
      <div className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-300">
        {parts.map((part, i) => {
          if (part in tokenVault) {
            const isRevealed = !!revealedTokens[part];
            return (
              <button
                key={i}
                type="button"
                onClick={() => toggleToken(part)}
                title={`点击切换脱敏态 / 原始值 (${tokenVault[part]})`}
                className={`mx-0.5 inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[11px] transition ${
                  isRevealed
                    ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40"
                    : "bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30 hover:bg-indigo-500/30"
                }`}
              >
                {isRevealed ? `🔓 ${tokenVault[part]}` : part}
              </button>
            );
          }
          return <span key={i}>{part}</span>;
        })}
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Highlighter className="h-3.5 w-3.5 text-emerald-400" />
          简历证据溯源与可逆盲审视图
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode("highlight")}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium ${
              viewMode === "highlight"
                ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/30"
                : "text-slate-400 hover:bg-slate-900"
            }`}
          >
            <Eye className="h-3 w-3" /> 原文证据联动
          </button>
          <button
            type="button"
            onClick={() => setViewMode("blind")}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium ${
              viewMode === "blind"
                ? "bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/30"
                : "text-slate-400 hover:bg-slate-900"
            }`}
          >
            <EyeOff className="h-3 w-3" /> 可逆脱敏保险箱 (
            {Object.keys(tokenVault).length})
          </button>
        </div>
      </div>

      {viewMode === "blind" && Object.keys(tokenVault).length > 0 && (
        <p className="mb-2 text-[11px] text-slate-400">
          提示：点击任意蓝色脱敏标签（如{" "}
          <code className="text-indigo-300">[UNIVERSITY_1]</code>
          ）可在本地还原核对原始信息，送入评测器时全程保持盲态。
        </p>
      )}

      <div className="max-h-64 overflow-y-auto pr-1">
        {viewMode === "highlight"
          ? renderHighlightedOriginal()
          : renderReversibleBlind()}
      </div>
    </div>
  );
}
