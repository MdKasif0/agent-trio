import type { EventPlan, FinalResult } from "@/lib/types";

/** A small, finished, verified birthday plan for component and helper tests. */
export function samplePlan(): EventPlan {
  return {
    schedule: [
      { id: "s1", start: "16:00", end: "16:30", title: "Welcome", owner: "Host" },
      { id: "s2", start: "16:30", end: "17:30", title: "Magic show", owner: "Entertainer" },
      { id: "s3", start: "17:30", end: "18:30", title: "Cake and dinner", owner: "Caterer" },
    ],
    budget: {
      total: 20000,
      currency: "INR",
      reserve: 1500,
      lines: [
        { id: "b1", category: "Venue", amount: 5000, percent: 25 },
        { id: "b2", category: "Catering", amount: 8000, percent: 40, notes: "Veg buffet for 30" },
        { id: "b3", category: "Entertainment", amount: 3500, percent: 17.5 },
        { id: "b4", category: "Decor", amount: 2000, percent: 10 },
      ],
    },
    checklist: [
      { id: "c1", task: "Book the venue", category: "Venue", dueDaysBefore: 21, priority: "high" },
      { id: "c2", task: "Confirm the magician", category: "Entertainment", dueDaysBefore: 7, priority: "medium" },
      { id: "c3", task: "Pick up the cake", category: "Food", dueDaysBefore: 0, priority: "high" },
    ],
  };
}

export function sampleResult(overrides: Partial<FinalResult> = {}): FinalResult {
  return {
    input: { eventType: "Birthday party", date: "2027-02-14", budget: 20000, guests: 30, currency: "INR", city: "Pune", startTime: "16:00", endTime: "18:30" },
    plan: samplePlan(),
    steps: [],
    reviews: [
      {
        round: 1,
        verdict: "revise",
        summary: "One gap.",
        issues: [{ id: "A1-1", section: "schedule", severity: "major", problem: "No buffer before Magic show", fix: "Add 10 minutes", source: "ai", resolved: true }],
      },
      { round: 2, verdict: "approve", summary: "Good to go.", issues: [] },
    ],
    risks: ["Rain on the day"],
    status: "approved",
    rounds: 2,
    verified: true,
    remainingIssues: [],
    revisionLog: [],
    ...overrides,
  };
}
