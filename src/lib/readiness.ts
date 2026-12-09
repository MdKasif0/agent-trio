import type { FinalResult, Issue, Section } from "./types";
import { runRuleChecks, toMinutes } from "./validators";

/**
 * Plan readiness score (0-100), computed in code from the finished plan — no AI call.
 * Four parts of 25 points each; every open problem costs points by severity.
 */
export interface ReadinessPart {
  key: "budget" | "timing" | "risks" | "essentials";
  label: string;
  score: number; // 0-25
  max: 25;
  note: string;
}

export interface Readiness {
  score: number; // 0-100
  grade: "Event-ready" | "Nearly there" | "Needs work" | "At risk";
  parts: ReadinessPart[];
}

const COST: Record<Issue["severity"], number> = { critical: 14, major: 7, minor: 3 };
const clamp = (n: number) => Math.max(0, Math.min(25, Math.round(n)));
const cost = (issues: Issue[]) => issues.reduce((sum, i) => sum + COST[i.severity], 0);
const bySection = (issues: Issue[], s: Section) => issues.filter((i) => i.section === s);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function readiness(result: FinalResult): Readiness {
  const { input, plan } = result;
  const rules = runRuleChecks(input, plan);

  // Budget health: rule problems, plus a healthy 5-15% reserve.
  const budgetRules = bySection(rules, "budget");
  const reservePct = input.budget > 0 ? (plan.budget.reserve / input.budget) * 100 : 0;
  const reserveOk = reservePct >= 5 && reservePct <= 15;
  const budget = clamp(25 - cost(budgetRules) - (reserveOk ? 0 : 4));
  const spent = plan.budget.lines.reduce((s, l) => s + l.amount, 0) + plan.budget.reserve;

  // Timing buffers: schedule problems, plus how many changeovers leave at least 5 minutes.
  const items = [...plan.schedule].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  let transitions = 0;
  let buffered = 0;
  for (let k = 1; k < items.length; k++) {
    const gap = toMinutes(items[k].start) - toMinutes(items[k - 1].end);
    if (Number.isNaN(gap)) continue;
    transitions++;
    if (gap >= 5) buffered++;
  }
  const bufferRatio = transitions ? buffered / transitions : 0;
  const scheduleRules = bySection(rules, "schedule");
  const timing = clamp(25 - cost(scheduleRules) - (items.length < 3 ? 6 : 0) - (1 - bufferRatio) * 8);

  // Risks covered: open practical risks from the Devil's Advocate.
  const openRisks = result.remainingIssues.filter((i) => i.source === "ai" && !i.resolved);
  const caughtAi = result.reviews.flatMap((r) => r.issues).filter((i) => i.source === "ai").length;
  const risks = clamp(25 - cost(openRisks));

  // Essentials: checklist rule problems (missing first aid, permissions, overdue tasks…).
  const checklistRules = bySection(rules, "checklist");
  const essentials = clamp(25 - cost(checklistRules) - (plan.checklist.length < 8 ? 4 : 0));

  const parts: ReadinessPart[] = [
    {
      key: "budget",
      label: "Budget health",
      score: budget,
      max: 25,
      note: budgetRules.length
        ? plural(budgetRules.length, "budget problem")
        : `Adds up · reserve ${reservePct.toFixed(0)}%${reserveOk ? "" : " (aim for 5–15%)"}${spent > input.budget ? " · over budget" : ""}`,
    },
    {
      key: "timing",
      label: "Timing buffers",
      score: timing,
      max: 25,
      note: scheduleRules.length
        ? plural(scheduleRules.length, "schedule problem")
        : transitions
          ? `${buffered} of ${transitions} changeovers have a buffer`
          : "Single-slot schedule",
    },
    {
      key: "risks",
      label: "Risks covered",
      score: risks,
      max: 25,
      note: openRisks.length ? `${plural(openRisks.length, "open risk")} to watch` : caughtAi ? `All ${plural(caughtAi, "risk")} handled` : "No open risks",
    },
    {
      key: "essentials",
      label: "Essentials",
      score: essentials,
      max: 25,
      note: checklistRules.length ? plural(checklistRules.length, "checklist gap") : `${plural(plan.checklist.length, "task")}, essentials covered`,
    },
  ];
  const score = parts.reduce((s, p) => s + p.score, 0);
  const grade = score >= 85 ? "Event-ready" : score >= 70 ? "Nearly there" : score >= 50 ? "Needs work" : "At risk";
  return { score, grade, parts };
}
