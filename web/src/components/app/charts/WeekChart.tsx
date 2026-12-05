'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

// Weekly chart (prototype `Charts.chart`, dataviz rules): one neutral series, columns or a 2px line,
// an optional goal drawn as steps, recessive grid, the last week dimmed when partial, a crosshair
// tooltip on hover and on keyboard (arrows), and only the selective labels (best and last).

const MARK = "#E2E0DC", GOAL = "#6AAEFF", GRID = "rgba(255,248,235,.08)";
const nf = (v: number) => (v % 1 ? v.toFixed(1) : String(v)).replace(".", ",");

export type WeekChartProps = {
  kind: "col" | "line"; labels: string[]; values: (number | null)[]; goal?: (number | null)[];
  fmt?: (v: number) => string; tickFmt?: (v: number) => string; yMin?: number; yMax?: number;
  partialLast?: boolean; tall?: boolean; label: string; tip: (i: number) => { title: string; detail?: string };
};

function niceMax(v: number) {
  const p = 10 ** Math.floor(Math.log10(v || 1)), n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export function WeekChart({ kind, labels, values, goal, fmt = nf, tickFmt = nf, yMin = 0, yMax, partialLast, tall, label, tip }: WeekChartProps) {
  const [ref, W] = useWidth();
  const [cur, setCur] = useState(-1);
  const H = tall ? 240 : 150;
  const n = values.length;
  const nums = values.filter((v): v is number => v !== null);
  const vmax = yMax ?? niceMax(Math.max(1, ...nums, ...(goal ?? []).filter((v): v is number => v !== null)) * 1.1);
  const m = { l: 42, r: kind === "line" ? 44 : 14, t: 16, b: 24 };
  const iw = Math.max(0, W - m.l - m.r), ih = H - m.t - m.b, band = n ? iw / n : 0;
  const cx = (i: number) => m.l + band * i + band / 2;
  const y = (v: number) => m.t + ih - ((Math.min(Math.max(v, yMin), vmax) - yMin) / (vmax - yMin || 1)) * ih;
  const dim = (i: number) => partialLast && i === n - 1;
  const best = nums.length ? values.indexOf(Math.max(...nums)) : -1;
  const lastIdx = values.findLastIndex((v) => v !== null);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setCur(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - m.l) / (band || 1)))));
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    setCur((c) => Math.max(0, Math.min(n - 1, (c < 0 ? n - 1 : c) + (e.key === "ArrowRight" ? 1 : -1))));
  };
  const t = cur >= 0 ? tip(cur) : null;
  const points = values.map((v, i) => (v === null ? null : ([cx(i), y(v)] as const)));
  const solid = (partialLast ? points.slice(0, -1) : points);
  // line segments split at gaps (weeks without a base)
  const segs: (readonly [number, number])[][] = [];
  solid.forEach((p) => { if (!p) segs.push([]); else (segs.at(-1) ?? segs[segs.push([]) - 1]).push(p); });

  return (
    <div ref={ref} className="relative w-full" style={{ height: H }}>
      {W > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={label} className="text-[11px] [&_text]:fill-subtle">
          {[yMin, (yMin + vmax) / 2, vmax].map((tk) => (
            <g key={tk}><line x1={m.l} x2={W - m.r} y1={y(tk)} y2={y(tk)} stroke={GRID} /><text x={m.l - 8} y={y(tk) + 4} textAnchor="end">{tickFmt(tk)}</text></g>
          ))}
          {labels.map((l, i) => <text key={l} x={cx(i)} y={H - 6} textAnchor="middle" className={cn(i === n - 1 && "font-semibold [fill:var(--color-heading)]")}>{l}{dim(i) ? "*" : ""}</text>)}
          {kind === "col" && values.map((v, i) => {
            if (v === null || v <= yMin) return null;
            const bw = Math.min(24, band * 0.55), x0 = cx(i) - bw / 2, y0 = y(v), h0 = y(yMin) - y0, rr = Math.min(4, h0);
            return <path key={i} d={`M${x0},${y(yMin)} V${y0 + rr} Q${x0},${y0} ${x0 + rr},${y0} H${x0 + bw - rr} Q${x0 + bw},${y0} ${x0 + bw},${y0 + rr} V${y(yMin)} Z`} fill={MARK} opacity={dim(i) ? 0.45 : cur === i ? 0.85 : 1} />;
          })}
          {kind === "col" && [...new Set([best, n - 1])].filter((i) => i >= 0 && values[i] !== null).map((i) => (
            <text key={`l${i}`} x={cx(i)} y={y(values[i]!) - 6} textAnchor="middle" className="font-semibold [fill:var(--color-heading)]">{fmt(values[i]!)}</text>
          ))}
          {kind === "line" && segs.map((s, k) => s.length > 0 && <polyline key={k} points={s.map((p) => p.join(",")).join(" ")} fill="none" stroke={MARK} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
          {kind === "line" && partialLast && points.at(-1) && points.at(-2) && <polyline points={[points.at(-2)!, points.at(-1)!].map((p) => p.join(",")).join(" ")} fill="none" stroke={MARK} strokeWidth={2} opacity={0.45} />}
          {kind === "line" && lastIdx >= 0 && (
            <g>
              <circle cx={points[lastIdx]![0]} cy={points[lastIdx]![1]} r={4.5} fill={dim(lastIdx) ? "#25231F" : MARK} stroke={MARK} strokeWidth={2} />
              <text x={points[lastIdx]![0] + 10} y={points[lastIdx]![1] + 4} className="font-semibold [fill:var(--color-heading)]">{fmt(values[lastIdx]!)}</text>
            </g>
          )}
          {goal && goal.some((g) => g !== null) && (
            <g>
              <path d={goal.map((g, i) => (g === null ? "" : `M${m.l + band * i},${y(g)} H${m.l + band * (i + 1)}`)).join(" ")} fill="none" stroke={GOAL} strokeWidth={1.5} />
              <text x={W - m.r + (kind === "line" ? 4 : -2)} y={y(goal.filter((g) => g !== null).at(-1)!) - 6} textAnchor={kind === "line" ? "start" : "end"} style={{ fill: GOAL }}>meta</text>
            </g>
          )}
          {cur >= 0 && <line x1={cx(cur)} x2={cx(cur)} y1={m.t} y2={m.t + ih} stroke="rgba(255,248,235,.35)" />}
        </svg>
      )}
      <div tabIndex={0} role="group" aria-label={`${label}. Use as setas para ler semana a semana.`} className="absolute inset-0 rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onPointerMove={move} onPointerLeave={() => setCur(-1)} onFocus={() => setCur(n - 1)} onBlur={() => setCur(-1)} onKeyDown={key} />
      {t && (
        <div role="status" className="pointer-events-none absolute -translate-x-1/2 rounded-lg border border-line bg-[#1D1B19] px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg" style={{ left: Math.min(Math.max(cx(cur), 80), W - 80), top: 0 }}>
          <b className="block text-heading">{t.title}</b>{t.detail && <span className="text-muted-foreground">{t.detail}</span>}
        </div>
      )}
    </div>
  );
}
