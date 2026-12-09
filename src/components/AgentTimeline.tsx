"use client";

import { useEffect, useRef } from "react";
import type { AgentEvent, PlanStep, ReviewResult } from "@/lib/types";

const agentDetails = {
  mastermind: {
    initials: "MM",
    name: "Mastermind",
    color: "text-violet-400",
    background: "bg-violet-400/10",
    role: "Breaks the job into steps",
  },
  workhorse: {
    initials: "WH",
    name: "Workhorse",
    color: "text-amber-400",
    background: "bg-amber-400/10",
    role: "Completes each step",
  },
  devils_advocate: {
    initials: "DA",
    name: "Devil's Advocate",
    color: "text-rose-400",
    background: "bg-rose-400/10",
    role: "Finds mistakes, sends work back",
  },
  system: {
    initials: "SYS",
    name: "System",
    color: "text-slate-400",
    background: "bg-slate-400/10",
  },
} as const;

const statusCards = [
  {
    agent: "mastermind",
    name: "Mastermind",
    role: "Breaks the job into steps",
  },
  {
    agent: "workhorse",
    name: "Workhorse",
    role: "Completes each step",
  },
  {
    agent: "devils_advocate",
    name: "Devil's Advocate",
    role: "Finds mistakes, sends work back",
  },
] as const;

function isPlanStep(value: unknown): value is PlanStep {
  if (typeof value !== "object" || value === null) return false;
  const step = value as Partial<PlanStep>;
  return (
    typeof step.title === "string" &&
    (step.section === "schedule" || step.section === "budget" || step.section === "checklist")
  );
}

function isPlanStepArray(value: unknown): value is PlanStep[] {
  return Array.isArray(value) && value.every(isPlanStep);
}

function isReviewResult(value: unknown): value is ReviewResult {
  if (typeof value !== "object" || value === null) return false;
  const review = value as Partial<ReviewResult>;
  return (
    (review.verdict === "approve" || review.verdict === "revise") &&
    Array.isArray(review.issues)
  );
}

export default function AgentTimeline({
  events,
  running,
}: {
  events: AgentEvent[];
  running: boolean;
}) {
  const feedEndRef = useRef<HTMLDivElement>(null);
  const chronologicalEvents = [...events].sort((left, right) => left.ts - right.ts);
  const latestEvent = chronologicalEvents[chronologicalEvents.length - 1];

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [events]);

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-slate-100">Agent activity</h2>
        <p className="mt-1 text-sm text-slate-400">Follow the trio as they build and review your plan.</p>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {statusCards.map((card) => {
          const active = running && latestEvent?.agent === card.agent;
          return (
            <div
              key={card.agent}
              className="rounded-xl border border-white/10 bg-slate-900/50 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-100">{card.name}</span>
                <span
                  role="status"
                  aria-label={active ? "Active" : "Idle"}
                  className={`h-2.5 w-2.5 rounded-full ${
                    active ? "animate-pulse bg-emerald-400" : "bg-slate-600"
                  }`}
                />
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{card.role}</p>
            </div>
          );
        })}
      </div>

      <div
        className="max-h-[520px] space-y-4 overflow-y-auto rounded-xl border border-white/10 bg-slate-950/40 p-4"
        aria-live="polite"
        aria-label="Live agent event feed"
      >
        {chronologicalEvents.map((event) => {
          const details = agentDetails[event.agent];
          const time = new Date(event.ts).toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
          });

          return (
            <article key={event.id} className="flex gap-3">
              <div
                aria-hidden="true"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${details.color} ${details.background}`}
              >
                {details.initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h3 className="text-sm font-semibold text-slate-100">{details.name}</h3>
                  <time className="text-xs text-slate-500" dateTime={new Date(event.ts).toISOString()}>
                    {time}
                  </time>
                </div>
                <p className={`mt-1 whitespace-pre-wrap text-sm text-slate-300 ${event.kind === "error" ? "text-rose-400" : ""}`}>
                  {event.text}
                </p>

                {event.kind === "steps" && isPlanStepArray(event.data) && (
                  <ol className="mt-2 space-y-2">
                    {event.data.map((step, index) => (
                      <li
                        key={step.id || `${step.section}-${index}`}
                        className="flex items-start gap-2 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-400/10 text-xs font-semibold text-violet-300">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 text-sm text-slate-200">{step.title}</span>
                        <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[10px] capitalize text-slate-400">
                          {step.section}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}

                {event.kind === "review" && isReviewResult(event.data) && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        event.data.verdict === "approve"
                          ? "bg-emerald-400/10 text-emerald-300"
                          : "bg-rose-400/10 text-rose-300"
                      }`}
                    >
                      {event.data.verdict === "approve" ? "Approved" : "Needs revision"}
                    </span>
                    <span className="text-xs text-slate-400">
                      {event.data.issues.length}{" "}
                      {event.data.issues.length === 1 ? "issue" : "issues"}
                    </span>
                  </div>
                )}

                {event.kind === "final" && (
                  <div className="mt-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-sm font-semibold text-emerald-300">
                    Plan approved
                  </div>
                )}
              </div>
            </article>
          );
        })}

        {running && (
          <div className="flex items-center gap-2 py-1 text-sm text-slate-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-violet-400" aria-hidden="true" />
            <span>agents are working…</span>
          </div>
        )}
        <div ref={feedEndRef} />
      </div>
    </section>
  );
}
