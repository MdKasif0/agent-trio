import type { BudgetPlan } from "@/lib/types";

const CATEGORY_COLORS = [
  { bar: "bg-violet-400", dot: "bg-violet-400", stroke: "stroke-violet-400" },
  { bar: "bg-amber-400", dot: "bg-amber-400", stroke: "stroke-amber-400" },
  { bar: "bg-emerald-400", dot: "bg-emerald-400", stroke: "stroke-emerald-400" },
  { bar: "bg-sky-400", dot: "bg-sky-400", stroke: "stroke-sky-400" },
  { bar: "bg-rose-400", dot: "bg-rose-400", stroke: "stroke-rose-400" },
  { bar: "bg-cyan-400", dot: "bg-cyan-400", stroke: "stroke-cyan-400" },
  { bar: "bg-fuchsia-400", dot: "bg-fuchsia-400", stroke: "stroke-fuchsia-400" },
  { bar: "bg-lime-400", dot: "bg-lime-400", stroke: "stroke-lime-400" },
  { bar: "bg-orange-400", dot: "bg-orange-400", stroke: "stroke-orange-400" },
  { bar: "bg-indigo-400", dot: "bg-indigo-400", stroke: "stroke-indigo-400" },
] as const;

const DONUT_SIZE = 180;
const DONUT_CENTER = DONUT_SIZE / 2;
const DONUT_RADIUS = 70;
const DONUT_STROKE_WIDTH = 18;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

const RESERVE_STRIPE_STYLE = {
  backgroundColor: "rgb(71 85 105)",
  backgroundImage:
    "repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.28) 0px, rgba(255, 255, 255, 0.28) 5px, transparent 5px, transparent 10px)",
} as const;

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
    label: string;
    amount: number;
    percent: number;
    strokeClass: string;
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
      label: line.category,
      amount: line.amount,
      percent: line.percent,
      strokeClass: color.stroke,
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
      label: "Reserve",
      amount: budget.reserve,
      percent: reservePercent,
      strokeClass: "stroke-slate-500",
      arcLength,
      offset: runningOffset,
    });
  }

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
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Total budget
          </p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-100 sm:text-2xl">
            {formatMoney(budget.total, budget.currency)}
          </p>
          <span
            className={`mt-2 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
              isOverBudget
                ? "border-rose-400/30 bg-rose-400/15 text-rose-300"
                : "border-emerald-400/30 bg-emerald-400/15 text-emerald-300"
            }`}
          >
            {isOverBudget
              ? `Over by ${formatMoney(difference, budget.currency)}`
              : `Under by ${formatMoney(unallocated, budget.currency)}`}
          </span>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Allocated
          </p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-amber-400 sm:text-2xl">
            {formatMoney(allocated, budget.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {`${budget.lines.length} ${budget.lines.length === 1 ? "category" : "categories"}`}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Reserve
          </p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-violet-400 sm:text-2xl">
            {formatMoney(budget.reserve, budget.currency)}
          </p>
          <p className="mt-1 font-mono text-xs text-slate-400">
            {`${formatPercent(reservePercent)} contingency`}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Cost per guest
          </p>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-100 sm:text-2xl">
            {costPerGuest !== null ? formatMoney(costPerGuest, budget.currency) : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {budgetPerGuest !== null
              ? `${guests} guests · ${formatMoney(budgetPerGuest, budget.currency)} cap`
              : "No guests specified"}
          </p>
        </div>
      </div>

      {isOverBudget ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/30 bg-rose-400/10 px-5 py-3.5 text-sm font-medium text-rose-300"
        >
          {`Over budget by ${formatMoney(difference, budget.currency)}`}
        </div>
      ) : (
        <div
          role="status"
          className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-5 py-3.5 text-sm font-medium text-emerald-300"
        >
          {`Within budget, ${formatMoney(unallocated, budget.currency)} unallocated`}
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <div className="flex shrink-0 justify-center">
            <div className="relative h-48 w-48">
              <svg
                viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}
                role="img"
                aria-label={donutAriaLabel}
                className="h-full w-full"
              >
                <g transform={`rotate(-90 ${DONUT_CENTER} ${DONUT_CENTER})`}>
                  <circle
                    cx={DONUT_CENTER}
                    cy={DONUT_CENTER}
                    r={DONUT_RADIUS}
                    fill="none"
                    strokeWidth={DONUT_STROKE_WIDTH}
                    className="stroke-white/10"
                  />
                  {donutSlices.map((slice) => (
                    <circle
                      key={`donut-${slice.key}`}
                      cx={DONUT_CENTER}
                      cy={DONUT_CENTER}
                      r={DONUT_RADIUS}
                      fill="none"
                      strokeWidth={DONUT_STROKE_WIDTH}
                      strokeLinecap="butt"
                      strokeDasharray={`${slice.arcLength.toFixed(2)} ${DONUT_CIRCUMFERENCE.toFixed(2)}`}
                      strokeDashoffset={(-slice.offset).toFixed(2)}
                      className={slice.strokeClass}
                    >
                      <title>
                        {`${slice.label}: ${formatMoney(slice.amount, budget.currency)} (${formatPercent(slice.percent)})`}
                      </title>
                    </circle>
                  ))}
                </g>
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Total planned
                </span>
                <span className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-100 sm:text-lg">
                  {formatMoney(totalCommitted, budget.currency)}
                </span>
                <span className="mt-0.5 font-mono text-xs tabular-nums text-slate-400">
                  {`of ${formatMoney(budget.total, budget.currency)}`}
                </span>
              </div>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">Allocation overview</h3>
              <span className="font-mono text-xs tabular-nums text-slate-400">
                {`${formatMoney(totalCommitted, budget.currency)} / ${formatMoney(budget.total, budget.currency)}`}
              </span>
            </div>

            <div
              role="img"
              aria-label={`Stacked budget bar showing ${formatMoney(allocated, budget.currency)} allocated across ${budget.lines.length} categories and ${formatMoney(budget.reserve, budget.currency)} in reserve`}
              className="mt-4 flex h-5 w-full overflow-hidden rounded-full bg-white/10"
            >
              {budget.lines.map((line, index) => {
                if (line.amount <= 0) return null;
                const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
                const widthPct = Math.max(0, (line.amount / barScale) * 100);
                return (
                  <div
                    key={`${line.id}-${index}`}
                    className={`${color.bar} h-full shrink-0 border-r border-slate-950/30 last:border-r-0`}
                    style={{ width: `${widthPct}%` }}
                    title={`${line.category}: ${formatMoney(line.amount, budget.currency)} (${formatPercent(line.percent)})`}
                  />
                );
              })}

              {budget.reserve > 0 ? (
                <div
                  className="h-full shrink-0"
                  style={{
                    width: `${Math.max(0, (budget.reserve / barScale) * 100)}%`,
                    ...RESERVE_STRIPE_STYLE,
                  }}
                  title={`Reserve: ${formatMoney(budget.reserve, budget.currency)} (${formatPercent(reservePercent)})`}
                />
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-300">
              {budget.lines.map((line, index) => {
                const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
                return (
                  <span key={`legend-${line.id}-${index}`} className="inline-flex items-center gap-1.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${color.dot}`} aria-hidden="true" />
                    <span>{line.category}</span>
                    <span className="font-mono text-slate-400">{formatPercent(line.percent)}</span>
                  </span>
                );
              })}

              {budget.reserve > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={RESERVE_STRIPE_STYLE}
                    aria-hidden="true"
                  />
                  <span>Reserve</span>
                  <span className="font-mono text-slate-400">{formatPercent(reservePercent)}</span>
                </span>
              ) : null}

              {unallocated > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" aria-hidden="true" />
                  <span>Unallocated</span>
                  <span className="font-mono text-slate-400">
                    {formatMoney(unallocated, budget.currency)}
                  </span>
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
        <h3 className="text-sm font-semibold text-slate-100">Category breakdown</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs font-medium uppercase tracking-wider text-slate-400">
                <th scope="col" className="pb-3 pr-4">
                  Category
                </th>
                <th scope="col" className="pb-3 pr-4 text-right">
                  Amount
                </th>
                <th scope="col" className="pb-3 pr-4">
                  Percent
                </th>
                <th scope="col" className="pb-3">
                  Notes
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/10">
              {budget.lines.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-sm text-slate-400">
                    No budget lines added yet.
                  </td>
                </tr>
              ) : (
                budget.lines.map((line, index) => {
                  const color = CATEGORY_COLORS[index % CATEGORY_COLORS.length];
                  const barWidth = Math.min(100, Math.max(0, line.percent));
                  return (
                    <tr
                      key={`${line.id}-${index}`}
                      className={`align-top ${flagged.has(line.id) ? "bg-rose-500/10 ring-1 ring-inset ring-rose-400/40" : ""}`}
                    >
                      <td className="py-3.5 pr-4 font-medium text-slate-100">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${color.dot}`}
                            aria-hidden="true"
                          />
                          <span>{line.category}</span>
                          {flagged.has(line.id) && (
                            <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-300">
                              Flagged
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 text-right font-mono whitespace-nowrap tabular-nums text-slate-100">
                        {formatMoney(line.amount, budget.currency)}
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-white/10 sm:w-28">
                            <div
                              className={`h-full rounded-full ${color.bar}`}
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                          <span className="w-12 font-mono text-xs tabular-nums text-slate-300">
                            {formatPercent(line.percent)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 text-slate-400">{line.notes || "—"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>

            <tfoot>
              <tr className="border-t border-white/15 align-top">
                <td className="pt-3.5 pr-4 font-medium text-slate-200">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={RESERVE_STRIPE_STYLE}
                      aria-hidden="true"
                    />
                    <span>Reserve</span>
                  </div>
                </td>
                <td className="pt-3.5 pr-4 text-right font-mono whitespace-nowrap tabular-nums text-slate-200">
                  {formatMoney(budget.reserve, budget.currency)}
                </td>
                <td className="pt-3.5 pr-4">
                  <div className="flex items-center gap-2.5">
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-white/10 sm:w-28">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(0, reservePercent))}%`,
                          ...RESERVE_STRIPE_STYLE,
                        }}
                      />
                    </div>
                    <span className="w-12 font-mono text-xs tabular-nums text-slate-300">
                      {formatPercent(reservePercent)}
                    </span>
                  </div>
                </td>
                <td className="pt-3.5 text-slate-400">Contingency kept aside</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}
