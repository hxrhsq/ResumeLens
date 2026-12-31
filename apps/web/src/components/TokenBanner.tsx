"use client";

import React, { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { UNAUTHORIZED_EVENT, getApiToken, setApiToken } from "@/lib/api";

/**
 * Shown only after the API answers 401, i.e. when RESUMELENS_API_TOKEN is set on
 * the backend. In the default local-only mode this banner never appears.
 */
export function TokenBanner() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    const onUnauthorized = () => {
      setDraft(getApiToken());
      setOpen(true);
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  if (!open) return null;

  return (
    <div className="border-b border-amber-500/40 bg-amber-950/60 px-6 py-3 text-sm text-amber-100">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3">
        <KeyRound className="h-4 w-4 text-amber-400" />
        <span className="font-medium">API token required</span>
        <input
          type="password"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="RESUMELENS_API_TOKEN"
          className="w-64 rounded-lg border border-amber-500/40 bg-slate-950 px-2.5 py-1 text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => {
            setApiToken(draft);
            window.location.reload();
          }}
          className="rounded-lg bg-amber-500/20 px-3 py-1 font-medium text-amber-200 ring-1 ring-amber-500/40 hover:bg-amber-500/30"
        >
          保存并重载
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs text-amber-300/80 hover:text-amber-200"
        >
          稍后
        </button>
      </div>
    </div>
  );
}
