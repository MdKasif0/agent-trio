"use client";

import { useId, useState } from "react";
import { formatMoney, formatPercent } from "@/lib/format";
import type { BudgetPlan } from "@/lib/types";

const STROKES = ["var(--mm)", "var(--wh)", "var(--ok)", "var(--ink-2)", "var(--da)", "var(--ink-3)", "var(--warn)"];

type Node = { key: string; label: string; amount: number; color: string; kind: "line" | "reserve" | "free" | "over" };

const W = 640;
const LEFT_X = 96;
const LEFT_W = 14;
const RIGHT_X = 372;
const RIGHT_W = 12;
const GAP = 8;

/** Animated flow (Sankey-style) from the total budget into every category, with the reserve highlighted. */
export default function BudgetFlow({ budget }: { budget: BudgetPlan }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [hover, setHover] = useState<string | null>(null);

  const lines = [...budget.lines].filter((l) => l.amount > 0).sort((a, b) => b.amount - a.amount);
  const committed = lines.reduce((s, l) => s + l.amount, 0) + budget.reserve;
  const free = Math.max(0, budget.total - committed);
  const nodes: Node[] = [
    ...lines.map((l, i) => ({ key: l.id || `l${i}`, label: l.category, amount: l.amount, color: STROKES[i % STROKES.length], kind: "line" as const })),
    ...(budget.reserve > 0 ? [{ key: "reserve", label: "Contingency reserve", amount: budget.reserve, color: "var(--brand)", kind: "reserve" as const }] : []),
    ...(free > 0 ? [{ key: "free", label: "Not yet allocated", amount: free, color: "var(--ink-4)", kind: "free" as const }] : []),
  ];
  if (!nodes.length) return null;

  const scaleTotal = Math.max(budget.total, committed, 1);
  const H = Math.max(240, nodes.length * 40 + 24);
  const usable = H - 24 - GAP * (nodes.length - 1);
  const k = usable / scaleTotal;
  const minH = 4;

  // Right column positions
  let y = 12;
  const right = nodes.map((n) => {
    const h = Math.max(minH, n.amount * k);
    const r = { ...n, y, h };
    y += h + GAP;
    return r;
  });
  // Left column: one stacked bar, slices without gaps, vertically centred
  const leftTotalH = right.reduce((s, r) => s + r.h, 0);
  let ly = (H - leftTotalH) / 2;
  const flows = right.map((r) => {
    const f = { ...r, ly };
    ly += r.h;
    return f;
  });
  // Labels never overlap: each sits at its node's centre, pushed down if the one above is too close.
  let prevLabel = -Infinity;
  const labelY = right.map((r) => {
    const want = Math.max(r.y + r.h / 2, prevLabel + 36);
    prevLabel = want;
    return want;
  });
  const svgH = Math.max(H, prevLabel + 26);
  const over = committed - budget.total;
  const summary = `${formatMoney(budget.total, budget.currency)} budget flows into ${lines.length} categories${budget.reserve > 0 ? ` and a ${formatMoney(budget.reserve, budget.currency)} reserve` : ""}${over > 0 ? `, ${formatMoney(over, budget.currency)} over budget` : ""}.`;

  return (
    <div className="card animate-enter p-5 sm:p-6" style={{ animationDelay: "140ms" }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="h2">Where the money goes</h3>
          <p className="mt-1 text-[13px] text-ink-3">Every rupee from the budget into its category. The reserve is your safety net.</p>
        </div>
        {over > 0 ? (
          <span className="chip chip-bad font-mono tabular-nums">Over by {formatMoney(over, budget.currency)}</span>
        ) : (
          <span className="chip chip-ok">Adds up</span>
        )}
      </div>

      <div className="mt-4 overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${svgH}`}
          className="budget-flow block h-auto w-full min-w-[520px]"
          role="img"
          aria-label={summary}
          onMouseLeave={() => setHover(null)}
        >
          <defs>
            <pattern id={`${uid}-hatch`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <rect width="7" height="7" fill="var(--brand)" opacity="0.16" />
              <line x1="0" y1="0" x2="0" y2="7" stroke="var(--brand)" strokeWidth="2.5" opacity="0.55" />
            </pattern>
            {flows.map((f) => (
              <linearGradient key={f.key} id={`${uid}-g-${f.key}`} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor="var(--ink-3)" stopOpacity="0.18" />
                <stop offset="100%" stopColor={f.color} stopOpacity={f.kind === "free" ? 0.18 : 0.42} />
              </linearGradient>
            ))}
          </defs>

          {/* Source bar */}
          <rect x={LEFT_X} y={(H - leftTotalH) / 2} width={LEFT_W} height={leftTotalH} rx="3" fill="var(--ink)" className="flow-source" />
          <text x={LEFT_X - 10} y={H / 2 - 6} textAnchor="end" className="flow-label-strong">
            Budget
          </text>
          <text x={LEFT_X - 10} y={H / 2 + 12} textAnchor="end" className="flow-amount">
            {formatMoney(budget.total, budget.currency)}
          </text>

          {/* Ribbons */}
          {flows.map((f, i) => {
            const x0 = LEFT_X + LEFT_W;
            const x1 = RIGHT_X;
            const cx = (x0 + x1) / 2;
            const d = `M${x0},${f.ly} C${cx},${f.ly} ${cx},${f.y} ${x1},${f.y} L${x1},${f.y + f.h} C${cx},${f.y + f.h} ${cx},${f.ly + f.h} ${x0},${f.ly + f.h} Z`;
            const mid = `M${x0},${f.ly + f.h / 2} C${cx},${f.ly + f.h / 2} ${cx},${f.y + f.h / 2} ${x1},${f.y + f.h / 2}`;
            const dim = hover !== null && hover !== f.key;
            return (
              <g
                key={f.key}
                className="flow-ribbon"
                style={{ animationDelay: `${120 + i * 70}ms`, opacity: dim ? 0.25 : undefined }}
                onMouseEnter={() => setHover(f.key)}
              >
                <path d={d} fill={f.kind === "reserve" ? `url(#${uid}-hatch)` : `url(#${uid}-g-${f.key})`} />
                {f.kind !== "free" && f.h >= 6 ? (
                  <path d={mid} fill="none" stroke={f.color} strokeWidth="1.5" strokeOpacity="0.55" strokeDasharray="2 10" className="flow-current" />
                ) : null}
              </g>
            );
          })}

          {/* Category nodes + labels */}
          {right.map((r, i) => {
            const pct = budget.total > 0 ? (r.amount / budget.total) * 100 : 0;
            const cy = labelY[i];
            const nodeMid = r.y + r.h / 2;
            const dim = hover !== null && hover !== r.key;
            return (
              <g
                key={r.key}
                className="flow-node"
                style={{ animationDelay: `${260 + i * 70}ms`, opacity: dim ? 0.35 : undefined }}
                onMouseEnter={() => setHover(r.key)}
              >
                <rect
                  x={RIGHT_X}
                  y={r.y}
                  width={RIGHT_W}
                  height={r.h}
                  rx="3"
                  fill={r.kind === "reserve" ? "var(--brand)" : r.color}
                  strokeDasharray={r.kind === "free" ? "3 3" : undefined}
                />
                {Math.abs(cy - nodeMid) > 3 ? (
                  <path
                    d={`M${RIGHT_X + RIGHT_W + 2},${nodeMid} C${RIGHT_X + RIGHT_W + 8},${nodeMid} ${RIGHT_X + RIGHT_W + 4},${cy - 6} ${RIGHT_X + RIGHT_W + 10},${cy - 6}`}
                    fill="none"
                    stroke="var(--line-strong)"
                    strokeWidth="1"
                  />
                ) : null}
                <text x={RIGHT_X + RIGHT_W + 14} y={cy - 2} className={r.kind === "reserve" ? "flow-label-brand" : "flow-label"}>
                  {r.label}
                </text>
                <text x={RIGHT_X + RIGHT_W + 14} y={cy + 14} className="flow-amount">
                  {formatMoney(r.amount, budget.currency)} · {formatPercent(pct)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
