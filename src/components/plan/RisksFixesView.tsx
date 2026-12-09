"use client";

import { useState } from "react";
import type { FinalResult, Issue, RevisionEntry } from "@/lib/types";

const SEVERITY: Record<Issue["severity"], string> = {
  critical: "chip-bad",
  major: "chip-warn",
  minor: "chip-neutral",
};

function ChangeRow({ ch, i }: { ch: RevisionEntry; i: number }) {
  return (
    <li
      className="flex animate-enter flex-wrap items-baseline gap-x-2 gap-y-1 py-1.5 text-[14px]"
      style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
    >
      {ch.by === "system" ? <span className="chip chip-neutral">Safety net</span> : <span className="h-1.5 w-1.5 translate-y-[-2px] rounded-full bg-wh" aria-hidden="true" />}
      <span className="font-medium text-ink">{ch.label}</span>
      <span className="font-mono text-[13px] tabular-nums text-ink-3 line-through decoration-ink-4">{ch.before}</span>
      <span aria-hidden="true" className="text-ink-4">→</span>
      <span className="sr-only">changed to</span>
      <span className="font-mono text-[13px] font-medium tabular-nums text-ok">{ch.after}</span>
      {ch.note && <span className="text-[12.5px] text-ink-3">· {ch.note}</span>}
    </li>
  );
}

function IssueCard({ i, k }: { i: Issue; k: number }) {
  return (
    <li
      className={`animate-enter rounded-xl border p-3.5 transition-colors ${
        i.resolved ? "border-line bg-raised" : "border-line-strong bg-surface"
      }`}
      style={{ animationDelay: `${Math.min(k, 8) * 35}ms` }}
    >
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className={`chip ${SEVERITY[i.severity]} capitalize`}>{i.severity}</span>
        <span className={`chip ${i.source === "rule" ? "chip-neutral" : "chip-da"}`}>{i.source === "rule" ? "Rule check" : "Devil's Advocate"}</span>
        <span className="chip chip-neutral capitalize">{i.section}</span>
        {i.stepId && <span className="chip chip-neutral font-mono">{i.stepId}</span>}
        <span className={`ml-auto inline-flex items-center gap-1 text-[12.5px] font-medium ${i.resolved ? "text-ok" : i.unfixable ? "text-bad" : "text-warn"}`}>
          {i.resolved ? (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m5 12 4.5 4.5L19 7" />
              </svg>
              Fixed
            </>
          ) : i.unfixable ? (
            "Needs your decision"
          ) : (
            "Open"
          )}
        </span>
      </div>
      <p className={`text-[14.5px] leading-snug ${i.resolved ? "text-ink-2" : "text-ink"}`}>{i.problem}</p>
      <p className="mt-1.5 text-[13px] leading-snug text-ink-3">
        <span className="font-medium text-ink-2">Fix:</span> {i.fix}
      </p>
    </li>
  );
}

/** Every issue the rules or the Devil's Advocate caught, what the Workhorse changed, and in which round. */
export default function RisksFixesView({ result }: { result: FinalResult }) {
  const { reviews, revisionLog, remainingIssues, verified, risks } = result;
  const caught = reviews.reduce((n, r) => n + r.issues.length, 0);
  const fixed = reviews.reduce((n, r) => n + r.issues.filter((i) => i.resolved).length, 0);
  const whatIfChanges = revisionLog.filter((c) => c.round === 0);
  const [open, setOpen] = useState<number | null>(reviews[0]?.round ?? null);

  return (
    <div className="space-y-4">
      {/* Verdict */}
      <div
        role="status"
        className={`card relative overflow-hidden p-5 sm:p-6 ${verified ? "border-ok/30" : "border-warn/35"}`}
      >
        <div className={`absolute inset-x-0 top-0 h-[3px] ${verified ? "bg-ok" : "bg-warn"}`} aria-hidden="true" />
        <div className="flex items-start gap-4">
          <span
            className={`grid h-11 w-11 shrink-0 animate-pop place-items-center rounded-xl ${verified ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"}`}
            aria-hidden="true"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {verified ? <path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3Zm-3.5 9 2.5 2.5 5-5" /> : <path d="M12 3 2 20h20L12 3Zm0 6v5m0 3h.01" />}
            </svg>
          </span>
          <div className="min-w-0">
            <p className={`text-[20px] font-semibold tracking-[-0.01em] ${verified ? "text-ok" : "text-warn"}`}>
              {verified ? "Verified ✓" : "Needs attention"}
            </p>
            <p className="mt-1 text-[14px] text-ink-2">
              {verified
                ? "No critical issues remain and every rule check passes — the budget adds up, nothing clashes and every deadline is possible."
                : `${remainingIssues.length} issue${remainingIssues.length === 1 ? " is" : "s are"} still open after ${result.rounds} review round${result.rounds === 1 ? "" : "s"}. They are listed below — nothing is hidden.`}
            </p>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-3 divide-x divide-line overflow-hidden rounded-xl border border-line bg-raised">
          {(
            [
              ["Issues caught", caught, "text-da"],
              ["Fixed", fixed, "text-ok"],
              ["Changes made", revisionLog.length, "text-wh"],
            ] as const
          ).map(([label, value, tone]) => (
            <div key={label} className="px-3 py-3 text-center">
              <dd className={`font-mono text-[26px] font-medium leading-none tabular-nums ${tone}`}>{value}</dd>
              <dt className="mt-1.5 text-[12px] text-ink-3">{label}</dt>
            </div>
          ))}
        </dl>
      </div>

      {result.whatIf && whatIfChanges.length > 0 && (
        <section className="card p-5 sm:p-6">
          <p className="eyebrow">What-if</p>
          <h3 className="h2 mt-1">Adjustments for the new numbers</h3>
          <p className="mb-3 mt-1 text-[13px] text-ink-3">What the Workhorse changed before the Devil&apos;s Advocate re-checked it.</p>
          <ul className="divide-y divide-line">
            {whatIfChanges.map((ch, k) => (
              <ChangeRow key={k} ch={ch} i={k} />
            ))}
          </ul>
        </section>
      )}

      {/* Rounds — an accordion timeline */}
      <ol className="space-y-3">
        {reviews.map((r) => {
          const changes = revisionLog.filter((c) => c.round === r.round);
          const isOpen = open === r.round;
          const panelId = `round-${r.round}`;
          return (
            <li key={r.round} className="card overflow-hidden">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : r.round)}
                className="group flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-raised sm:px-6"
              >
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg font-mono text-[13px] font-medium ${
                    r.verdict === "approve" ? "bg-ok-soft text-ok" : "bg-da-soft text-da"
                  }`}
                >
                  {r.round}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="h2">Round {r.round}</span>
                    <span className={`chip ${r.verdict === "approve" ? "chip-ok" : "chip-da"}`}>
                      {r.verdict === "approve" ? "Approved" : "Sent back for fixes"}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-[13px] text-ink-3">
                    <span className="font-mono tabular-nums">{r.issues.length}</span> issue{r.issues.length === 1 ? "" : "s"}
                    {changes.length > 0 && (
                      <>
                        {" "}· <span className="font-mono tabular-nums">{changes.length}</span> change{changes.length === 1 ? "" : "s"}
                      </>
                    )}
                  </span>
                </span>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className={`shrink-0 text-ink-3 transition-transform duration-200 ease-out group-hover:text-ink ${isOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {isOpen && (
                <div id={panelId} className="animate-enter border-t border-line px-5 pb-5 pt-4 sm:px-6">
                  {r.summary && <p className="mb-4 text-[14px] text-ink-2">{r.summary}</p>}
                  {r.issues.length === 0 ? (
                    <p className="text-[14px] text-ok">No problems found in this round.</p>
                  ) : (
                    <ul className="space-y-2.5">
                      {r.issues.map((i, k) => (
                        <IssueCard key={i.id} i={i} k={k} />
                      ))}
                    </ul>
                  )}
                  {changes.length > 0 && (
                    <div className="mt-5 rounded-xl border border-line bg-raised px-4 py-3">
                      <p className="eyebrow mb-1 text-wh">What the Workhorse changed</p>
                      <ul className="divide-y divide-line">
                        {changes.map((ch, k) => (
                          <ChangeRow key={k} ch={ch} i={k} />
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {(remainingIssues.length > 0 || risks.length > 0) && (
        <section className="card p-5 sm:p-6">
          <p className="eyebrow text-warn">Watch list</p>
          <h3 className="h2 mt-1">Remaining risks</h3>
          <ul className="mt-3 space-y-2">
            {remainingIssues.map((i) => (
              <li key={`r-${i.id}`} className="flex gap-2.5 text-[14px] text-ink-2">
                <span className={`chip ${SEVERITY[i.severity]} shrink-0 capitalize`}>{i.severity}</span>
                <span>{i.problem}</span>
              </li>
            ))}
            {risks.map((r) => (
              <li key={r} className="flex gap-2.5 text-[14px] text-ink-2">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-warn" aria-hidden="true" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
