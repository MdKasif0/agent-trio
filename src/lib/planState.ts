/**
 * Pure helpers for the planner page: no React, no DOM, so every rule here is unit-tested.
 */
import type { AgentEvent, EventPlan, FinalResult, Issue, ReviewResult, RoundInfo } from "./types";

export type Tab = "schedule" | "budget" | "checklist" | "risks";
export const TABS: readonly { id: Tab; label: string }[] = [
  { id: "schedule", label: "Schedule" },
  { id: "budget", label: "Budget" },
  { id: "checklist", label: "Checklist" },
  { id: "risks", label: "Risks & Fixes" },
];
export const STORAGE_KEY = "agent-trio:last-plan";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** One sentence for screen readers when a plan is ready. */
export function announceResult(r: FinalResult): string {
  const status = r.verified ? "Verified" : `Needs attention, ${plural(r.remainingIssues.length, "open risk")}`;
  const drill = r.whatIf?.drill ? ` Survived the drill: ${r.whatIf.drill}.` : "";
  return `Plan ready after ${plural(r.rounds, "review round")}. ${status}.${drill}`;
}

/** Ids of plan items named in still-open issues, for highlighting in the tabs. */
export function flaggedItems(plan: EventPlan, issues: Issue[]): { schedule: string[]; budget: string[] } {
  const open = issues.filter((i) => !i.resolved);
  const mentions = (section: Issue["section"], name: string) =>
    name.length > 2 && open.some((i) => i.section === section && `${i.problem} ${i.fix}`.toLowerCase().includes(name.toLowerCase()));
  return {
    schedule: plan.schedule.filter((s) => mentions("schedule", s.title)).map((s) => s.id),
    budget: plan.budget.lines.filter((l) => mentions("budget", l.category)).map((l) => l.id),
  };
}

/** Collapse repeated system notes (e.g. rate-limit waits) into one line with a counter. */
export function appendAgentEvent(prev: AgentEvent[], next: AgentEvent): AgentEvent[] {
  const last = prev.at(-1);
  if (last && next.agent === "system" && next.kind === "message" && last.agent === "system" && last.text.replace(/ \(×\d+\)$/, "") === next.text) {
    const count = (Number(/×(\d+)\)$/.exec(last.text)?.[1]) || 1) + 1;
    return [...prev.slice(0, -1), { ...next, id: last.id, text: `${next.text} (×${count})` }];
  }
  return [...prev, next];
}

/** Parses a saved plan from storage; anything malformed is ignored. */
export function parseSavedPlan(raw: string | null): FinalResult | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Partial<FinalResult> | null;
    return saved?.plan && saved.input && Array.isArray(saved.reviews) ? (saved as FinalResult) : null;
  } catch {
    return null;
  }
}

/** A safe file name for downloads, e.g. "college-tech-fest-2027-02-14.ics". */
export function exportFileName(r: Pick<FinalResult, "input">, ext: string): string {
  const slug = r.input.eventType.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event";
  return `${slug}-${r.input.date}.${ext}`;
}

/** WAI-ARIA tabs: the index a key moves to, or -1 for keys the tab list ignores. */
export function nextTabIndex(key: string, current: number, count: number): number {
  switch (key) {
    case "ArrowRight":
      return (current + 1) % count;
    case "ArrowLeft":
      return (current + count - 1) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return -1;
  }
}

/** Issues caught and fixed across every review round. */
export function reviewStats(r: FinalResult | null): { caught: number; fixed: number } {
  const all = r?.reviews.flatMap((rev) => rev.issues) ?? [];
  return { caught: all.length, fixed: all.filter((i) => i.resolved).length };
}

/** What the page shows while agents are still streaming: the latest round, plan draft and open issues. */
export function liveView(events: AgentEvent[], result: FinalResult | null) {
  const roundInfo = (events.findLast((e) => e.kind === "round")?.data as RoundInfo | undefined) ?? null;
  const plan = result?.plan ?? (events.findLast((e) => e.kind === "artifact")?.data as EventPlan | undefined) ?? null;
  const issues = result?.remainingIssues ?? (events.findLast((e) => e.kind === "review")?.data as ReviewResult | undefined)?.issues ?? [];
  const ready: Record<Tab, boolean> = {
    schedule: !!plan?.schedule.length,
    budget: !!plan?.budget.lines.length,
    checklist: !!plan?.checklist.length,
    risks: !!result,
  };
  return { roundInfo, plan, issues, ready, flags: plan ? flaggedItems(plan, issues) : { schedule: [], budget: [] } };
}
