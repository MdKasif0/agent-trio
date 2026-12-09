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
  badge?: string;
  role?: string;
  accentText: string;
  avatarClass: string;
  activeCardClass: string;
  dotClass: string;
}

const AGENT_META: Record<AgentName, AgentMeta> = {
  mastermind: {
    id: "mastermind",
    initials: "MM",
    name: "Mastermind",
    badge: "Strategist",
    role: "Breaks the job into steps",
    accentText: "text-violet-400",
    avatarClass: "border-violet-400/30 bg-violet-400/15 text-violet-400",
    activeCardClass: "border-violet-400/40 ring-1 ring-violet-400/25",
    dotClass: "bg-violet-400",
  },
  workhorse: {
    id: "workhorse",
    initials: "WH",
    name: "Workhorse",
    badge: "Builder",
    role: "Completes each step",
    accentText: "text-amber-400",
    avatarClass: "border-amber-400/30 bg-amber-400/15 text-amber-400",
    activeCardClass: "border-amber-400/40 ring-1 ring-amber-400/25",
    dotClass: "bg-amber-400",
  },
  devils_advocate: {
    id: "devils_advocate",
    initials: "DA",
    name: "Devil's Advocate",
    badge: "Critic",
    role: "Finds what will go wrong",
    accentText: "text-rose-400",
    avatarClass: "border-rose-400/30 bg-rose-400/15 text-rose-400",
    activeCardClass: "border-rose-400/40 ring-1 ring-rose-400/25",
    dotClass: "bg-rose-400",
  },
  system: {
    id: "system",
    initials: "SYS",
    name: "System",
    accentText: "text-slate-400",
    avatarClass: "border-slate-400/30 bg-slate-400/15 text-slate-400",
    activeCardClass: "border-white/10",
    dotClass: "bg-slate-400",
  },
};

const TRIO_CARDS: readonly AgentMeta[] = [
  AGENT_META.mastermind,
  AGENT_META.workhorse,
  AGENT_META.devils_advocate,
];

const SEVERITY_BADGES: Record<Issue["severity"], { label: string; className: string }> = {
  critical: {
    label: "Critical",
    className: "border-red-500/40 bg-red-500/15 text-red-400",
  },
  major: {
    label: "Major",
    className: "border-orange-400/40 bg-orange-400/15 text-orange-400",
  },
  minor: {
    label: "Minor",
    className: "border-slate-400/35 bg-slate-400/15 text-slate-400",
  },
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

function getRoundDividerProps(info: RoundInfo): {
  label: string;
  pillClass: string;
  lineClass: string;
} {
  if (info.phase === "verified") {
    return {
      label: "Verified ✓",
      pillClass: "border-emerald-400/35 bg-emerald-400/15 text-emerald-300",
      lineClass: "bg-emerald-400/30",
    };
  }
  if (info.phase === "done_with_risks") {
    return {
      label: "Finished with open risks",
      pillClass: "border-amber-400/35 bg-amber-400/15 text-amber-300",
      lineClass: "bg-amber-400/30",
    };
  }
  const baseLabel = `Review round ${info.round} of ${info.maxRounds}`;
  return {
    label: info.phase === "fixing" ? `${baseLabel} · fixing…` : baseLabel,
    pillClass: "border-white/10 bg-white/5 text-slate-300",
    lineClass: "bg-white/10",
  };
}

function renderKindDetails(event: AgentEvent) {
  if (event.kind === "steps" && isPlanStepArray(event.data)) {
    return (
      <ol className="mt-2.5 space-y-1.5">
        {event.data.map((step, index) => {
          const deps = Array.isArray(step.dependsOn)
            ? step.dependsOn.filter((dep) => typeof dep === "string" && dep.trim().length > 0)
            : [];
          return (
            <li
              key={step.id || `${step.section}-${index}`}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs"
            >
              <span className="font-mono text-slate-400">{`${index + 1}.`}</span>
              <span className="rounded bg-violet-400/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-violet-300">
                {step.id}
              </span>
              <span className="min-w-0 flex-1 text-sm text-slate-100">{step.title}</span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] capitalize text-slate-400">
                {step.section}
              </span>
              {deps.length > 0 ? (
                <span className="font-mono text-[11px] text-slate-400">
                  {`after ${deps.join(", ")}`}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    );
  }

  if (event.kind === "issue" && isIssue(event.data)) {
    const issue = event.data;
    const severity = SEVERITY_BADGES[issue.severity];
    const stepId = typeof issue.stepId === "string" ? issue.stepId.trim() : "";

    return (
      <div className="mt-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${severity.className}`}
          >
            {severity.label}
          </span>
          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300">
            {SOURCE_LABELS[issue.source]}
          </span>
          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] capitalize text-slate-400">
            {issue.section}
          </span>
          {stepId ? (
            <span className="rounded-full border border-violet-400/25 bg-violet-400/10 px-2 py-0.5 font-mono text-[11px] text-violet-300">
              {stepId}
            </span>
          ) : null}
        </div>
        <p className="mt-2 text-sm text-slate-100">{issue.problem}</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">{issue.fix}</p>
      </div>
    );
  }

  if (event.kind === "fix" && isRevisionEntry(event.data)) {
    const fix = event.data;
    const note = typeof fix.note === "string" ? fix.note.trim() : "";

    return (
      <div className="mt-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-slate-100">{fix.label}</span>
          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] capitalize text-slate-400">
            {fix.section}
          </span>
          {fix.by === "system" ? (
            <span className="rounded-full border border-slate-400/30 bg-slate-400/15 px-2 py-0.5 text-[11px] font-medium text-slate-300">
              Safety net
            </span>
          ) : null}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          <span className="text-rose-400 line-through">{fix.before}</span>
          <span aria-hidden="true" className="font-mono text-slate-400">
            →
          </span>
          <span className="sr-only">changed to</span>
          <span className="font-medium text-emerald-400">{fix.after}</span>
        </div>
        {note ? <p className="mt-1.5 text-xs text-slate-400">{note}</p> : null}
      </div>
    );
  }

  if (event.kind === "review" && isReviewResult(event.data)) {
    const review = event.data;
    const isApprove = review.verdict === "approve";
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            isApprove
              ? "border-emerald-400/30 bg-emerald-400/15 text-emerald-300"
              : "border-rose-400/30 bg-rose-400/15 text-rose-300"
          }`}
        >
          {isApprove ? "Approve" : "Revise"}
        </span>
        <span className="text-xs text-slate-400">
          {`${review.issues.length} ${review.issues.length === 1 ? "issue" : "issues"}`}
        </span>
      </div>
    );
  }

  if (event.kind === "final") {
    return (
      <div className="mt-2.5 rounded-xl border border-emerald-400/30 bg-emerald-400/15 px-3.5 py-2 text-sm font-semibold text-emerald-300">
        Plan ready
      </div>
    );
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
  const latestEvent = chronologicalEvents[chronologicalEvents.length - 1];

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
    <section aria-label="Agent Trio war room" className="space-y-4 text-slate-100">
      <style>{`
        @keyframes agent-feed-enter {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .agent-feed-row {
          animation: agent-feed-enter 220ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .agent-feed-row {
            animation: none;
          }
        }
      `}</style>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {TRIO_CARDS.map((agent) => {
          const isWorking = running && latestEvent?.agent === agent.id;
          return (
            <article
              key={agent.id}
              className={`rounded-xl border bg-white/5 p-2.5 text-center transition-colors sm:p-3 ${
                isWorking ? agent.activeCardClass : "border-white/10"
              }`}
            >
              <div className="flex flex-col items-center gap-2">
                <div className="flex flex-col items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${agent.avatarClass}`}
                  >
                    {agent.initials}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold leading-snug text-slate-100 sm:text-sm">
                      {agent.name}
                    </h3>
                    {agent.badge ? (
                      <p className={`text-xs font-medium ${agent.accentText}`}>
                        {agent.badge}
                      </p>
                    ) : null}
                  </div>
                </div>

                <span
                  role="status"
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    isWorking
                      ? "border-white/15 bg-white/10 text-slate-100"
                      : "border-white/10 bg-white/[0.03] text-slate-400"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      isWorking ? `${agent.dotClass} motion-safe:animate-pulse` : "bg-slate-600"
                    }`}
                  />
                  <span>{isWorking ? "working" : "idle"}</span>
                </span>
              </div>

              {agent.role ? (
                <p className="mt-2 hidden text-[11px] leading-snug text-slate-400 xl:block">{agent.role}</p>
              ) : null}
            </article>
          );
        })}
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
        <div
          ref={feedRef}
          role="log"
          aria-live="polite"
          aria-label="Live agent activity feed"
          className="max-h-[560px] space-y-4 overflow-y-auto pr-1"
        >
          {chronologicalEvents.length === 0 && !running ? (
            <p className="py-8 text-center text-sm text-slate-400">
              No agent activity yet.
            </p>
          ) : null}

          {chronologicalEvents.map((event) => {
            if (event.kind === "round") {
              const divider = isRoundInfo(event.data)
                ? getRoundDividerProps(event.data)
                : {
                    label: event.text || "Review round",
                    pillClass: "border-white/10 bg-white/5 text-slate-300",
                    lineClass: "bg-white/10",
                  };

              return (
                <div
                  key={event.id}
                  className="agent-feed-row flex items-center gap-3 py-1"
                >
                  <div className={`h-px flex-1 ${divider.lineClass}`} aria-hidden="true" />
                  <span
                    className={`shrink-0 rounded-full border px-3 py-0.5 text-xs font-medium ${divider.pillClass}`}
                  >
                    {divider.label}
                  </span>
                  <div className={`h-px flex-1 ${divider.lineClass}`} aria-hidden="true" />
                </div>
              );
            }

            const meta = AGENT_META[event.agent] ?? AGENT_META.system;
            const time = formatTimestamp(event.ts);
            const isError = event.kind === "error";

            return (
              <article key={event.id} className="agent-feed-row flex items-start gap-3">
                <div
                  aria-hidden="true"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${meta.avatarClass}`}
                >
                  {meta.initials}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h4 className={`text-sm font-semibold ${meta.accentText}`}>
                      {meta.name}
                    </h4>
                    <time
                      className="font-mono text-xs tabular-nums text-slate-400"
                      dateTime={time.iso}
                    >
                      {time.label}
                    </time>
                  </div>

                  {event.text ? (
                    <p
                      className={`mt-1 whitespace-pre-wrap text-sm leading-relaxed ${
                        isError ? "text-red-400" : "text-slate-100"
                      }`}
                    >
                      {event.text}
                    </p>
                  ) : null}

                  {renderKindDetails(event)}
                </div>
              </article>
            );
          })}

          {running ? (
            <div className="agent-feed-row flex items-center gap-2 pt-1 text-sm text-slate-400">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-violet-400 motion-safe:animate-pulse"
              />
              <span>agents are working…</span>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
