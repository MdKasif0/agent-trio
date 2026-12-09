"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { ChecklistItem } from "@/lib/types";

type FilterMode = "all" | "high" | "week";
type TimeBucketId = "t30" | "t7" | "t1" | "event";

const TIME_BUCKETS: ReadonlyArray<{ id: TimeBucketId; label: string }> = [
  { id: "t30", label: "T-30+ days" },
  { id: "t7", label: "T-7 to T-29" },
  { id: "t1", label: "T-1 to T-6" },
  { id: "event", label: "Event day" },
];

function getTimeBucketId(dueDaysBefore: number): TimeBucketId {
  if (dueDaysBefore >= 30) return "t30";
  if (dueDaysBefore >= 7) return "t7";
  if (dueDaysBefore >= 1) return "t1";
  return "event";
}

const PRIORITY_STYLES: Record<
  ChecklistItem["priority"],
  { label: string; weight: number; className: string }
> = {
  high: {
    label: "High",
    weight: 0,
    className: "chip chip-da",
  },
  medium: {
    label: "Medium",
    weight: 1,
    className: "chip chip-wh",
  },
  low: {
    label: "Low",
    weight: 2,
    className: "chip chip-neutral",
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

/** Interactive checklist grouped by time bucket and sorted earliest-work-first with progress tracking. */
export default function ChecklistView({ items }: { items: ChecklistItem[] }) {
  const [doneIds, setDoneIds] = useState<Set<string>>(() => new Set());
  const [filter, setFilter] = useState<FilterMode>("all");
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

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

  const bucketMap = new Map<TimeBucketId, ChecklistItem[]>();
  for (const item of filteredItems) {
    const bucketId = getTimeBucketId(item.dueDaysBefore);
    const bucket = bucketMap.get(bucketId);
    if (bucket) {
      bucket.push(item);
    } else {
      bucketMap.set(bucketId, [item]);
    }
  }

  const groups = TIME_BUCKETS.flatMap((bucket) => {
    const bucketItems = bucketMap.get(bucket.id);
    if (!bucketItems || bucketItems.length === 0) return [];
    return [
      {
        id: bucket.id,
        label: bucket.label,
        items: [...bucketItems].sort(compareChecklistItems),
      },
    ];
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

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % filterButtons.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + filterButtons.length) % filterButtons.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = filterButtons.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    setFilter(filterButtons[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  const listPanelId = `${baseId}-checklist-panel`;
  const activeTabId = `${baseId}-tab-${filter}`;

  return (
    <section aria-labelledby="checklist-heading" className="space-y-4">
      <div className="card animate-enter p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="checklist-heading" className="h2">
              Checklist
            </h2>
            <p className="mt-1 font-mono text-[13px] tabular-nums text-ink-3">
              {`${doneCount} of ${totalCount} done`}
            </p>
          </div>
          <span
            className={`font-mono text-[14px] font-semibold tabular-nums ${
              doneCount > 0 ? "text-ok" : "text-ink-3"
            }`}
          >
            {`${progressPct}%`}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Checklist completion"
          aria-valuemin={0}
          aria-valuemax={totalCount}
          aria-valuenow={doneCount}
          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-sunken"
        >
          <div
            className="h-full rounded-full bg-ok transition-[width] duration-700 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div
          role="tablist"
          aria-label="Filter checklist items"
          className="tabs mt-4 max-w-full flex-wrap"
        >
          {filterButtons.map((btn, idx) => {
            const isActive = filter === btn.id;
            return (
              <button
                key={btn.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`${baseId}-tab-${btn.id}`}
                role="tab"
                type="button"
                aria-selected={isActive}
                aria-controls={listPanelId}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setFilter(btn.id)}
                onKeyDown={(event) => handleTabKeyDown(event, idx)}
                className="tab inline-flex items-center gap-1.5 px-2.5 text-[13px] active:scale-[0.98] sm:px-3 sm:text-[14px]"
              >
                <span>{btn.label}</span>
                <span className="font-mono text-[12px] tabular-nums text-ink-3">
                  {btn.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div id={listPanelId} role="tabpanel" aria-labelledby={activeTabId}>
        {totalCount === 0 ? (
          <div className="card animate-enter p-5 text-[14px] text-ink-3 sm:p-6">
            No checklist items yet.
          </div>
        ) : groups.length === 0 ? (
          <div className="card flex animate-enter flex-wrap items-center justify-between gap-3 p-5 text-[14px] text-ink-3 sm:p-6">
            <span>No tasks match the selected filter.</span>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="btn btn-secondary btn-sm"
            >
              Show all
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map((group, groupIndex) => {
              const groupDone = group.items.filter((item) => doneIds.has(item.id)).length;
              const groupPct =
                group.items.length > 0
                  ? Math.round((groupDone / group.items.length) * 100)
                  : 0;

              return (
                <div
                  key={group.id}
                  className="card animate-enter p-5 sm:p-6"
                  style={{ animationDelay: `${Math.min(groupIndex, 7) * 35}ms` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="eyebrow">{group.label}</h3>
                    <span className="font-mono text-[12px] tabular-nums text-ink-3">
                      {`${groupDone}/${group.items.length} done`}
                    </span>
                  </div>

                  <div
                    aria-hidden="true"
                    className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-sunken"
                  >
                    <div
                      className="h-full rounded-full bg-ok transition-[width] duration-700 ease-out"
                      style={{ width: `${groupPct}%` }}
                    />
                  </div>

                  <ul className="mt-3 divide-y divide-line">
                    {group.items.map((item, index) => {
                      const isDone = doneIds.has(item.id);
                      const checkboxId = `${baseId}-${item.id}-${index}`;
                      const priorityStyle = PRIORITY_STYLES[item.priority];
                      const category = item.category.trim() || "General";

                      return (
                        <li
                          key={`${item.id}-${index}`}
                          className="py-3 first:pt-1 last:pb-0"
                        >
                          <div className="-mx-2.5 flex items-start gap-3 rounded-xl px-2.5 py-1 transition-colors duration-150 hover:bg-raised">
                            <div className="relative mt-0.5 h-5 w-5 shrink-0">
                              <input
                                id={checkboxId}
                                type="checkbox"
                                checked={isDone}
                                onChange={() => toggleItem(item.id)}
                                className="peer absolute -inset-2 z-10 cursor-pointer opacity-0"
                              />
                              <span
                                aria-hidden="true"
                                className={`flex h-full w-full items-center justify-center rounded-full border transition-[background-color,border-color,transform] duration-200 ease-out peer-active:scale-[0.94] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring ${
                                  isDone
                                    ? "border-ok bg-ok"
                                    : "border-line-strong bg-surface peer-hover:border-ink-3"
                                }`}
                              >
                                <svg
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth={2.2}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className={`h-3 w-3 text-on-inverse transition-opacity duration-150 ${
                                    isDone ? "opacity-100" : "opacity-0"
                                  }`}
                                >
                                  <path
                                    d="M3.5 8.5 6.5 11.5 12.5 4.5"
                                    strokeDasharray={16}
                                    strokeDashoffset={isDone ? 0 : 17}
                                    className="transition-[stroke-dashoffset] duration-200 ease-out"
                                  />
                                </svg>
                              </span>
                            </div>

                            <label
                              htmlFor={checkboxId}
                              className="flex min-h-[28px] flex-1 cursor-pointer flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <span
                                className={`text-[15px] font-medium leading-snug line-through decoration-[1.5px] transition-[color,text-decoration-color] duration-200 ease-out ${
                                  isDone
                                    ? "text-ink-3 decoration-ink-3"
                                    : "text-ink decoration-transparent"
                                }`}
                              >
                                {item.task}
                              </span>

                              <span className="flex flex-wrap items-center gap-1.5">
                                <span className="chip chip-neutral">{category}</span>

                                <span className="chip chip-neutral font-mono tabular-nums">
                                  {formatDueLabel(item.dueDaysBefore, item.dueDate)}
                                </span>

                                {item.owner ? (
                                  <span className="chip chip-neutral">{item.owner}</span>
                                ) : null}

                                <span className={priorityStyle.className}>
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
      </div>
    </section>
  );
}
