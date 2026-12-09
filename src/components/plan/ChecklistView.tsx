"use client";

import { useId, useState } from "react";
import type { ChecklistItem } from "@/lib/types";

type FilterMode = "all" | "high" | "week";

const PRIORITY_STYLES: Record<
  ChecklistItem["priority"],
  { label: string; weight: number; className: string }
> = {
  high: {
    label: "High",
    weight: 0,
    className: "border-rose-400/30 bg-rose-400/15 text-rose-300",
  },
  medium: {
    label: "Medium",
    weight: 1,
    className: "border-amber-400/30 bg-amber-400/15 text-amber-300",
  },
  low: {
    label: "Low",
    weight: 2,
    className: "border-slate-400/30 bg-slate-400/15 text-slate-300",
  },
};

function formatDueLabel(dueDaysBefore: number, dueDate?: string): string {
  const relative =
    dueDaysBefore === 0
      ? "Event day"
      : `${dueDaysBefore} ${dueDaysBefore === 1 ? "day" : "days"} before`;
  return dueDate ? `${relative} · ${dueDate}` : relative;
}

function compareChecklistItems(a: ChecklistItem, b: ChecklistItem): number {
  if (a.dueDaysBefore !== b.dueDaysBefore) {
    return b.dueDaysBefore - a.dueDaysBefore;
  }
  const priorityDiff =
    PRIORITY_STYLES[a.priority].weight - PRIORITY_STYLES[b.priority].weight;
  if (priorityDiff !== 0) return priorityDiff;
  return a.task.localeCompare(b.task);
}

/** Interactive checklist grouped by category and sorted earliest-work-first with progress tracking. */
export default function ChecklistView({ items }: { items: ChecklistItem[] }) {
  const [doneIds, setDoneIds] = useState<Set<string>>(() => new Set());
  const [filter, setFilter] = useState<FilterMode>("all");
  const baseId = useId();

  const totalCount = items.length;
  const doneCount = items.filter((item) => doneIds.has(item.id)).length;
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const highCount = items.filter((item) => item.priority === "high").length;
  const weekCount = items.filter((item) => item.dueDaysBefore <= 7).length;

  const filteredItems = items.filter((item) => {
    if (filter === "high") return item.priority === "high";
    if (filter === "week") return item.dueDaysBefore <= 7;
    return true;
  });

  const groupedMap = new Map<string, ChecklistItem[]>();
  for (const item of filteredItems) {
    const category = item.category.trim() || "General";
    const bucket = groupedMap.get(category);
    if (bucket) {
      bucket.push(item);
    } else {
      groupedMap.set(category, [item]);
    }
  }

  const groups = Array.from(groupedMap.entries())
    .map(([category, groupItems]) => {
      const sorted = [...groupItems].sort(compareChecklistItems);
      const earliestDue = sorted[0]?.dueDaysBefore ?? 0;
      return { category, items: sorted, earliestDue };
    })
    .sort((a, b) => {
      if (a.earliestDue !== b.earliestDue) return b.earliestDue - a.earliestDue;
      return a.category.localeCompare(b.category);
    });

  function toggleItem(id: string) {
    setDoneIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const filterButtons: ReadonlyArray<{ id: FilterMode; label: string; count: number }> = [
    { id: "all", label: "All", count: totalCount },
    { id: "high", label: "High priority", count: highCount },
    { id: "week", label: "Due this week", count: weekCount },
  ];

  return (
    <section aria-labelledby="checklist-heading" className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="checklist-heading" className="text-lg font-semibold text-slate-100">
              Checklist
            </h2>
            <p className="mt-0.5 text-sm text-slate-300">
              {`${doneCount} of ${totalCount} done`}
            </p>
          </div>
          <span className="font-mono text-sm font-semibold tabular-nums text-emerald-400">
            {`${progressPct}%`}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Checklist completion"
          aria-valuemin={0}
          aria-valuemax={totalCount}
          aria-valuenow={doneCount}
          className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/10"
        >
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div
          role="group"
          aria-label="Filter checklist items"
          className="mt-4 flex flex-wrap gap-2"
        >
          {filterButtons.map((btn) => {
            const isActive = filter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setFilter(btn.id)}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                  isActive
                    ? "border-amber-400/40 bg-amber-400/15 text-amber-300"
                    : "border-white/10 bg-white/5 text-slate-300 hover:border-white/20 hover:bg-white/10"
                }`}
              >
                <span>{btn.label}</span>
                <span className="font-mono text-[11px] opacity-80">{btn.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {totalCount === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-400">
          No checklist items yet.
        </div>
      ) : groups.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-400">
          <span>No tasks match the selected filter.</span>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10"
          >
            Show all
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const groupDone = group.items.filter((item) => doneIds.has(item.id)).length;
            return (
              <div
                key={group.category}
                className="rounded-2xl border border-white/10 bg-white/5 p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-amber-400">
                    {group.category}
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-slate-400">
                    {`${groupDone}/${group.items.length}`}
                  </span>
                </div>

                <ul className="mt-3 divide-y divide-white/10">
                  {group.items.map((item, index) => {
                    const isDone = doneIds.has(item.id);
                    const checkboxId = `${baseId}-${item.id}-${index}`;
                    const priorityStyle = PRIORITY_STYLES[item.priority];

                    return (
                      <li key={`${item.id}-${index}`} className="py-3 first:pt-1 last:pb-0">
                        <div className="flex items-start gap-3">
                          <input
                            id={checkboxId}
                            type="checkbox"
                            checked={isDone}
                            onChange={() => toggleItem(item.id)}
                            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-white/25 bg-white/5 accent-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                          />
                          <label
                            htmlFor={checkboxId}
                            className="flex flex-1 cursor-pointer flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <span
                              className={`text-sm font-medium ${
                                isDone ? "text-slate-400 line-through" : "text-slate-100"
                              }`}
                            >
                              {item.task}
                            </span>

                            <span className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-slate-300">
                                {formatDueLabel(item.dueDaysBefore, item.dueDate)}
                              </span>

                              {item.owner ? (
                                <span className="rounded-full border border-violet-400/25 bg-violet-400/10 px-2.5 py-0.5 text-violet-300">
                                  {item.owner}
                                </span>
                              ) : null}

                              <span
                                className={`rounded-full border px-2.5 py-0.5 font-medium ${priorityStyle.className}`}
                              >
                                {priorityStyle.label}
                              </span>
                            </span>
                          </label>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
