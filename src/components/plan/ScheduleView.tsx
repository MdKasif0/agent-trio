import type { ScheduleItem } from "@/lib/types";

function parseTimeToMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59 || hours > 24 || (hours === 24 && minutes > 0)) {
    return null;
  }

  return hours * 60 + minutes;
}

function computeDurationMinutes(start: string, end: string): number | null {
  const startMins = parseTimeToMinutes(start);
  const endMins = parseTimeToMinutes(end);
  if (startMins === null || endMins === null) return null;

  const diff = endMins - startMins;
  if (diff >= 0) return diff;

  // Support overnight slots that cross midnight (e.g. 22:00 to 01:00).
  if (startMins >= 12 * 60 && endMins <= 6 * 60) {
    return diff + 24 * 60;
  }

  return null;
}

function computeGapMinutes(prevEnd: string, nextStart: string): number | null {
  const prevEndMins = parseTimeToMinutes(prevEnd);
  const nextStartMins = parseTimeToMinutes(nextStart);
  if (prevEndMins === null || nextStartMins === null) return null;

  const gap = nextStartMins - prevEndMins;
  return gap > 0 ? gap : null;
}

function compareScheduleItems(a: ScheduleItem, b: ScheduleItem): number {
  const aStart = parseTimeToMinutes(a.start);
  const bStart = parseTimeToMinutes(b.start);
  if (aStart !== null && bStart !== null && aStart !== bStart) {
    return aStart - bStart;
  }
  const startCmp = a.start.localeCompare(b.start);
  if (startCmp !== 0) return startCmp;

  const aEnd = parseTimeToMinutes(a.end);
  const bEnd = parseTimeToMinutes(b.end);
  if (aEnd !== null && bEnd !== null && aEnd !== bEnd) {
    return aEnd - bEnd;
  }
  return a.title.localeCompare(b.title);
}

/** Vertical event schedule timeline sorted by start time, highlighting free-time gaps over 30 minutes and flagged slots. */
export default function ScheduleView({
  items,
  flaggedIds = [],
}: {
  items: ScheduleItem[];
  flaggedIds?: string[];
}) {
  const sortedItems = [...items].sort(compareScheduleItems);
  const flaggedSet = new Set(flaggedIds);

  if (sortedItems.length === 0) {
    return (
      <section aria-labelledby="schedule-heading" className="space-y-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <h2 id="schedule-heading" className="text-lg font-semibold text-slate-100">
            Schedule
          </h2>
          <p className="mt-2 text-sm text-slate-400">No schedule items yet.</p>
        </div>
      </section>
    );
  }

  const firstStart = sortedItems[0].start;
  const lastEnd = sortedItems[sortedItems.length - 1].end;

  return (
    <section aria-labelledby="schedule-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 p-5">
        <div>
          <h2 id="schedule-heading" className="text-lg font-semibold text-slate-100">
            Schedule
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">
            {sortedItems.length} {sortedItems.length === 1 ? "slot" : "slots"} planned
          </p>
        </div>
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-xs tabular-nums text-slate-300">
          {`${firstStart}–${lastEnd}`}
        </span>
      </div>

      <ol className="relative ml-2 space-y-3 border-l border-white/15 pl-5 sm:ml-3 sm:pl-6">
        {sortedItems.map((item, index) => {
          const prevItem = index > 0 ? sortedItems[index - 1] : null;
          const gapMinutes = prevItem ? computeGapMinutes(prevItem.end, item.start) : null;
          const durationMinutes = computeDurationMinutes(item.start, item.end);
          const isFlagged = flaggedSet.has(item.id);

          return (
            <li key={`${item.id}-${index}`} className="relative space-y-3">
              {prevItem !== null && gapMinutes !== null && gapMinutes > 30 ? (
                <div className="relative py-1">
                  <span
                    className="absolute top-1/2 -left-[25.5px] h-2.5 w-2.5 -translate-y-1/2 rounded-full border border-dashed border-amber-400/70 bg-slate-950 sm:-left-[29.5px]"
                    aria-hidden="true"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-2 text-xs text-slate-400">
                    <span className="flex items-center gap-2">
                      <span className="font-medium text-slate-300">Free time</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-amber-400">{`${gapMinutes} min`}</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {`${prevItem.end}–${item.start}`}
                    </span>
                  </div>
                </div>
              ) : null}

              <div
                className={`relative rounded-2xl border bg-white/5 p-5 transition-colors ${
                  isFlagged
                    ? "border-rose-400/50 ring-1 ring-rose-400/40 hover:border-rose-400/70"
                    : "border-white/10 hover:border-white/20"
                }`}
              >
                <span
                  className={`absolute top-6 -left-[25.5px] h-2.5 w-2.5 rounded-full sm:-left-[29.5px] ${
                    isFlagged
                      ? "bg-rose-400 shadow-[0_0_0_4px_rgba(251,113,133,0.2)]"
                      : "bg-amber-400 shadow-[0_0_0_4px_rgba(251,191,36,0.16)]"
                  }`}
                  aria-hidden="true"
                />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-medium tabular-nums text-amber-400">
                        {`${item.start}–${item.end}`}
                      </span>
                      {durationMinutes !== null ? (
                        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-xs text-slate-300">
                          {`${durationMinutes} min`}
                        </span>
                      ) : null}
                      {isFlagged ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-400/15 px-2.5 py-0.5 text-xs font-medium text-rose-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-400" aria-hidden="true" />
                          {"Flagged by Devil's Advocate"}
                        </span>
                      ) : null}
                    </div>

                    <h3 className="text-base font-semibold text-slate-100">{item.title}</h3>

                    {item.description ? (
                      <p className="text-sm leading-relaxed text-slate-400">{item.description}</p>
                    ) : null}
                  </div>

                  {item.owner ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-violet-400/25 bg-violet-400/10 px-3 py-1 text-xs font-medium text-violet-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-violet-400" aria-hidden="true" />
                      {item.owner}
                    </span>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
