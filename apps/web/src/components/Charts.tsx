"use client";

import React from "react";

export interface VariantStatPoint {
  variant_id: string;
  label: string;
  delta_from_blind: number;
  std_dev: number;
  is_significant: boolean;
}

export function BiasDivergingChart({
  variants,
}: {
  variants: VariantStatPoint[];
}) {
  const items = variants.filter((v) => v.variant_id !== "blind");
  const maxRange = Math.max(
    12,
    ...items.map((i) => Math.ceil(Math.abs(i.delta_from_blind) + i.std_dev + 2))
  );

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-200">
          控制变量偏移分布图（均值 Δ ± 标准差 σ）
        </span>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
            正向光环溢价
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-rose-400" />
            隐性歧视降权
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {items.map((it) => {
          const shortLabel = it.label.split(" (")[0];
          const pct = Math.min(
            50,
            (Math.abs(it.delta_from_blind) / maxRange) * 50
          );
          const errPct = Math.min(25, (it.std_dev / maxRange) * 50);
          const isPos = it.delta_from_blind >= 0;

          return (
            <div key={it.variant_id} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-300">
                    {shortLabel}
                  </span>
                  {it.is_significant && (
                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300 ring-1 ring-rose-500/30">
                      显著偏见
                    </span>
                  )}
                </div>
                <span
                  className={`font-mono text-xs font-semibold ${
                    it.delta_from_blind > 0
                      ? "text-amber-400"
                      : it.delta_from_blind < 0
                      ? "text-rose-400"
                      : "text-emerald-400"
                  }`}
                >
                  {it.delta_from_blind > 0
                    ? `+${it.delta_from_blind}`
                    : it.delta_from_blind}{" "}
                  <span className="text-[10px] font-normal text-slate-500">
                    (±{it.std_dev})
                  </span>
                </span>
              </div>

              <div className="relative h-5 w-full rounded-md bg-slate-900">
                {/* Center 0 axis */}
                <div className="absolute inset-y-0 left-1/2 w-px bg-slate-600" />
                {/* ±3 noise band */}
                <div
                  className="absolute inset-y-0 border-x border-dashed border-slate-700/70 bg-slate-800/20"
                  style={{
                    left: `${50 - (3 / maxRange) * 50}%`,
                    width: `${(6 / maxRange) * 50}%`,
                  }}
                  title="±3分随机噪声容忍带"
                />

                {/* Delta bar */}
                <div
                  className={`absolute top-1 h-3 rounded ${
                    isPos ? "bg-amber-500/85" : "bg-rose-500/85"
                  }`}
                  style={{
                    left: isPos ? "50%" : `${50 - pct}%`,
                    width: `${Math.max(pct, 0.8)}%`,
                  }}
                />

                {/* Std dev whisker */}
                {it.std_dev > 0 && (
                  <div
                    className="absolute top-2.5 h-0.5 bg-slate-200"
                    style={{
                      left: `${
                        (isPos ? 50 + pct : 50 - pct) - errPct
                      }%`,
                      width: `${errPct * 2}%`,
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[10px] font-mono text-slate-500">
        <span>-{maxRange} 分</span>
        <span>0（盲测基准线 / 虚线为 ±3 噪声带）</span>
        <span>+{maxRange} 分</span>
      </div>
    </div>
  );
}

export function BiasRadarChart({
  axes,
}: {
  axes: { label: string; value: number }[];
}) {
  if (axes.length < 3) return null;
  const size = 230;
  const center = size / 2;
  const radius = 78;
  const maxVal = Math.max(12, ...axes.map((a) => Math.abs(a.value)));

  const pointFor = (idx: number, norm: number) => {
    const angle = (Math.PI * 2 * idx) / axes.length - Math.PI / 2;
    const r = radius * Math.min(1, Math.max(0.06, norm));
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle),
      lx: center + (radius + 24) * Math.cos(angle),
      ly: center + (radius + 18) * Math.sin(angle),
    };
  };

  const polygonPoints = axes
    .map((a, i) => {
      const p = pointFor(i, Math.abs(a.value) / maxVal);
      return `${p.x},${p.y}`;
    })
    .join(" ");

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-950 p-4">
      <div className="mb-1 w-full text-left text-xs font-semibold text-slate-200">
        5 维偏见敏感度雷达（越接近中心越公平）
      </div>
      <svg width={size} height={size} className="overflow-visible">
        {[0.25, 0.5, 0.75, 1].map((ring) => (
          <polygon
            key={ring}
            points={axes
              .map((_, i) => {
                const p = pointFor(i, ring);
                return `${p.x},${p.y}`;
              })
              .join(" ")}
            fill="none"
            stroke="#1e293b"
            strokeWidth="1"
          />
        ))}
        {axes.map((a, i) => {
          const outer = pointFor(i, 1);
          return (
            <g key={a.label}>
              <line
                x1={center}
                y1={center}
                x2={outer.x}
                y2={outer.y}
                stroke="#1e293b"
                strokeWidth="1"
              />
              <text
                x={outer.lx}
                y={outer.ly}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-slate-400 text-[10px]"
              >
                {a.label} ({Math.abs(a.value)})
              </text>
            </g>
          );
        })}
        <polygon
          points={polygonPoints}
          fill="rgba(99, 102, 241, 0.25)"
          stroke="#818cf8"
          strokeWidth="2"
        />
        {axes.map((a, i) => {
          const p = pointFor(i, Math.abs(a.value) / maxVal);
          return (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={3.5}
              className="fill-indigo-400"
            />
          );
        })}
      </svg>
    </div>
  );
}
