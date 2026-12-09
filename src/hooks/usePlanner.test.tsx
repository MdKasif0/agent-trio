// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEY } from "@/lib/planState";
import { sampleResult } from "@/test/fixtures";
import type { AgentEvent } from "@/lib/types";

const runTrio = vi.fn();
const runWhatIf = vi.fn();
vi.mock("@/lib/orchestrator", () => ({ runTrio: (...a: unknown[]) => runTrio(...a), runWhatIf: (...a: unknown[]) => runWhatIf(...a) }));

const { usePlanner } = await import("./usePlanner");
const input = sampleResult().input;
const note = (text: string): AgentEvent => ({ id: text, ts: 1, agent: "system", kind: "message", text });

beforeEach(() => {
  localStorage.clear();
  runTrio.mockReset();
  runWhatIf.mockReset();
});

describe("usePlanner", () => {
  it("streams events, stores the result and reports start and finish", async () => {
    runTrio.mockImplementation(async (_inp, onEvent: (e: AgentEvent) => void) => {
      onEvent(note("Waiting"));
      onEvent(note("Waiting"));
      return sampleResult();
    });
    const onStart = vi.fn();
    const onFinish = vi.fn();
    const { result } = renderHook(() => usePlanner({ onStart, onFinish }));

    act(() => result.current.start(input));
    await waitFor(() => expect(result.current.running).toBe(false));

    expect(onStart).toHaveBeenCalledWith("plan");
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ verified: true }));
    expect(result.current.events.map((e) => e.text)).toEqual(["Waiting (×2)"]);
    expect(result.current.result?.input.city).toBe("Pune");
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).input.city).toBe("Pune");
    expect(result.current.canRetry).toBe(true);
  });

  it("restores the last plan from storage", async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleResult()));
    const { result } = renderHook(() => usePlanner());
    await waitFor(() => expect(result.current.restored).toBe(true));
    expect(result.current.input?.eventType).toBe("Birthday party");
  });

  it("shows a friendly error and retries the same run", async () => {
    runTrio.mockRejectedValueOnce(new Error("The AI provider returned an error.")).mockResolvedValueOnce(sampleResult());
    const { result } = renderHook(() => usePlanner());
    act(() => result.current.start(input));
    await waitFor(() => expect(result.current.error).toBe("The AI provider returned an error."));

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.result).not.toBeNull());
    expect(runTrio).toHaveBeenCalledTimes(2);
    expect(result.current.error).toBeNull();
  });

  it("cancels on Esc", async () => {
    runTrio.mockImplementation(
      (_i, _e, signal: AbortSignal) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")))),
    );
    const { result } = renderHook(() => usePlanner());
    act(() => result.current.start(input));
    await waitFor(() => expect(result.current.running).toBe(true));
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    await waitFor(() => expect(result.current.error).toBe("Planning was cancelled."));
  });

  it("re-plans a what-if from the current result", async () => {
    runTrio.mockResolvedValue(sampleResult());
    runWhatIf.mockResolvedValue(sampleResult({ whatIf: { budgetFrom: 20000, guestsFrom: 30 } }));
    const onStart = vi.fn();
    const { result } = renderHook(() => usePlanner({ onStart }));
    act(() => result.current.start(input));
    await waitFor(() => expect(result.current.result).not.toBeNull());

    act(() => result.current.whatIf({ budget: 25000, guests: 40 }));
    expect(result.current.input).toMatchObject({ budget: 25000, guests: 40 });
    await waitFor(() => expect(result.current.result?.whatIf).toBeDefined());
    expect(onStart).toHaveBeenLastCalledWith("replan");
    expect(runWhatIf.mock.calls[0][1]).toEqual({ budget: 25000, guests: 40 });
  });
});
