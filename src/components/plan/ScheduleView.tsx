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
        <div className="card animate-enter p-5 sm:p-6">
          <h2 id="schedule-heading" className="h2">
            Schedule
          </h2>
          <p className="mt-2 text-[14px] text-ink-3">No schedule items yet.</p>
        </div>
      </section>
    );
  }

  const firstStart = sortedItems[0].start;
  const lastEnd = sortedItems[sortedItems.length - 1].end;

  return (
    <section aria-labelledby="schedule-heading" className="space-y-4">
      <div className="card flex animate-enter flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
        <div>
          <h2 id="schedule-heading" className="h2">
            Schedule
          </h2>
          <p className="mt-1 text-[13px] text-ink-3">
            <span className="font-mono tabular-nums">{sortedItems.length}</span>{" "}
            {sortedItems.length === 1 ? "slot" : "slots"} planned
          </p>
        </div>
        <span className="chip chip-neutral font-mono tabular-nums">
          {`${firstStart}–${lastEnd}`}
        </span>
      </div>

      <ol>
        {sortedItems.map((item, index) => {
          const prevItem = index > 0 ? sortedItems[index - 1] : null;
          const gapMinutes = prevItem ? computeGapMinutes(prevItem.end, item.start) : null;
          const hasGap = prevItem !== null && gapMinutes !== null && gapMinutes > 30;
          const durationMinutes = computeDurationMinutes(item.start, item.end);
          const isFlagged = flaggedSet.has(item.id);
          const isFirst = index === 0;
          const isLast = index === sortedItems.length - 1;

          return (
            <li
              key={`${item.id}-${index}`}
              className="animate-enter"
              style={{ animationDelay: `${Math.min(index, 7) * 35}ms` }}
            >
              {hasGap ? (
                <div className="grid grid-cols-[16px_1fr] gap-x-3 sm:grid-cols-[104px_20px_1fr]">
                  <div className="hidden py-2 text-right font-mono text-[12px] tabular-nums text-ink-3 sm:block">
                    {`${prevItem.end}–${item.start}`}
                  </div>

                  <div className="relative flex justify-center" aria-hidden="true">
                    <span className="absolute inset-y-0 left-1/2 -translate-x-1/2 border-l border-line" />
                    <span className="absolute top-[calc(50%-6px)] left-1/2 z-10 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-line-strong bg-surface" />
                  </div>

                  <div className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-line bg-raised px-4 py-2 text-[13px] text-ink-3">
                      <span className="flex items-center gap-2">
                        <span className="font-medium text-ink-2">Free time</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-wh">
                          {`${gapMinutes} min`}
                        </span>
                      </span>
                      <span className="font-mono text-[12px] tabular-nums text-ink-3 sm:hidden">
                        {`${prevItem.end}–${item.start}`}
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-[16px_1fr] gap-x-3 sm:grid-cols-[104px_20px_1fr]">
                <div className="hidden sm:block sm:pt-6 sm:text-right">
                  <span
                    className={`font-mono text-[13px] leading-[22px] font-medium tabular-nums ${
                      isFlagged ? "text-da" : "text-ink"
                    }`}
                  >
                    {`${item.start}–${item.end}`}
                  </span>
                </div>

                <div className="relative flex justify-center" aria-hidden="true">
                  {!isFirst ? (
                    <span className="absolute top-0 left-1/2 h-[26px] -translate-x-1/2 border-l border-line sm:h-[30px]" />
                  ) : null}
                  {!isLast ? (
                    <span className="absolute top-[26px] bottom-0 left-1/2 -translate-x-1/2 border-l border-line sm:top-[30px]" />
                  ) : null}
                  <span
                    className={`absolute top-[26px] left-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 rounded-full sm:top-[30px] ${
                      isFlagged
                        ? "bg-da ring-4 ring-da-soft"
                        : isFirst
                          ? "bg-wh ring-4 ring-wh-soft"
                          : "border-2 border-line-strong bg-surface"
                    }`}
                  />
                </div>

                <div className={isLast ? "" : "pb-3"}>
                  <article
                    className={`p-5 transition-colors duration-150 sm:p-6 ${
                      isFlagged
                        ? "animate-flash rounded-2xl border border-da bg-da-soft shadow-card"
                        : "card hover:border-line-strong"
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1.5">
                        <div
                          className={`flex flex-wrap items-center gap-2 ${
                            durationMinutes === null && !isFlagged ? "sm:hidden" : ""
                          }`}
                        >
                          <span
                            className={`font-mono text-[13px] font-medium tabular-nums sm:hidden ${
                              isFlagged ? "text-da" : "text-ink"
                            }`}
                          >
                            {`${item.start}–${item.end}`}
                          </span>
                          {durationMinutes !== null ? (
                            <span className="chip chip-neutral font-mono tabular-nums">
                              {`${durationMinutes} min`}
                            </span>
                          ) : null}
                          {isFlagged ? (
                            <span className="chip chip-da animate-pop">
                              <span className="h-1.5 w-1.5 rounded-full bg-da" aria-hidden="true" />
                              {"Flagged by Devil's Advocate"}
                            </span>
                          ) : null}
                        </div>

                        <h3 className="h2">{item.title}</h3>

                        {item.description ? (
                          <p className="text-[15px] leading-relaxed text-ink-2">
                            {item.description}
                          </p>
                        ) : null}
                      </div>

                      {item.owner ? (
                        <span className="chip chip-neutral shrink-0 self-start">
                          {item.owner}
                        </span>
                      ) : null}
                    </div>
                  </article>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
