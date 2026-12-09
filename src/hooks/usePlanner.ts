"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { runTrio, runWhatIf, type WhatIfChange } from "@/lib/orchestrator";
import { appendAgentEvent, parseSavedPlan, STORAGE_KEY } from "@/lib/planState";
import type { AgentEvent, EventInput, FinalResult } from "@/lib/types";

type Runner = (onEvent: (e: AgentEvent) => void, signal: AbortSignal) => Promise<FinalResult>;

export type PlannerHooks = {
  /** A run is starting ("plan" for a new event, "replan" for a what-if or drill). */
  onStart?: (kind: "plan" | "replan") => void;
  /** A run finished with a result. */
  onFinish?: (result: FinalResult) => void;
};

function savePlan(result: FinalResult) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
  } catch {
    /* storage full or blocked: the plan still shows */
  }
}

/**
 * The planner's run lifecycle: start, what-if, retry, cancel (button or Esc), the live event
 * stream, and restoring the last finished plan from localStorage.
 */
export function usePlanner({ onStart, onFinish }: PlannerHooks = {}) {
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<FinalResult | null>(null);
  const [input, setInput] = useState<EventInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [canRetry, setCanRetry] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const retryRef = useRef<(() => void) | null>(null);
  // Latest callbacks without re-creating the run functions on every render.
  const hooksRef = useRef<PlannerHooks>({ onStart, onFinish });
  useEffect(() => {
    hooksRef.current = { onStart, onFinish };
  });

  // Restore the last finished plan (best effort: storage can be blocked or corrupt).
  useEffect(() => {
    let saved: FinalResult | null = null;
    try {
      saved = parseSavedPlan(localStorage.getItem(STORAGE_KEY));
    } catch {
      /* storage blocked */
    }
    if (!saved) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from storage after mount (not available during prerender)
    setResult(saved);
    setInput(saved.input);
    setRestored(true);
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

  const execute = useCallback(async (run: Runner) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setEvents([]);
    setError(null);
    setRestored(false);
    setRunning(true);
    try {
      const final = await run((e) => setEvents((prev) => appendAgentEvent(prev, e)), ctrl.signal);
      setResult(final);
      setInput(final.input);
      savePlan(final);
      hooksRef.current.onFinish?.(final);
    } catch (e) {
      setError(ctrl.signal.aborted ? "Planning was cancelled." : e instanceof Error && e.message ? e.message : "Something went wrong.");
    } finally {
      if (abortRef.current === ctrl) abortRef.current = null;
      setRunning(false);
    }
  }, []);

  /** Registers a run as the retry target and starts it. */
  const launch = useCallback((run: () => void) => {
    retryRef.current = run;
    setCanRetry(true);
    run();
  }, []);

  const start = useCallback(
    (inp: EventInput) =>
      launch(() => {
        setResult(null);
        setInput(inp);
        hooksRef.current.onStart?.("plan");
        void execute((onEvent, signal) => runTrio(inp, onEvent, signal));
      }),
    [execute, launch],
  );

  const whatIf = useCallback(
    (change: WhatIfChange) => {
      if (!result) return;
      const prev = result;
      launch(() => {
        setResult(null);
        setInput({ ...prev.input, budget: change.budget, guests: change.guests });
        hooksRef.current.onStart?.("replan");
        void execute((onEvent, signal) => runWhatIf(prev, change, onEvent, signal));
      });
    },
    [execute, launch, result],
  );

  const retry = useCallback(() => retryRef.current?.(), []);
  const cancel = useCallback(() => abortRef.current?.abort(), []);

  return { events, running, result, input, error, setError, restored, canRetry, start, whatIf, retry, cancel };
}
