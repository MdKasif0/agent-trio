"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import AgentFeed from "@/components/AgentFeed";
import HowItWorks from "@/components/HowItWorks";
import PrintPlan from "@/components/PrintPlan";
import RoundTracker from "@/components/RoundTracker";
import ThemeToggle from "@/components/ThemeToggle";
import WhatIfPanel from "@/components/WhatIfPanel";
import DrillPanel from "@/components/DrillPanel";
import TakeItWithYou from "@/components/TakeItWithYou";
import UiIcon from "@/components/Icons";
import ReadinessDial from "@/components/ReadinessDial";
import type { Drill } from "@/lib/drills";
import BudgetView from "@/components/plan/BudgetView";
import ChecklistView from "@/components/plan/ChecklistView";
import RisksFixesView from "@/components/plan/RisksFixesView";
import ScheduleView from "@/components/plan/ScheduleView";
import { planToICS, planToJSON, planToMarkdown } from "@/lib/exportPlan";
import { formatCount, formatMoney } from "@/lib/format";
import { runTrio, runWhatIf, type WhatIfChange } from "@/lib/orchestrator";
import { confettiBurst } from "@/lib/confetti";
import type { AgentEvent, EventInput, EventPlan, FinalResult, Issue, ReviewResult, RoundInfo } from "@/lib/types";

// The form reads today's date, so it renders in the browser only (no prerender mismatch).
const EventForm = dynamic(() => import("@/components/EventForm"), {
  ssr: false,
  loading: () => (
    <div className="space-y-4" aria-label="Loading form">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className="skeleton h-16" />
        ))}
      </div>
      <div className="skeleton h-72" />
    </div>
  ),
});

type Tab = "schedule" | "budget" | "checklist" | "risks";
const TABS: { id: Tab; label: string }[] = [
  { id: "schedule", label: "Schedule" },
  { id: "budget", label: "Budget" },
  { id: "checklist", label: "Checklist" },
  { id: "risks", label: "Risks & Fixes" },
];
const STORAGE_KEY = "agent-trio:last-plan";
const REPO = "https://github.com/MdKasif0/agent-trio";

// ---------- tiny icons (stroke = currentColor) ----------
const I = {
  copy: <path d="M9 9h10v10H9zM5 15V5h10" />,
  check: <path d="m5 12 4.5 4.5L19 7" />,
  cal: <path d="M4 6h16v14H4zM4 10h16M9 3v4M15 3v4" />,
  code: <path d="m9 8-4 4 4 4M15 8l4 4-4 4" />,
  print: <path d="M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z" />,
  retry: <path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  github: (
    <path d="M9 19c-4 1.4-4-2-6-2.5m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.8 2.3 5.8 2.6 5.8 2.6a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.4 9c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
  ),
};
function Icon({ d, size = 15 }: { d: React.ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d}
    </svg>
  );
}

function Logo({ eager = false }: { eager?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative h-7 w-7 shrink-0 overflow-hidden rounded-[7px] ring-1 ring-line shadow-card">
        <Image
          src="/logo.png"
          alt=""
          width={28}
          height={28}
          loading={eager ? "eager" : "lazy"}
          className="h-full w-full object-cover"
        />
      </span>
      <span className="text-[15px] font-semibold tracking-[-0.01em]">Agent Trio</span>
    </span>
  );
}

function SectionSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={`${label} is being drafted`} className="card space-y-3 p-5 sm:p-6">
      <div className="flex items-center gap-2 text-[13px] text-ink-3">
        <span className="live-dot bg-wh" /> Workhorse is drafting the {label.toLowerCase()}…
      </div>
      {[0, 1, 2, 3].map((k) => (
        <div key={k} className="skeleton h-14" style={{ animationDelay: `${k * 120}ms` }} />
      ))}
    </div>
  );
}

function EmptyPanel({ children }: { children: React.ReactNode }) {
  return <div className="card p-6 text-center text-[14px] text-ink-3">{children}</div>;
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

/** Collapse repeated system notes (e.g. rate-limit waits) into one line with a counter. */
function appendAgentEvent(prev: AgentEvent[], next: AgentEvent): AgentEvent[] {
  const last = prev.at(-1);
  if (
    last &&
    next.agent === "system" &&
    next.kind === "message" &&
    last.agent === "system" &&
    last.text.replace(/ \(×\d+\)$/, "") === next.text
  ) {
    const count = (Number(/×(\d+)\)$/.exec(last.text)?.[1]) || 1) + 1;
    return [...prev.slice(0, -1), { ...next, id: last.id, text: `${next.text} (×${count})` }];
  }
  return [...prev, next];
}

function loadSavedPlan(): FinalResult | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? (JSON.parse(raw) as FinalResult) : null;
    return saved?.plan && saved.input && Array.isArray(saved.reviews) ? saved : null;
  } catch {
    return null;
  }
}

function ExportActions({
  copied,
  onCopyMarkdown,
  onDownloadICS,
  onDownloadJSON,
  onPrint,
}: {
  copied: boolean;
  onCopyMarkdown: () => void;
  onDownloadICS: () => void;
  onDownloadJSON: () => void;
  onPrint: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Export the plan">
      <button type="button" onClick={onCopyMarkdown} className="btn btn-secondary btn-sm" aria-live="polite">
        <Icon d={copied ? I.check : I.copy} size={14} />
        {copied ? "Copied" : "Markdown"}
      </button>
      <button
        type="button"
        onClick={onDownloadICS}
        className="btn btn-secondary btn-sm"
        title="Add the schedule to your calendar"
      >
        <Icon d={I.cal} size={14} /> .ics
      </button>
      <button type="button" onClick={onDownloadJSON} className="btn btn-secondary btn-sm">
        <Icon d={I.code} size={14} /> JSON
      </button>
      <button type="button" onClick={onPrint} className="btn btn-primary btn-sm">
        <Icon d={I.print} size={14} /> Print / PDF
      </button>
    </div>
  );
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
  const [scrolled, setScrolled] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const retryRef = useRef<(() => void) | null>(null);
  const workRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Restore the last finished plan (best effort: storage can be blocked or corrupt).
  useEffect(() => {
    const saved = loadSavedPlan();
    if (saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from storage after mount
      setResult(saved);
      setInput(saved.input);
      setRestored(true);
      setShowForm(false);
    }
  }, []);

  // Nav gets a hairline + blur once the page scrolls.
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // Esc cancels a running plan.
  useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") abortRef.current?.abort();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running]);

  const execute = useCallback(async (run: (onEvent: (e: AgentEvent) => void, signal: AbortSignal) => Promise<FinalResult>) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setEvents([]);
    setError(null);
    setRestored(false);
    setRunning(true);
    setShowForm(false);
    setTimeout(() => workRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    try {
      const final = await run((e) => setEvents((prev) => appendAgentEvent(prev, e)), ctrl.signal);
      setResult(final);
      setInput(final.input);
      if (final.verified) {
        // Celebrate from the Verified badge once it has rendered.
        window.setTimeout(() => {
          const r = document.querySelector("[data-verified-chip]")?.getBoundingClientRect();
          const visible = r && r.top > 0 && r.bottom < window.innerHeight;
          confettiBurst(visible ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined);
        }, 250);
      }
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
    (change: WhatIfChange) => {
      if (!result) return;
      const prev = result;
      const run = () => {
        setResult(null);
        setInput({ ...prev.input, budget: change.budget, guests: change.guests });
        setTab("risks");
        workRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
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
  const ready: Record<Tab, boolean> = {
    schedule: !!livePlan?.schedule.length,
    budget: !!livePlan?.budget.lines.length,
    checklist: !!livePlan?.checklist.length,
    risks: !!result,
  };

  const copyMarkdown = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(planToMarkdown(result));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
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

  // Arrow/Home/End keys move between tabs (WAI-ARIA tabs pattern).
  const onTabKey = (e: React.KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const next =
      e.key === "ArrowRight"
        ? (i + 1) % TABS.length
        : e.key === "ArrowLeft"
          ? (i + TABS.length - 1) % TABS.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? TABS.length - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  const caught = result?.reviews.reduce((n, r) => n + r.issues.length, 0) ?? 0;
  const fixed = result?.reviews.reduce((n, r) => n + r.issues.filter((i) => i.resolved).length, 0) ?? 0;

  return (
    <>
      <div className="no-print flex min-h-full flex-1 flex-col">
        {/* Nav */}
        <header
          className={`sticky top-0 z-30 transition-[background-color,border-color,backdrop-filter] duration-200 ${scrolled ? "border-b border-line bg-canvas/80 backdrop-blur-md" : "border-b border-transparent"
            }`}
        >
          <nav className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between px-4 sm:px-6" aria-label="Main">
            <a href="#top" className="rounded-lg" aria-label="Agent Trio, back to top">
              <Logo eager />
            </a>
            <div className="flex items-center gap-1 sm:gap-2">
              <a href="#how" className="btn btn-ghost btn-sm hidden sm:inline-flex">
                How it works
              </a>
              <a href={REPO} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" aria-label="Source code on GitHub">
                <Icon d={I.github} />
                <span className="hidden sm:inline">GitHub</span>
              </a>
              <ThemeToggle />
            </div>
          </nav>
        </header>

        <main id="top" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 sm:px-6">
          {/* Hero */}
          {!started && (
            <section className="pb-10 pt-12 text-center sm:pb-14 sm:pt-20">
              <p className="chip chip-neutral mx-auto animate-enter">
                <span className="live-dot bg-ok" /> PromptWars × Syntax Squad · Gemini on Google Cloud
              </p>
              <h1
                className="mx-auto mt-6 max-w-4xl animate-enter font-display text-[44px] leading-[1.02] tracking-[-0.015em] text-ink sm:text-[64px] lg:text-[76px]"
                style={{ animationDelay: "60ms" }}
              >
                Three AI agents plan your event — <em className="text-brand-accent">and argue until it&apos;s right.</em>
              </h1>
              <p className="mx-auto mt-5 max-w-xl animate-enter text-[17px] leading-relaxed text-ink-2" style={{ animationDelay: "120ms" }}>
                A planner breaks it down, a builder drafts the schedule, budget and checklist, and a critic sends it back until
                nothing critical is left.
              </p>
              <ul className="mx-auto mt-7 flex max-w-2xl animate-enter flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-ink-3" style={{ animationDelay: "180ms" }}>
                {[
                  ["bg-mm", "Mastermind plans"],
                  ["bg-wh", "Workhorse builds"],
                  ["bg-da", "Devil's Advocate critiques"],
                ].map(([dot, label]) => (
                  <li key={label} className="flex items-center gap-2">
                    <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
                    {label}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Event form (collapses into a summary bar once a run starts) */}
          <section
            aria-labelledby="form-h"
            className={`card mx-auto animate-enter ${started ? "mt-6 max-w-7xl" : "max-w-3xl"} ${showForm ? "p-5 sm:p-7" : "p-4 sm:px-5"}`}
            style={{ animationDelay: started ? "0ms" : "220ms" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              {started && !showForm && input ? (
                <div className="min-w-0">
                  <p className="eyebrow">Planning</p>
                  <h2 id="form-h" className="h2 mt-1 truncate">
                    {input.eventType}
                  </h2>
                  <p className="mt-0.5 flex flex-wrap gap-x-3 font-mono text-[12.5px] text-ink-3 tabular-nums">
                    <span>{input.date}</span>
                    <span>{formatCount(input.guests)} guests</span>
                    <span>{formatMoney(input.budget, input.currency)}</span>
                    {input.city && <span className="font-sans">{input.city}</span>}
                  </p>
                </div>
              ) : (
                <div>
                  <p className="eyebrow">Step 1</p>
                  <h2 id="form-h" className="h2 mt-1">
                    Tell the Trio about your event
                  </h2>
                </div>
              )}
              {started && (
                <button type="button" onClick={() => setShowForm((v) => !v)} aria-expanded={showForm} className="btn btn-secondary btn-sm">
                  <Icon d={showForm ? I.x : I.edit} size={14} />
                  {showForm ? "Close" : "New plan"}
                </button>
              )}
            </div>
            <div className={showForm ? "mt-5 animate-enter" : "hidden"}>
              <EventForm onSubmit={start} disabled={running} />
            </div>
          </section>

          {!started && (
            <div id="how" className="mt-20 scroll-mt-20 sm:mt-28">
              <HowItWorks />
            </div>
          )}

          {started && (
            <div ref={workRef} className="mt-6 grid scroll-mt-20 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              {/* Left: the war room */}
              <section
                aria-labelledby="feed-h"
                data-running={running}
                className="card war-room min-w-0 p-4 sm:p-5 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto"
              >
                <div className="war-room-scan" aria-hidden="true" />
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="eyebrow">Mission control</p>
                    <h2 id="feed-h" className="h2 mt-1 flex items-center gap-2">
                      War room
                      {running && (
                        <span className="wr-live">
                          <span className="live-dot bg-da" aria-hidden="true" /> LIVE
                        </span>
                      )}
                    </h2>
                  </div>
                  {running && (
                    <button type="button" onClick={cancel} className="btn btn-secondary btn-sm" title="Cancel (Esc)">
                      Cancel <span className="kbd hidden sm:inline-flex">Esc</span>
                    </button>
                  )}
                </div>
                <div className="mb-4 grid grid-cols-3 gap-2" aria-label="War room stats">
                  {[
                    { label: "Issues caught", value: events.filter((e) => e.kind === "issue").length },
                    { label: "Fixes made", value: events.filter((e) => e.kind === "fix").length },
                    { label: "Steps done", value: events.filter((e) => e.kind === "step_done").length },
                  ].map((s) => (
                    <div key={s.label} className="wr-stat">
                      <span key={s.value} data-bump className="wr-stat-value">{s.value}</span>
                      <span className="wr-stat-label">{s.label}</span>
                    </div>
                  ))}
                </div>
                <div className="mb-5 overflow-x-auto rounded-xl border border-line bg-raised px-3 py-3.5">
                  <RoundTracker info={roundInfo} />
                </div>
                {events.length === 0 && !running ? (
                  <p className="rounded-xl border border-dashed border-line-strong p-4 text-[14px] text-ink-3">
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
                  <div role="alert" className="card animate-enter border-bad/40 bg-bad-soft p-4 sm:p-5">
                    <p className="font-medium text-bad">The agents hit a problem</p>
                    <p className="mt-1 text-[14px] text-ink-2">{error}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {canRetry && (
                        <button type="button" onClick={() => retryRef.current?.()} className="btn btn-primary btn-sm">
                          <Icon d={I.retry} size={14} /> Retry
                        </button>
                      )}
                      <button type="button" onClick={() => setShowForm(true)} className="btn btn-secondary btn-sm">
                        Edit the form
                      </button>
                    </div>
                  </div>
                )}

                <div className="card p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="eyebrow">{result ? "Result" : "Step 2"}</p>
                      <h2 id="plan-h" className="h2 mt-1 flex flex-wrap items-center gap-2">
                        {result ? "Your plan" : running ? "Plan in progress" : "Plan"}
                        {result && (
                          <span
                            data-verified-chip={result.verified || undefined}
                            className={`chip animate-pop inline-flex items-center gap-1 ${result.verified ? "chip-ok" : "chip-warn"}`}
                          >
                            {result.verified ? <UiIcon name="check" className="h-3 w-3" strokeWidth={2.5} /> : null}
                            {result.verified ? "Verified" : "Needs attention"}
                          </span>
                        )}
                        {running && <span className="spinner text-ink-3" aria-label="Working" />}
                      </h2>
                      <p className="mt-1 text-[13px] text-ink-3">
                        {result ? (
                          <>
                            <span className="font-mono tabular-nums">{result.rounds}</span> round{result.rounds > 1 ? "s" : ""} ·{" "}
                            <span className="font-mono tabular-nums">{caught}</span> issue{caught === 1 ? "" : "s"} caught ·{" "}
                            <span className="font-mono tabular-nums">{fixed}</span> fixed
                            {result.whatIf?.drill
                              ? ` · survived drill: ${result.whatIf.drill}`
                              : result.whatIf
                              ? ` · what-if from ${formatMoney(result.whatIf.budgetFrom, result.input.currency)} / ${result.whatIf.guestsFrom} guests`
                              : ""}
                          </>
                        ) : (
                          "Sections appear as the Workhorse finishes them."
                        )}
                      </p>
                    </div>
                    {result && (
                      <ExportActions
                        copied={copied}
                        onCopyMarkdown={copyMarkdown}
                        onDownloadICS={() => download(planToICS(result), "ics", "text/calendar")}
                        onDownloadJSON={() => download(planToJSON(result), "json", "application/json")}
                        onPrint={() => window.print()}
                      />
                    )}
                  </div>

                  {result && <ReadinessDial key={result.revisionLog.length + result.rounds + (result.whatIf?.drill ?? "")} result={result} />}

                  <div className="mt-4 max-w-full overflow-x-auto">
                    <div role="tablist" aria-label="Plan sections" className="tabs" onKeyDown={onTabKey}>
                      {TABS.map((t, index) => (
                        <button
                          key={t.id}
                          ref={(el) => {
                            tabRefs.current[index] = el;
                          }}
                          id={`tab-${t.id}`}
                          role="tab"
                          type="button"
                          tabIndex={tab === t.id ? 0 : -1}
                          aria-selected={tab === t.id}
                          aria-controls="plan-panel"
                          onClick={() => setTab(t.id)}
                          className="tab inline-flex items-center gap-1.5"
                        >
                          {running && !ready[t.id] ? (
                            <span className="h-1.5 w-1.5 rounded-full bg-ink-4" aria-hidden="true" />
                          ) : (
                            <span className="h-1.5 w-1.5 rounded-full bg-ok animate-pop" aria-hidden="true" />
                          )}
                          {t.label}
                          {t.id === "risks" && result && caught > 0 && (
                            <span className="font-mono text-[11px] tabular-nums text-ink-3">{caught}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div id="plan-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} key={tab} className="min-w-0 animate-enter">
                  {tab === "schedule" &&
                    (livePlan && livePlan.schedule.length > 0 ? (
                      <ScheduleView items={livePlan.schedule} flaggedIds={flags.schedule} />
                    ) : running ? (
                      <SectionSkeleton label="Schedule" />
                    ) : (
                      <EmptyPanel>No schedule yet.</EmptyPanel>
                    ))}
                  {tab === "budget" &&
                    (livePlan && livePlan.budget.lines.length > 0 ? (
                      <BudgetView budget={livePlan.budget} guests={input?.guests ?? 0} flaggedIds={flags.budget} />
                    ) : running ? (
                      <SectionSkeleton label="Budget" />
                    ) : (
                      <EmptyPanel>No budget yet.</EmptyPanel>
                    ))}
                  {tab === "checklist" &&
                    (livePlan && livePlan.checklist.length > 0 ? (
                      <ChecklistView items={livePlan.checklist} />
                    ) : running ? (
                      <SectionSkeleton label="Checklist" />
                    ) : (
                      <EmptyPanel>No checklist yet.</EmptyPanel>
                    ))}
                  {tab === "risks" &&
                    (result ? (
                      <RisksFixesView result={result} />
                    ) : running ? (
                      <div className="card flex items-start gap-3 p-5 text-[14px] text-ink-2">
                        <span className="live-dot mt-1.5 shrink-0 bg-da" aria-hidden="true" />
                        <p>
                          The Devil&apos;s Advocate is still reviewing. Every issue and fix appears live in the war room, and the full
                          report lands here when the plan is done.
                        </p>
                      </div>
                    ) : (
                      <EmptyPanel>No review yet.</EmptyPanel>
                    ))}
                </div>

                {result && <TakeItWithYou result={result} />}
                {result && (
                  <DrillPanel
                    input={result.input}
                    disabled={running}
                    onRun={(d: Drill) => {
                      const c = d.apply?.(result.input) ?? {};
                      whatIf({
                        budget: c.budget ?? result.input.budget,
                        guests: c.guests ?? result.input.guests,
                        drill: { title: d.title, scenario: d.scenario },
                      });
                    }}
                  />
                )}
                {result && (
                  <WhatIfPanel key={`${result.input.budget}-${result.input.guests}`} input={result.input} disabled={running} onRun={whatIf} />
                )}
              </section>
            </div>
          )}
        </main>

        <footer className="border-t border-line">
          <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-[13px] text-ink-3 sm:flex-row sm:px-6">
            <Logo />
            <p className="text-center">Built for PromptWars × Syntax Squad · Rule checks run in code, not just in the prompt.</p>
            <a href={REPO} target="_blank" rel="noreferrer" className="rounded transition-colors hover:text-ink">
              Source &amp; every prompt →
            </a>
          </div>
        </footer>
      </div>
      {result && <PrintPlan result={result} />}
    </>
  );
}
