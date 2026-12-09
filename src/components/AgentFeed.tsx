"use client";

import { useEffect, useRef } from "react";
import type {
  AgentEvent,
  AgentName,
  Issue,
  PlanStep,
  ReviewResult,
  RevisionEntry,
  RoundInfo,
  Section,
} from "@/lib/types";

interface AgentMeta {
  id: AgentName;
  initials: string;
  name: string;
  role?: string;
  accentText: string;
  accentBorder: string;
  avatarClass: string;
  activeCardClass: string;
  dotClass: string;
}

const AGENT_META: Record<AgentName, AgentMeta> = {
  mastermind: {
    id: "mastermind",
    initials: "MM",
    name: "Mastermind",
    role: "Strategist",
    accentText: "text-mm",
    accentBorder: "border-mm",
    avatarClass: "bg-mm-soft text-mm",
    activeCardClass: "border-mm/50",
    dotClass: "bg-mm",
  },
  workhorse: {
    id: "workhorse",
    initials: "WH",
    name: "Workhorse",
    role: "Builder",
    accentText: "text-wh",
    accentBorder: "border-wh",
    avatarClass: "bg-wh-soft text-wh",
    activeCardClass: "border-wh/50",
    dotClass: "bg-wh",
  },
  devils_advocate: {
    id: "devils_advocate",
    initials: "DA",
    name: "Devil's Advocate",
    role: "Critic",
    accentText: "text-da",
    accentBorder: "border-da",
    avatarClass: "bg-da-soft text-da",
    activeCardClass: "border-da/50",
    dotClass: "bg-da",
  },
  system: {
    id: "system",
    initials: "SYS",
    name: "System",
    accentText: "text-ink-3",
    accentBorder: "border-line-strong",
    avatarClass: "bg-raised text-ink-3",
    activeCardClass: "border-line",
    dotClass: "bg-ink-3",
  },
};

const TRIO_CARDS: readonly AgentMeta[] = [
  AGENT_META.mastermind,
  AGENT_META.workhorse,
  AGENT_META.devils_advocate,
];

const SEVERITY_BADGES: Record<Issue["severity"], { label: string; className: string }> = {
  critical: { label: "Critical", className: "chip chip-bad" },
  major: { label: "Major", className: "chip chip-warn" },
  minor: { label: "Minor", className: "chip chip-neutral" },
};

const SECTION_LABELS: Record<Section, string> = {
  schedule: "Schedule",
  budget: "Budget",
  checklist: "Checklist",
};

const SOURCE_LABELS: Record<Issue["source"], string> = {
  rule: "Rule check",
  ai: "AI review",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSection(value: unknown): value is Section {
  return value === "schedule" || value === "budget" || value === "checklist";
}

function isPlanStep(value: unknown): value is PlanStep {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    isSection(value.section)
  );
}

function isPlanStepArray(value: unknown): value is PlanStep[] {
  return Array.isArray(value) && value.every(isPlanStep);
}

function isIssue(value: unknown): value is Issue {
  if (!isRecord(value)) return false;
  return (
    isSection(value.section) &&
    (value.severity === "critical" || value.severity === "major" || value.severity === "minor") &&
    (value.source === "rule" || value.source === "ai") &&
    typeof value.problem === "string" &&
    typeof value.fix === "string"
  );
}

function isRevisionEntry(value: unknown): value is RevisionEntry {
  if (!isRecord(value)) return false;
  return (
    (value.by === "workhorse" || value.by === "system") &&
    typeof value.label === "string" &&
    typeof value.before === "string" &&
    typeof value.after === "string" &&
    isSection(value.section)
  );
}

function isRoundInfo(value: unknown): value is RoundInfo {
  if (!isRecord(value)) return false;
  return (
    typeof value.round === "number" &&
    Number.isFinite(value.round) &&
    typeof value.maxRounds === "number" &&
    Number.isFinite(value.maxRounds) &&
    (value.phase === "reviewing" ||
      value.phase === "fixing" ||
      value.phase === "verified" ||
      value.phase === "done_with_risks")
  );
}

function isReviewResult(value: unknown): value is ReviewResult {
  if (!isRecord(value)) return false;
  return (
    (value.verdict === "approve" || value.verdict === "revise") &&
    Array.isArray(value.issues)
  );
}

function formatTimestamp(ts: number): { label: string; iso?: string } {
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) {
    return { label: "--:--:--" };
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    label: `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
    iso: date.toISOString(),
  };
}

function renderKindDetails(event: AgentEvent) {
  if (event.kind === "steps" && isPlanStepArray(event.data)) {
    return (
      <ol className="mt-2 space-y-2">
        {event.data.map((step, index) => {
          const deps = Array.isArray(step.dependsOn)
            ? step.dependsOn.filter((dep) => typeof dep === "string" && dep.trim().length > 0)
            : [];
          return (
            <li
              key={step.id || `${step.section}-${index}`}
              className="flex flex-wrap items-center gap-2 text-[13px]"
            >
              <span className="font-mono tabular-nums text-ink-3">{`${index + 1}.`}</span>
              <span className="chip chip-neutral font-mono">{step.id}</span>
              <span className="min-w-0 flex-1 text-ink">{step.title}</span>
              <span className="chip chip-neutral">{SECTION_LABELS[step.section]}</span>
              {deps.length > 0 ? (
                <span className="text-[12px] text-ink-3">{`after ${deps.join(", ")}`}</span>
              ) : null}
            </li>
          );
        })}
      </ol>
    );
  }

  if ((event.kind === "step_start" || event.kind === "step_done") && isPlanStep(event.data)) {
    const isDone = event.kind === "step_done";
    return (
      <p className={`mt-1 text-[13px] ${isDone ? "text-ok" : "text-ink-3"}`}>
        <span className="font-medium">{isDone ? "Completed" : "Working on"}:</span>{" "}
        {event.data.title} <span className="chip chip-neutral">{SECTION_LABELS[event.data.section]}</span>
      </p>
    );
  }

  if (event.kind === "issue" && isIssue(event.data)) {
    const issue = event.data;
    const severity = SEVERITY_BADGES[issue.severity];
    const stepId = typeof issue.stepId === "string" ? issue.stepId.trim() : "";

    return (
      <div className="mt-2 animate-flash space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={severity.className}>{severity.label}</span>
          <span className="chip chip-neutral">{SOURCE_LABELS[issue.source]}</span>
          <span className="chip chip-neutral">{SECTION_LABELS[issue.section]}</span>
          {stepId ? <span className="chip chip-da font-mono">{stepId}</span> : null}
        </div>
        <p className="text-[14px] text-ink">{issue.problem}</p>
        <p className="text-[13px] text-ink-3">Fix: {issue.fix}</p>
      </div>
    );
  }

  if (event.kind === "fix" && isRevisionEntry(event.data)) {
    const fix = event.data;
    const note = typeof fix.note === "string" ? fix.note.trim() : "";

    return (
      <div className="mt-2 animate-flash space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[14px] font-medium text-ink">{fix.label}</span>
          <span className="chip chip-neutral">{SECTION_LABELS[fix.section]}</span>
          {fix.by === "system" ? <span className="chip chip-neutral">Safety net</span> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[14px]">
          <span className="text-ink-3 line-through">{fix.before}</span>
          <span aria-hidden="true" className="font-mono text-ink-4">→</span>
          <span className="font-medium text-ok">{fix.after}</span>
        </div>
        {note ? <p className="text-[13px] text-ink-3">{note}</p> : null}
      </div>
    );
  }

  if (event.kind === "revision" && Array.isArray(event.data)) {
    const issueCount = event.data.filter(isIssue).length;
    return (
      <p className="mt-1 text-[13px] text-ink-3">
        Revisiting {issueCount} {issueCount === 1 ? "issue" : "issues"}.
      </p>
    );
  }

  if (event.kind === "review" && isReviewResult(event.data)) {
    const review = event.data;
    const isApprove = review.verdict === "approve";
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className={`chip ${isApprove ? "chip-ok" : "chip-da"}`}>
          {isApprove ? "Approved" : "Sent back"}
        </span>
        <span className="text-[13px] text-ink-3">
          {`${review.issues.length} ${review.issues.length === 1 ? "issue" : "issues"}`}
        </span>
      </div>
    );
  }

  if (event.kind === "final") {
    return (
      <div className="mt-2 inline-flex animate-pop rounded-md bg-ok-soft px-3 py-1.5 text-[13px] font-medium text-ok">
        Plan ready
      </div>
    );
  }

  if (event.kind === "artifact") {
    return <p className="mt-1 text-[13px] text-ink-3">Updated the plan.</p>;
  }

  return null;
}

/** Live war-room feed showing trio agent status cards and streaming event rows. */
export default function AgentFeed({
  events,
  running,
}: {
  events: AgentEvent[];
  running: boolean;
}) {
  const feedRef = useRef<HTMLDivElement>(null);
  const chronologicalEvents = [...events].sort((left, right) => left.ts - right.ts);
  // The agent doing the work is the last one that spoke (system notes like rate-limit waits don't count).
  const latestEvent = chronologicalEvents.findLast((e) => e.agent !== "system");

  useEffect(() => {
    const container = feedRef.current;
    if (!container) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (typeof container.scrollTo === "function") {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    } else {
      container.scrollTop = container.scrollHeight;
    }
  }, [events, running]);

  return (
    <section aria-label="Agent Trio war room" className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {TRIO_CARDS.map((agent, index) => {
          const isWorking = running && latestEvent?.agent === agent.id;
          return (
            <article
              key={agent.id}
              className={`card animate-enter rounded-2xl border p-2.5 text-center transition-[transform,border-color,box-shadow] duration-200 sm:p-3 ${
                isWorking
                  ? `${agent.activeCardClass} -translate-y-px shadow-pop`
                  : "border-line"
              }`}
              style={{ animationDelay: `${index * 35}ms` }}
            >
              <div className="flex flex-col items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold ${agent.avatarClass}`}
                >
                  {agent.initials}
                </span>
                <div className="min-w-0">
                  <h3 className="text-[13px] font-semibold leading-snug text-ink">{agent.name}</h3>
                  {agent.role ? <p className="text-[12px] text-ink-3">{agent.role}</p> : null}
                </div>
                <span role="status" className="inline-flex items-center gap-1.5 text-[11px]">
                  {isWorking ? (
                    <>
                      <span aria-hidden="true" className={`live-dot ${agent.dotClass}`} />
                      <span className="text-ink-3">working</span>
                    </>
                  ) : (
                    <span className="text-ink-4">idle</span>
                  )}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <div className="card p-4 sm:p-5">
        <div
          ref={feedRef}
          role="log"
          aria-live="polite"
          aria-label="Live agent activity feed"
          className="max-h-[560px] space-y-4 overflow-y-auto pr-1"
        >
          {chronologicalEvents.length === 0 && !running ? (
            <p className="py-8 text-center text-[14px] text-ink-3">No agent activity yet.</p>
          ) : null}

          {chronologicalEvents.map((event, index) => {
            if (event.kind === "round") {
              const info = isRoundInfo(event.data) ? event.data : null;
              const label = info
                ? info.phase === "verified"
                  ? "Verified ✓"
                  : info.phase === "done_with_risks"
                    ? "Finished with open risks"
                    : `Review round ${info.round} of ${info.maxRounds}`
                : event.text || "Review round";
              const statusClass =
                info?.phase === "verified"
                  ? "text-ok"
                  : info?.phase === "done_with_risks"
                    ? "text-warn"
                    : "text-ink-3";
              return (
                <div
                  key={event.id}
                  className="flex animate-enter items-center gap-3 py-1"
                  style={{ animationDelay: `${Math.min(index, 7) * 35}ms` }}
                >
                  <div className="h-px flex-1 bg-line" aria-hidden="true" />
                  <span className={`eyebrow shrink-0 ${statusClass}`}>{label}</span>
                  <div className="h-px flex-1 bg-line" aria-hidden="true" />
                </div>
              );
            }

            const meta = AGENT_META[event.agent] ?? AGENT_META.system;
            const time = formatTimestamp(event.ts);
            const isError = event.kind === "error";
            const showEventText = event.kind !== "artifact" && Boolean(event.text);
            return (
              <article
                key={event.id}
                className={`animate-enter border-l-2 py-1 pl-3 sm:pl-4 ${
                  isError ? "border-bad bg-bad-soft px-3" : meta.accentBorder
                }`}
                style={{ animationDelay: `${Math.min(index, 7) * 35}ms` }}
              >
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h4 className={`text-[14px] font-semibold ${isError ? "text-bad" : meta.accentText}`}>
                    {meta.name}
                  </h4>
                  <time
                    className="font-mono text-[12px] tabular-nums text-ink-4"
                    dateTime={time.iso}
                  >
                    {time.label}
                  </time>
                </div>

                {showEventText ? (
                  <p
                    className={`mt-1 whitespace-pre-wrap text-[14px] leading-relaxed ${
                      isError ? "text-bad" : "text-ink"
                    }`}
                  >
                    {event.text}
                  </p>
                ) : null}
                {renderKindDetails(event)}
              </article>
            );
          })}

          {running ? (
            <div className="flex items-center gap-2 pt-1 text-[13px] text-ink-3" role="status">
              <span className="flex items-center gap-1" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-mm" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-wh [animation-delay:120ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-da [animation-delay:240ms]" />
              </span>
              <span>Agents are working…</span>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
