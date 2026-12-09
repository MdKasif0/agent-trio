"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import AgentFeed from "@/components/AgentFeed";
import HowItWorks from "@/components/HowItWorks";
import PrintPlan from "@/components/PrintPlan";
import RoundTracker from "@/components/RoundTracker";
import WhatIfPanel from "@/components/WhatIfPanel";
import BudgetView from "@/components/plan/BudgetView";
import ChecklistView from "@/components/plan/ChecklistView";
import RisksFixesView from "@/components/plan/RisksFixesView";
import ScheduleView from "@/components/plan/ScheduleView";
import { planToICS, planToJSON, planToMarkdown } from "@/lib/exportPlan";
import { runTrio, runWhatIf } from "@/lib/orchestrator";
import type { AgentEvent, EventInput, EventPlan, FinalResult, Issue, ReviewResult, RoundInfo } from "@/lib/types";

// The form reads today's date, so it renders in the browser only (no prerender mismatch).
const EventForm = dynamic(() => import("@/components/EventForm"), {
  ssr: false,
  loading: () => <div className="h-96 animate-pulse rounded-xl bg-white/5" aria-label="Loading form" />,
});

type Tab = "schedule" | "budget" | "checklist" | "risks";
const TABS: { id: Tab; label: string }[] = [
  { id: "schedule", label: "Schedule" },
  { id: "budget", label: "Budget" },
  { id: "checklist", label: "Checklist" },
  { id: "risks", label: "Risks & Fixes" },
];
const STORAGE_KEY = "agent-trio:last-plan";
const CARD = "rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-5";
const BTN =
  "rounded-xl border border-white/10 bg-white/10 px-3.5 py-2 text-sm text-slate-100 transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300";

const inr = (n: number, c: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);

function Skeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={`${label} is being drafted`} className="space-y-3">
      <p className="text-sm text-slate-400">Workhorse is drafting the {label.toLowerCase()}…</p>
      {[0, 1, 2, 3].map((k) => (
        <div key={k} className="h-14 animate-pulse rounded-xl bg-white/5" />
      ))}
    </div>
  );
}

/** Ids of plan items named in still-open issues, for highlighting in the tabs. */
function flagged(plan: EventPlan, issues: Issue[]) {
  const open = issues.filter((i) => !i.resolved);
  const mentions = (section: Issue["section"], name: string) =>
    name.length > 2 && open.some((i) => i.section === section && `${i.problem} ${i.fix}`.toLowerCase().includes(name.toLowerCase()));
  return {
    schedule: plan.schedule.filter((s) => mentions("schedule", s.title)).map((s) => s.id),
    budget: plan.budget.lines.filter((l) => mentions("budget", l.category)).map((l) => l.id),
  };
}

export default function Home() {
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<FinalResult | null>(null);
  const [input, setInput] = useState<EventInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("schedule");
  const [copied, setCopied] = useState(false);
  const [restored, setRestored] = useState(false);
  const [showForm, setShowForm] = useState(true);
  const [canRetry, setCanRetry] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const retryRef = useRef<(() => void) | null>(null);
  const workRef = useRef<HTMLDivElement>(null);

  // Restore the last finished plan (best effort: storage can be blocked or corrupt).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const saved = raw ? (JSON.parse(raw) as FinalResult) : null;
      if (saved?.plan && saved.input && Array.isArray(saved.reviews)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from storage after mount
        setResult(saved);
        setInput(saved.input);
        setRestored(true);
        setShowForm(false);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const execute = useCallback(async (run: (onEvent: (e: AgentEvent) => void, signal: AbortSignal) => Promise<FinalResult>) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setEvents([]);
    setError(null);
    setRestored(false);
    setRunning(true);
    setShowForm(false);
    setTimeout(() => workRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    try {
      const final = await run((e) => setEvents((prev) => [...prev, e]), ctrl.signal);
      setResult(final);
      setInput(final.input);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(final));
      } catch {
        /* storage full or blocked: the plan still shows */
      }
    } catch (e) {
      setError(ctrl.signal.aborted ? "Planning was cancelled." : (e as Error).message || "Something went wrong.");
    } finally {
      if (abortRef.current === ctrl) abortRef.current = null;
      setRunning(false);
    }
  }, []);

  const start = useCallback(
    (inp: EventInput) => {
      const run = () => {
        setResult(null);
        setInput(inp);
        setTab("schedule");
        void execute((onEvent, signal) => runTrio(inp, onEvent, signal));
      };
      retryRef.current = run;
      setCanRetry(true);
      run();
    },
    [execute],
  );

  const whatIf = useCallback(
    (change: { budget: number; guests: number }) => {
      if (!result) return;
      const prev = result;
      const run = () => {
        setResult(null);
        setInput({ ...prev.input, budget: change.budget, guests: change.guests });
        setTab("risks");
        void execute((onEvent, signal) => runWhatIf(prev, change, onEvent, signal));
      };
      retryRef.current = run;
      setCanRetry(true);
      run();
    },
    [execute, result],
  );

  const cancel = () => abortRef.current?.abort();

  // Live state derived from the event stream.
  const roundInfo = (events.findLast((e) => e.kind === "round")?.data as RoundInfo | undefined) ?? null;
  const livePlan = result?.plan ?? (events.findLast((e) => e.kind === "artifact")?.data as EventPlan | undefined) ?? null;
  const liveIssues =
    result?.remainingIssues ?? (events.findLast((e) => e.kind === "review")?.data as ReviewResult | undefined)?.issues ?? [];
  const flags = livePlan ? flagged(livePlan, liveIssues) : { schedule: [], budget: [] };
  const started = running || events.length > 0 || result !== null || error !== null;

  const copyMarkdown = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(planToMarkdown(result));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to the clipboard. Try Download JSON or Print instead.");
    }
  };

  const download = (content: string, ext: "ics" | "json", type: string) => {
    if (!result) return;
    const slug = result.input.eventType.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event";
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${slug}-${result.input.date}.${ext}` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const caught = result?.reviews.reduce((n, r) => n + r.issues.length, 0) ?? 0;
  const fixed = result?.reviews.reduce((n, r) => n + r.issues.filter((i) => i.resolved).length, 0) ?? 0;

  return (
    <>
      <main className="no-print mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:py-12">
        {/* Hero */}
        <header className="mb-8 text-center sm:mb-10">
          <p className="mb-3 inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
            <span className="h-2 w-2 rounded-full bg-violet-400" /> Mastermind
            <span className="h-2 w-2 rounded-full bg-amber-400" /> Workhorse
            <span className="h-2 w-2 rounded-full bg-rose-400" /> Devil&apos;s Advocate
          </p>
          <h1 className="bg-gradient-to-r from-violet-300 via-amber-200 to-rose-300 bg-clip-text text-4xl font-bold tracking-tight text-transparent sm:text-5xl">
            Agent Trio
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-lg text-slate-300">
            Three AI agents plan your event — and argue until it&apos;s right.
          </p>
        </header>

        {/* Event form (collapses once a run starts) */}
        <section className={`${CARD} mx-auto ${started ? "max-w-7xl" : "max-w-3xl"}`} aria-labelledby="form-h">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="form-h" className="text-lg font-semibold">
              {started && !showForm && input ? (
                <>
                  {input.eventType}
                  <span className="ml-2 text-sm font-normal text-slate-400">
                    {input.date} · {input.guests.toLocaleString("en-IN")} guests · {inr(input.budget, input.currency)}
                    {input.city ? ` · ${input.city}` : ""}
                  </span>
                </>
              ) : (
                "Tell us about your event"
              )}
            </h2>
            {started && (
              <button type="button" onClick={() => setShowForm((v) => !v)} aria-expanded={showForm} className={BTN}>
                {showForm ? "Hide form" : "New plan / edit"}
              </button>
            )}
          </div>
          <div className={showForm ? "mt-4" : "hidden"}>
            <EventForm onSubmit={start} disabled={running} />
          </div>
        </section>

        {!started && (
          <div className="mt-12">
            <HowItWorks />
          </div>
        )}

        {started && (
          <div ref={workRef} className="mt-6 grid scroll-mt-4 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            {/* Left: the war room */}
            <section aria-labelledby="feed-h" className={`${CARD} min-w-0 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto`}>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 id="feed-h" className="text-lg font-semibold">
                  War room
                </h2>
                {running && (
                  <button type="button" onClick={cancel} className={BTN}>
                    Cancel
                  </button>
                )}
              </div>
              <div className="mb-4 overflow-x-auto">
                <RoundTracker info={roundInfo} />
              </div>
              {events.length === 0 && !running ? (
                <p className="rounded-xl bg-black/20 p-4 text-sm text-slate-400">
                  {restored
                    ? "This plan was restored from your last visit. Try a what-if below, or start a new plan."
                    : "No agent activity yet."}
                </p>
              ) : (
                <AgentFeed events={events} running={running} />
              )}
            </section>

            {/* Right: results that fill in as artifacts arrive */}
            <section aria-labelledby="plan-h" className="min-w-0 space-y-4">
              {error && !running && (
                <div role="alert" className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-200">
                  <p className="font-medium">The agents hit a problem</p>
                  <p className="text-sm">{error}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {canRetry && (
                      <button type="button" onClick={() => retryRef.current?.()} className={BTN}>
                        Retry
                      </button>
                    )}
                    <button type="button" onClick={() => setShowForm(true)} className={BTN}>
                      Edit the form
                    </button>
                  </div>
                </div>
              )}

              <div className={CARD}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 id="plan-h" className="text-lg font-semibold">
                      {result ? "Your plan" : running ? "Plan in progress…" : "Plan"}
                    </h2>
                    {result ? (
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-400">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            result.verified ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          {result.verified ? "Verified ✓" : "Needs attention"}
                        </span>
                        {result.rounds} round{result.rounds > 1 ? "s" : ""} · {caught} issue{caught === 1 ? "" : "s"} caught ·{" "}
                        {fixed} fixed
                        {result.whatIf
                          ? ` · what-if from ${inr(result.whatIf.budgetFrom, result.input.currency)} / ${result.whatIf.guestsFrom} guests`
                          : ""}
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-slate-400">Sections appear here as the Workhorse finishes them.</p>
                    )}
                  </div>
                  {result && (
                    <div className="flex flex-wrap gap-2" aria-label="Export">
                      <button type="button" onClick={copyMarkdown} className={BTN}>
                        {copied ? "Copied!" : "Copy Markdown"}
                      </button>
                      <button
                        type="button"
                        onClick={() => download(planToICS(result), "ics", "text/calendar")}
                        className={BTN}
                        title="Add the schedule to your calendar"
                      >
                        Download .ics
                      </button>
                      <button type="button" onClick={() => download(planToJSON(result), "json", "application/json")} className={BTN}>
                        Download JSON
                      </button>
                      <button type="button" onClick={() => window.print()} className={BTN}>
                        Print / PDF
                      </button>
                    </div>
                  )}
                </div>

                <div role="tablist" aria-label="Plan sections" className="mt-4 flex gap-2 overflow-x-auto pb-1">
                  {TABS.map((t) => (
                    <button
                      key={t.id}
                      id={`tab-${t.id}`}
                      role="tab"
                      type="button"
                      aria-selected={tab === t.id}
                      aria-controls="plan-panel"
                      onClick={() => setTab(t.id)}
                      className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 ${
                        tab === t.id ? "bg-violet-500 text-white" : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      {t.label}
                      {t.id === "risks" && result && caught > 0 ? ` (${caught})` : ""}
                    </button>
                  ))}
                </div>
              </div>

              <div id="plan-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="min-w-0">
                {tab === "schedule" &&
                  (livePlan && livePlan.schedule.length > 0 ? (
                    <ScheduleView items={livePlan.schedule} flaggedIds={flags.schedule} />
                  ) : running ? (
                    <Skeleton label="Schedule" />
                  ) : (
                    <p className={`${CARD} text-sm text-slate-400`}>No schedule yet.</p>
                  ))}
                {tab === "budget" &&
                  (livePlan && livePlan.budget.lines.length > 0 ? (
                    <BudgetView budget={livePlan.budget} guests={input?.guests ?? 0} flaggedIds={flags.budget} />
                  ) : running ? (
                    <Skeleton label="Budget" />
                  ) : (
                    <p className={`${CARD} text-sm text-slate-400`}>No budget yet.</p>
                  ))}
                {tab === "checklist" &&
                  (livePlan && livePlan.checklist.length > 0 ? (
                    <ChecklistView items={livePlan.checklist} />
                  ) : running ? (
                    <Skeleton label="Checklist" />
                  ) : (
                    <p className={`${CARD} text-sm text-slate-400`}>No checklist yet.</p>
                  ))}
                {tab === "risks" &&
                  (result ? (
                    <RisksFixesView result={result} />
                  ) : running ? (
                    <div className={`${CARD} text-sm text-slate-400`}>
                      <p>The Devil&apos;s Advocate is still reviewing. Every issue and fix shows live in the war room, and the full report appears here when the plan is done.</p>
                    </div>
                  ) : (
                    <p className={`${CARD} text-sm text-slate-400`}>No review yet.</p>
                  ))}
              </div>

              {result && <WhatIfPanel key={`${result.input.budget}-${result.input.guests}`} input={result.input} disabled={running} onRun={whatIf} />}
            </section>
          </div>
        )}

        <footer className="mt-16 text-center text-xs text-slate-500">
          Built for PromptWars × Syntax Squad · Agents run on Groq · Rule checks run in code, not just in the prompt
        </footer>
      </main>
      {result && <PrintPlan result={result} />}
    </>
  );
}
