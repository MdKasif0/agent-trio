"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import AgentFeed from "@/components/AgentFeed";
import RoundTracker from "@/components/RoundTracker";
import BudgetView from "@/components/plan/BudgetView";
import HowItWorks from "@/components/HowItWorks";
import ChecklistView from "@/components/plan/ChecklistView";
import IssuesView from "@/components/plan/IssuesView";
import ScheduleView from "@/components/plan/ScheduleView";
import { planToICS, planToJSON, planToMarkdown } from "@/lib/exportPlan";
import { runTrio } from "@/lib/orchestrator";
import type { AgentEvent, EventInput, FinalResult, RoundInfo } from "@/lib/types";

// The form reads today's date, so it renders in the browser only (no prerender mismatch).
const EventForm = dynamic(() => import("@/components/EventForm"), {
  ssr: false,
  loading: () => <div className="h-96 animate-pulse rounded-xl bg-white/5" aria-label="Loading form" />,
});

type Tab = "schedule" | "budget" | "checklist" | "review";
const TABS: { id: Tab; label: string }[] = [
  { id: "schedule", label: "Schedule" },
  { id: "budget", label: "Budget split" },
  { id: "checklist", label: "Checklist" },
  { id: "review", label: "Devil's Advocate report" },
];

export default function Home() {
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<FinalResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("schedule");
  const [copied, setCopied] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const start = useCallback(async (input: EventInput) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setEvents([]);
    setResult(null);
    setError(null);
    setRunning(true);
    setTab("schedule");
    try {
      // The orchestrator also emits an error event on failure, so the feed explains what happened.
      const final = await runTrio(input, (e) => setEvents((prev) => [...prev, e]), ctrl.signal);
      setResult(final);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    } catch (e) {
      setError(ctrl.signal.aborted ? "Planning was cancelled." : (e as Error).message || "Something went wrong.");
    } finally {
      if (abortRef.current === ctrl) abortRef.current = null;
      setRunning(false);
    }
  }, []);

  const cancel = () => abortRef.current?.abort();
  const roundInfo = (events.findLast((e) => e.kind === "round")?.data as RoundInfo | undefined) ?? null;

  const copyMarkdown = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(planToMarkdown(result));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const download = (content: string, ext: "ics" | "json", type: string) => {
    if (!result) return;
    const slug = result.input.eventType.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event";
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${slug}-${result.input.date}.${ext}` });
    a.click();
    URL.revokeObjectURL(url);
  };

  // Schedule slots named in still-open schedule issues from the last review get highlighted.
  const lastReview = result?.reviews[result.reviews.length - 1];
  const flaggedIds =
    result && lastReview
      ? result.plan.schedule
          .filter((it) =>
            lastReview.issues.some(
              (i) => i.section === "schedule" && !i.resolved && i.problem.toLowerCase().includes(it.title.toLowerCase()),
            ),
          )
          .map((it) => it.id)
      : [];

  const issuesCaught = result?.reviews.reduce((n, r) => n + r.issues.length, 0) ?? 0;
  const fixed = result?.reviews.reduce((n, r) => n + r.issues.filter((i) => i.resolved).length, 0) ?? 0;

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:py-12">
      <header className="no-print mb-8 text-center sm:mb-10">
        <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
          <span className="h-2 w-2 rounded-full bg-violet-400" /> Mastermind
          <span className="h-2 w-2 rounded-full bg-amber-400" /> Workhorse
          <span className="h-2 w-2 rounded-full bg-rose-400" /> Devil&apos;s Advocate
        </p>
        <h1 className="bg-gradient-to-r from-violet-300 via-amber-200 to-rose-300 bg-clip-text text-4xl font-bold tracking-tight text-transparent sm:text-5xl">
          Agent Trio
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-slate-400">
          Your AI event planning team. One agent plans, one does the work, and one hunts for mistakes and sends it back
          until the schedule, budget and checklist are practical, checked and ready to use.
        </p>
      </header>

      <section className="no-print grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <h2 className="mb-4 text-lg font-semibold">1. Tell us about your event</h2>
          <EventForm onSubmit={start} disabled={running} />
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">2. Watch the agents work</h2>
            {running && (
              <button
                type="button"
                onClick={cancel}
                className="no-print rounded-lg border border-white/15 px-3 py-1 text-xs text-slate-300 hover:bg-white/10"
              >
                Cancel
              </button>
            )}
          </div>
          {(running || events.length > 0) && (
            <div className="mb-4">
              <RoundTracker info={roundInfo} />
            </div>
          )}
          {events.length === 0 && !running ? (
            <div className="flex h-full min-h-64 flex-col items-center justify-center gap-3 text-center text-sm text-slate-400">
              <p>Pick a preset or fill the form, then press the button.</p>
              <p className="max-w-sm">
                You&apos;ll see Mastermind split the job, Workhorse complete each step, and Devil&apos;s Advocate run rule
                checks and a practical review, then send work back to be fixed.
              </p>
            </div>
          ) : (
            <AgentFeed events={events} running={running} />
          )}
        </div>
      </section>

      {error && !running && (
        <div role="alert" className="no-print mt-6 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-200">
          <p className="font-medium">The agents hit a problem</p>
          <p className="text-sm">{error}</p>
          <p className="mt-1 text-xs text-rose-300/80">Try again in a few seconds. Your form is still filled in.</p>
        </div>
      )}

      {result && (
        <section ref={resultRef} className="mt-10 scroll-mt-6">
          <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-semibold">{result.input.eventType}</h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    result.verified ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {result.verified ? "Verified ✓" : `⚠ ${result.remainingIssues.length} remaining risk(s)`}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-400">
                {result.input.date} · {result.input.guests} guests
                {result.input.city ? ` · ${result.input.city}` : ""} · {result.rounds} review round
                {result.rounds > 1 ? "s" : ""} · {issuesCaught} issue{issuesCaught === 1 ? "" : "s"} caught, {fixed} fixed
              </p>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              <button onClick={copyMarkdown} className="rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-sm hover:bg-white/15">
                {copied ? "Copied!" : "Copy as Markdown"}
              </button>
              <button
                onClick={() => result && download(planToICS(result), "ics", "text/calendar")}
                className="rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-sm hover:bg-white/15"
              >
                Add to calendar
              </button>
              <button
                onClick={() => result && download(planToJSON(result), "json", "application/json")}
                className="rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-sm hover:bg-white/15"
              >
                JSON
              </button>
              <button onClick={() => window.print()} className="rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-sm hover:bg-white/15">
                Print / PDF
              </button>
            </div>
          </div>

          {result.risks.length > 0 && (
            <div className="mb-5 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4">
              <p className="mb-2 text-sm font-semibold text-amber-300">Risks to watch on the day</p>
              <ul className="list-inside list-disc space-y-1 text-sm text-slate-300">
                {result.risks.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          <div role="tablist" aria-label="Plan sections" className="no-print mb-4 flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                  tab === t.id ? "bg-violet-500 text-white" : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                {t.label}
                {t.id === "review" && issuesCaught > 0 ? ` (${issuesCaught})` : ""}
              </button>
            ))}
          </div>

          <div role="tabpanel">
            {tab === "schedule" && <ScheduleView items={result.plan.schedule} flaggedIds={flaggedIds} />}
            {tab === "budget" && <BudgetView budget={result.plan.budget} guests={result.input.guests} />}
            {tab === "checklist" && <ChecklistView items={result.plan.checklist} />}
            {tab === "review" && <IssuesView reviews={result.reviews} />}
          </div>
        </section>
      )}

      {!result && (
        <div className="no-print mt-12">
          <HowItWorks />
        </div>
      )}

      <footer className="no-print mt-16 text-center text-xs text-slate-500">
        Built for PromptWars × Syntax Squad · Agents run on Groq · Rule checks run in code, not just in the prompt
      </footer>
    </main>
  );
}
