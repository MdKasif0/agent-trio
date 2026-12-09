"use client";

import { useEffect, useId, useState, type CSSProperties } from "react";
import type { BudgetPlan } from "@/lib/types";

type HoveredSlice = number | "reserve" | null;

const CATEGORY_COLORS = [
  { bar: "bg-mm", dot: "bg-mm", stroke: "var(--mm)" },
  { bar: "bg-wh", dot: "bg-wh", stroke: "var(--wh)" },
  { bar: "bg-ok", dot: "bg-ok", stroke: "var(--ok)" },
  { bar: "bg-ink-2", dot: "bg-ink-2", stroke: "var(--ink-2)" },
  { bar: "bg-da", dot: "bg-da", stroke: "var(--da)" },
  { bar: "bg-ink-3", dot: "bg-ink-3", stroke: "var(--ink-3)" },
  { bar: "bg-warn", dot: "bg-warn", stroke: "var(--warn)" },
] as const;

const DONUT_SIZE = 180;
const DONUT_CENTER = DONUT_SIZE / 2;
const DONUT_RADIUS = 70;
const DONUT_STROKE_WIDTH = 18;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

const RESERVE_STRIPE_STYLE: CSSProperties = {
  backgroundColor: "var(--line)",
  backgroundImage:
    "repeating-linear-gradient(-45deg, color-mix(in srgb, var(--ink-3) 40%, transparent) 0px, color-mix(in srgb, var(--ink-3) 40%, transparent) 4px, transparent 4px, transparent 8px)",
};

const DONUT_SLICE_TRANSITION =
  "stroke-dasharray 700ms var(--ease-out), stroke-dashoffset 700ms var(--ease-out), stroke-width 180ms var(--ease-out), opacity 150ms var(--ease-out)";

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString("en-IN")}`;
  }
}

function formatPercent(percent: number): string {
  if (!Number.isFinite(percent)) return "0%";
  const rounded = Math.round(percent * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

/** Event budget breakdown with KPI summary cards, SVG donut chart, stacked allocation bar, and line-item table. */
export default function BudgetView({
  budget,
  guests,
  flaggedIds = [],
}: {
  budget: BudgetPlan;
  guests: number;
  /** Budget line ids the Devil's Advocate flagged; highlighted in the table. */
  flaggedIds?: string[];
}) {
  const [hoveredIndex, setHoveredIndex] = useState<HoveredSlice>(null);
  const [mounted, setMounted] = useState(false);
  const rawId = useId();
  const reservePatternId = `budget-reserve-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    let innerId = 0;
    const outerId = requestAnimationFrame(() => {
      innerId = requestAnimationFrame(() => setMounted(true));
    });
    return () => {
      cancelAnimationFrame(outerId);
      cancelAnimationFrame(innerId);
    };
  }, []);

  const flagged = new Set(flaggedIds);
  const allocated = budget.lines.reduce((sum, line) => sum + line.amount, 0);
  const totalCommitted = allocated + budget.reserve;
  const difference = totalCommitted - budget.total;
  const isOverBudget = difference > 0;
  const unallocated = Math.max(0, budget.total - totalCommitted);

  const costPerGuest = guests > 0 ? allocated / guests : null;
  const budgetPerGuest = guests > 0 ? budget.total / guests : null;
  const barScale = Math.max(budget.total, totalCommitted, 1);
  const reservePercent = budget.total > 0 ? (budget.reserve / budget.total) * 100 : 0;

  const donutSlices: Array<{
    key: string;
    hoverKey: Exclude<HoveredSlice, null>;
    label: string;
    amount: number;
    percent: number;
    stroke: string;
    arcLength: number;
    offset: number;
  }> = [];
  let runningOffset = 0;

  budget.lines.forEach((line, index) => {
    if (!Number.isFinite(line.amount) || line.amount <= 0) return;
    const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
    const fraction = line.amount / barScale;
    const arcLength =
      fraction >= 0.9999 ? DONUT_CIRCUMFERENCE + 1 : fraction * DONUT_CIRCUMFERENCE;
    donutSlices.push({
      key: `${line.id}-${index}`,
      hoverKey: index,
      label: line.category,
      amount: line.amount,
      percent: line.percent,
      stroke: color.stroke,
      arcLength,
      offset: runningOffset,
    });
    runningOffset += fraction * DONUT_CIRCUMFERENCE;
  });

  if (Number.isFinite(budget.reserve) && budget.reserve > 0) {
    const fraction = budget.reserve / barScale;
    const arcLength =
      fraction >= 0.9999 ? DONUT_CIRCUMFERENCE + 1 : fraction * DONUT_CIRCUMFERENCE;
    donutSlices.push({
      key: "reserve",
      hoverKey: "reserve",
      label: "Reserve",
      amount: budget.reserve,
      percent: reservePercent,
      stroke: `url(#${reservePatternId})`,
      arcLength,
      offset: runningOffset,
    });
  }

  const hoveredSlice =
    hoveredIndex === null
      ? null
      : hoveredIndex === "reserve"
        ? {
            label: "Reserve",
            amount: budget.reserve,
            percent: reservePercent,
          }
        : budget.lines[hoveredIndex]
          ? {
              label: budget.lines[hoveredIndex].category,
              amount: budget.lines[hoveredIndex].amount,
              percent: budget.lines[hoveredIndex].percent,
            }
          : null;

  const splitParts = donutSlices.map(
    (slice) =>
      `${slice.label} ${formatMoney(slice.amount, budget.currency)} (${formatPercent(slice.percent)})`,
  );
  if (unallocated > 0) {
    splitParts.push(`Unallocated ${formatMoney(unallocated, budget.currency)}`);
  }
  const donutAriaLabel =
    splitParts.length > 0
      ? `Budget split donut chart: ${splitParts.join(", ")}. Total planned ${formatMoney(totalCommitted, budget.currency)} of ${formatMoney(budget.total, budget.currency)}.`
      : `Budget split donut chart: no allocations yet. Total planned ${formatMoney(totalCommitted, budget.currency)} of ${formatMoney(budget.total, budget.currency)}.`;

  return (
    <section aria-labelledby="budget-heading" className="space-y-4">
      <h2 id="budget-heading" className="sr-only">
        Budget breakdown
      </h2>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          className="card animate-enter p-5 sm:p-6"
          style={{ animationDelay: "0ms" }}
        >
          <p className="eyebrow">Total budget</p>
          <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-ink sm:text-2xl">
            {formatMoney(budget.total, budget.currency)}
          </p>
          <span
            className={`chip mt-2.5 animate-pop font-mono tabular-nums ${
              isOverBudget ? "chip-bad" : "chip-ok"
            }`}
          >
            {isOverBudget
              ? `Over by ${formatMoney(difference, budget.currency)}`
              : `Under by ${formatMoney(unallocated, budget.currency)}`}
          </span>
        </div>

        <div
          className="card animate-enter p-5 sm:p-6"
          style={{ animationDelay: "35ms" }}
        >
          <p className="eyebrow">Allocated</p>
          <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-ink sm:text-2xl">
            {formatMoney(allocated, budget.currency)}
          </p>
          <p className="mt-2 text-[13px] text-ink-3">
            <span className="font-mono tabular-nums">{budget.lines.length}</span>{" "}
            {budget.lines.length === 1 ? "category" : "categories"}
          </p>
        </div>

        <div
          className="card animate-enter p-5 sm:p-6"
          style={{ animationDelay: "70ms" }}
        >
          <p className="eyebrow">Reserve</p>
          <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-ink sm:text-2xl">
            {formatMoney(budget.reserve, budget.currency)}
          </p>
          <p className="mt-2 font-mono text-[13px] tabular-nums text-ink-3">
            {`${formatPercent(reservePercent)} contingency`}
          </p>
        </div>

        <div
          className="card animate-enter p-5 sm:p-6"
          style={{ animationDelay: "105ms" }}
        >
          <p className="eyebrow">Cost per guest</p>
          <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-ink sm:text-2xl">
            {costPerGuest !== null ? formatMoney(costPerGuest, budget.currency) : "—"}
          </p>
          <p className="mt-2 text-[13px] text-ink-3">
            {budgetPerGuest !== null ? (
              <>
                <span className="font-mono tabular-nums">{guests.toLocaleString("en-IN")}</span>{" "}
                {"guests · "}
                <span className="font-mono tabular-nums">
                  {formatMoney(budgetPerGuest, budget.currency)}
                </span>{" "}
                cap
              </>
            ) : (
              "No guests specified"
            )}
          </p>
        </div>
      </div>

      {isOverBudget ? (
        <div
          role="alert"
          className="flex animate-enter items-center gap-2.5 rounded-2xl border border-bad/35 bg-bad-soft px-5 py-3.5 text-[14px] font-medium text-bad shadow-card"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-bad" aria-hidden="true" />
          <span className="font-mono tabular-nums">
            {`Over budget by ${formatMoney(difference, budget.currency)}`}
          </span>
        </div>
      ) : (
        <div
          role="status"
          className="flex animate-enter items-center gap-2.5 rounded-2xl border border-ok/30 bg-ok-soft px-5 py-3.5 text-[14px] font-medium text-ok shadow-card"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-ok" aria-hidden="true" />
          <span>
            {"Within budget, "}
            <span className="font-mono tabular-nums">
              {formatMoney(unallocated, budget.currency)}
            </span>
            {" unallocated"}
          </span>
        </div>
      )}

      <div className="card animate-enter p-5 sm:p-6" style={{ animationDelay: "140ms" }}>
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <div className="flex shrink-0 justify-center">
            <div className="relative h-48 w-48">
              <svg
                viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}
                role="img"
                aria-label={donutAriaLabel}
                onMouseLeave={() => setHoveredIndex(null)}
                className="h-full w-full"
              >
                <defs>
                  <pattern
                    id={reservePatternId}
                    width="8"
                    height="8"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <rect width="8" height="8" fill="var(--line)" />
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="8"
                      stroke="var(--ink-3)"
                      strokeWidth="3"
                      strokeOpacity="0.55"
                    />
                  </pattern>
                </defs>
                <g transform={`rotate(-90 ${DONUT_CENTER} ${DONUT_CENTER})`}>
                  <circle
                    cx={DONUT_CENTER}
                    cy={DONUT_CENTER}
                    r={DONUT_RADIUS}
                    fill="none"
                    stroke="var(--sunken)"
                    strokeWidth={DONUT_STROKE_WIDTH}
                  />
                  {donutSlices.map((slice) => {
                    const isHovered = hoveredIndex === slice.hoverKey;
                    const isDimmed = hoveredIndex !== null && !isHovered;
                    const dashLength = mounted ? slice.arcLength : 0;

                    return (
                      <circle
                        key={`donut-${slice.key}`}
                        cx={DONUT_CENTER}
                        cy={DONUT_CENTER}
                        r={DONUT_RADIUS}
                        fill="none"
                        stroke={slice.stroke}
                        strokeWidth={isHovered ? DONUT_STROKE_WIDTH + 4 : DONUT_STROKE_WIDTH}
                        strokeLinecap="butt"
                        strokeDasharray={`${dashLength.toFixed(2)} ${DONUT_CIRCUMFERENCE.toFixed(2)}`}
                        strokeDashoffset={(-slice.offset).toFixed(2)}
                        opacity={isDimmed ? 0.3 : 1}
                        style={{ transition: DONUT_SLICE_TRANSITION }}
                        onMouseEnter={() => setHoveredIndex(slice.hoverKey)}
                        onMouseLeave={() => setHoveredIndex(null)}
                        className="cursor-pointer"
                      >
                        <title>
                          {`${slice.label}: ${formatMoney(slice.amount, budget.currency)} (${formatPercent(slice.percent)})`}
                        </title>
                      </circle>
                    );
                  })}
                </g>
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                <span className="eyebrow max-w-[104px] truncate">
                  {hoveredSlice ? hoveredSlice.label : "Total planned"}
                </span>
                <span className="mt-1 font-mono text-base font-semibold tabular-nums text-ink sm:text-lg">
                  {hoveredSlice
                    ? formatMoney(hoveredSlice.amount, budget.currency)
                    : formatMoney(totalCommitted, budget.currency)}
                </span>
                <span className="mt-0.5 font-mono text-[12px] tabular-nums text-ink-3">
                  {hoveredSlice
                    ? formatPercent(hoveredSlice.percent)
                    : `of ${formatMoney(budget.total, budget.currency)}`}
                </span>
              </div>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="h2">Allocation overview</h3>
              <span className="font-mono text-[13px] tabular-nums text-ink-3">
                {`${formatMoney(totalCommitted, budget.currency)} / ${formatMoney(budget.total, budget.currency)}`}
              </span>
            </div>

            <div
              role="img"
              aria-label={`Stacked budget bar showing ${formatMoney(allocated, budget.currency)} allocated across ${budget.lines.length} categories and ${formatMoney(budget.reserve, budget.currency)} in reserve`}
              onMouseLeave={() => setHoveredIndex(null)}
              className="mt-4 flex h-4 w-full overflow-hidden rounded-full bg-sunken ring-1 ring-inset ring-line"
            >
              {budget.lines.map((line, index) => {
                if (line.amount <= 0) return null;
                const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
                const widthPct = Math.max(0, (line.amount / barScale) * 100);
                const isHovered = hoveredIndex === index;
                const isDimmed = hoveredIndex !== null && !isHovered;
                return (
                  <div
                    key={`${line.id}-${index}`}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    className={`${color.bar} h-full shrink-0 cursor-pointer border-r border-surface transition-[width,opacity] duration-700 ease-out last:border-r-0 ${
                      isDimmed ? "opacity-35" : "opacity-100"
                    }`}
                    style={{ width: mounted ? `${widthPct}%` : "0%" }}
                    title={`${line.category}: ${formatMoney(line.amount, budget.currency)} (${formatPercent(line.percent)})`}
                  />
                );
              })}

              {budget.reserve > 0 ? (
                <div
                  onMouseEnter={() => setHoveredIndex("reserve")}
                  onMouseLeave={() => setHoveredIndex(null)}
                  className={`h-full shrink-0 cursor-pointer transition-[width,opacity] duration-700 ease-out ${
                    hoveredIndex !== null && hoveredIndex !== "reserve" ? "opacity-35" : "opacity-100"
                  }`}
                  style={{
                    width: mounted ? `${Math.max(0, (budget.reserve / barScale) * 100)}%` : "0%",
                    ...RESERVE_STRIPE_STYLE,
                  }}
                  title={`Reserve: ${formatMoney(budget.reserve, budget.currency)} (${formatPercent(reservePercent)})`}
                />
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5 text-[13px] text-ink-2">
              {budget.lines.map((line, index) => {
                const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
                const isHovered = hoveredIndex === index;
                const isDimmed = hoveredIndex !== null && !isHovered;
                return (
                  <span
                    key={`legend-${line.id}-${index}`}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 transition-[background-color,opacity] duration-150 ${
                      isHovered ? "bg-raised text-ink ring-1 ring-inset ring-line" : ""
                    } ${isDimmed ? "opacity-45" : "opacity-100"}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${color.dot}`} aria-hidden="true" />
                    <span>{line.category}</span>
                    <span className="font-mono text-[12px] tabular-nums text-ink-3">
                      {formatPercent(line.percent)}
                    </span>
                  </span>
                );
              })}

              {budget.reserve > 0 ? (
                <span
                  onMouseEnter={() => setHoveredIndex("reserve")}
                  onMouseLeave={() => setHoveredIndex(null)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 transition-[background-color,opacity] duration-150 ${
                    hoveredIndex === "reserve" ? "bg-raised text-ink ring-1 ring-inset ring-line" : ""
                  } ${
                    hoveredIndex !== null && hoveredIndex !== "reserve" ? "opacity-45" : "opacity-100"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-sm ring-1 ring-inset ring-line-strong"
                    style={RESERVE_STRIPE_STYLE}
                    aria-hidden="true"
                  />
                  <span>Reserve</span>
                  <span className="font-mono text-[12px] tabular-nums text-ink-3">
                    {formatPercent(reservePercent)}
                  </span>
                </span>
              ) : null}

              {unallocated > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-ink-3">
                  <span
                    className="h-2 w-2 rounded-full bg-sunken ring-1 ring-inset ring-line-strong"
                    aria-hidden="true"
                  />
                  <span>Unallocated</span>
                  <span className="font-mono text-[12px] tabular-nums text-ink-3">
                    {formatMoney(unallocated, budget.currency)}
                  </span>
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="card animate-enter p-5 sm:p-6" style={{ animationDelay: "175ms" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="h2">Category breakdown</h3>
          <span className="text-[13px] text-ink-3">
            <span className="font-mono tabular-nums">{budget.lines.length}</span>{" "}
            {budget.lines.length === 1 ? "line item" : "line items"}
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-line bg-raised text-ink-3">
                <th scope="col" className="eyebrow rounded-l-lg py-2.5 pl-3 pr-4">
                  Category
                </th>
                <th scope="col" className="eyebrow py-2.5 pr-4 text-right">
                  Amount
                </th>
                <th scope="col" className="eyebrow py-2.5 pr-4">
                  Percent
                </th>
                <th scope="col" className="eyebrow rounded-r-lg py-2.5 pr-3">
                  Notes
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-line">
              {budget.lines.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[14px] text-ink-3">
                    No budget lines added yet.
                  </td>
                </tr>
              ) : (
                budget.lines.map((line, index) => {
                  const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
                  const barWidth = Math.min(100, Math.max(0, line.percent));
                  const isFlagged = flagged.has(line.id);
                  const isHovered = hoveredIndex === index;
                  const isDimmed = hoveredIndex !== null && !isHovered;

                  return (
                    <tr
                      key={`${line.id}-${index}`}
                      onMouseEnter={() => setHoveredIndex(index)}
                      onMouseLeave={() => setHoveredIndex(null)}
                      className={`align-top transition-[background-color,opacity] duration-150 ${
                        isFlagged
                          ? `animate-flash bg-da-soft ${isHovered ? "ring-1 ring-inset ring-da/40" : ""}`
                          : isHovered
                            ? "bg-raised"
                            : "hover:bg-raised"
                      } ${isDimmed ? "opacity-65" : "opacity-100"}`}
                    >
                      <td className="py-3.5 pl-3 pr-4 font-medium text-ink">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full transition-transform duration-150 ${color.dot} ${
                              isHovered ? "scale-125" : ""
                            }`}
                            aria-hidden="true"
                          />
                          <span>{line.category}</span>
                          {isFlagged ? (
                            <span className="chip chip-da animate-pop">Flagged</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 text-right font-mono font-medium whitespace-nowrap tabular-nums text-ink">
                        {formatMoney(line.amount, budget.currency)}
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-sunken sm:w-28">
                            <div
                              className={`h-full rounded-full ${color.bar} transition-[width] duration-700 ease-out`}
                              style={{ width: mounted ? `${barWidth}%` : "0%" }}
                            />
                          </div>
                          <span className="w-12 text-right font-mono text-[13px] tabular-nums text-ink-2">
                            {formatPercent(line.percent)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 pr-3 text-[14px] text-ink-2">
                        {line.notes ? (
                          line.notes
                        ) : (
                          <span className="text-ink-4">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            <tfoot>
              <tr
                onMouseEnter={() => setHoveredIndex("reserve")}
                onMouseLeave={() => setHoveredIndex(null)}
                className={`border-t border-line-strong align-top transition-[background-color,opacity] duration-150 ${
                  hoveredIndex === "reserve" ? "bg-raised" : "hover:bg-raised"
                } ${
                  hoveredIndex !== null && hoveredIndex !== "reserve" ? "opacity-65" : "opacity-100"
                }`}
              >
                <td className="pt-3.5 pb-1 pl-3 pr-4 font-medium text-ink">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-sm ring-1 ring-inset ring-line-strong transition-transform duration-150 ${
                        hoveredIndex === "reserve" ? "scale-125" : ""
                      }`}
                      style={RESERVE_STRIPE_STYLE}
                      aria-hidden="true"
                    />
                    <span>Reserve</span>
                  </div>
                </td>
                <td className="pt-3.5 pb-1 pr-4 text-right font-mono font-medium whitespace-nowrap tabular-nums text-ink">
                  {formatMoney(budget.reserve, budget.currency)}
                </td>
                <td className="pt-3.5 pb-1 pr-4">
                  <div className="flex items-center gap-2.5">
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-sunken sm:w-28">
                      <div
                        className="h-full rounded-full transition-[width] duration-700 ease-out"
                        style={{
                          width: mounted
                            ? `${Math.min(100, Math.max(0, reservePercent))}%`
                            : "0%",
                          ...RESERVE_STRIPE_STYLE,
                        }}
                      />
                    </div>
                    <span className="w-12 text-right font-mono text-[13px] tabular-nums text-ink-2">
                      {formatPercent(reservePercent)}
                    </span>
                  </div>
                </td>
                <td className="pt-3.5 pb-1 pr-3 text-[13px] text-ink-3">Contingency kept aside</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}
