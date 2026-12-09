import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enforceBudget, runTrio, runWhatIf, sectionWaves } from "./orchestrator";
import { readiness } from "./readiness";
import type { AgentEvent, EventInput, EventPlan, PlanStep } from "./types";

// ---------- fixtures: a birthday plan that passes every rule check ----------
const future = new Date(Date.now() + 60 * 86_400_000);
const date = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, "0")}-${String(future.getDate()).padStart(2, "0")}`;
const input: EventInput = {
  eventType: "Birthday party",
  date,
  budget: 20000,
  guests: 20,
  currency: "INR",
  city: "Pune",
  startTime: "16:00",
  endTime: "20:00",
};

const MASTERMIND = {
  analysis: "Small birthday party; keep it simple and within budget.",
  assumptions: ["Venue not yet booked"],
  steps: [
    { id: "S1", section: "budget", title: "Split the budget", instructions: "Split ₹20,000 with a 5-10% reserve.", dependsOn: [] },
    { id: "S2", section: "schedule", title: "Plan the evening", instructions: "16:00-20:00, no overlaps.", dependsOn: ["S1"] },
    { id: "S3", section: "checklist", title: "Prep checklist", instructions: "Cover every budget line.", dependsOn: ["S1", "S2"] },
  ],
};
const BUDGET = {
  lines: [
    { category: "Venue", amount: 5000 },
    { category: "Catering", amount: 6000 },
    { category: "Decor", amount: 3000 },
    { category: "Entertainment", amount: 3000 },
    { category: "Return gifts", amount: 1500 },
  ],
  reserve: 1500,
  note: "Catering is the biggest line.",
};
const SCHEDULE = {
  items: [
    { start: "16:00", end: "16:30", title: "Welcome", owner: "Host" },
    { start: "16:30", end: "17:30", title: "Games", owner: "Entertainer" },
    { start: "17:30", end: "18:00", title: "Cake cutting", owner: "Host" },
    { start: "18:00", end: "19:00", title: "Dinner", owner: "Caterer" },
    { start: "19:00", end: "20:00", title: "Dance and goodbyes", owner: "Host" },
  ],
  note: "Fits the 4-hour window.",
};
const CHECKLIST = {
  items: [
    { task: "Book the venue hall", category: "Venue", dueDaysBefore: 30, priority: "high" },
    { task: "Confirm catering menu", category: "Catering", dueDaysBefore: 14, priority: "high" },
    { task: "Buy decor and balloons", category: "Decor", dueDaysBefore: 7, priority: "medium" },
    { task: "Book entertainment (magician)", category: "Entertainment", dueDaysBefore: 21, priority: "medium" },
    { task: "Order return gifts", category: "Gifts", dueDaysBefore: 10, priority: "low" },
    { task: "Send invitations", category: "Invitations", dueDaysBefore: 20, priority: "high" },
    { task: "Pack a first aid kit", category: "Safety", dueDaysBefore: 1, priority: "medium" },
  ],
  note: "Ordered by lead time.",
};
const APPROVE = { verdict: "approve", summary: "Solid plan.", issues: [], risks: ["Rain on the day"] };
const REVISE = {
  verdict: "revise",
  summary: "No sound for games and dance.",
  issues: [
    {
      stepId: "S1",
      section: "budget",
      severity: "major",
      problem: "No budget for a sound system.",
      fix: "Add ₹1,000 for sound and take it from decor.",
    },
  ],
  risks: [],
};
const FIXED_BUDGET = {
  lines: [
    { category: "Venue", amount: 5000 },
    { category: "Catering", amount: 6000 },
    { category: "Decor", amount: 2000 },
    { category: "Entertainment", amount: 3000 },
    { category: "Return gifts", amount: 1500 },
    { category: "Sound system", amount: 1000 },
  ],
  reserve: 1500,
  note: "Moved ₹1,000 from decor to sound.",
  fixNotes: ["A1-1: added a ₹1,000 sound line, decor cut to ₹2,000"],
};
// the sound line needs a checklist task, or the coverage rule flags it
const FIXED_CHECKLIST = {
  ...CHECKLIST,
  items: [...CHECKLIST.items, { task: "Rent a sound system", category: "Sound", dueDaysBefore: 5, priority: "medium" }],
};

// ---------- mocked /api/agent ----------
type Reply = Record<string, unknown>;
function mockAgents(reviews: Reply[], extra: { fixBudget?: Reply } = {}) {
  const calls: string[] = [];
  let review = 0;
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { role: string; messages: { content: string }[] };
    const msg = body.messages[0].content;
    calls.push(body.role);
    let out: Reply;
    if (body.role === "mastermind") out = MASTERMIND;
    else if (body.role === "devils_advocate") out = reviews[Math.min(review++, reviews.length - 1)];
    else if (body.role === "workhorse_fix") out = msg.includes("CURRENT BUDGET") ? (extra.fixBudget ?? BUDGET) : FIXED_CHECKLIST;
    else if (msg.includes("BUDGET SECTION")) out = BUDGET;
    else if (msg.includes("SCHEDULE SECTION")) out = SCHEDULE;
    else out = review > 0 ? FIXED_CHECKLIST : CHECKLIST;
    return new Response(JSON.stringify({ text: JSON.stringify(out), model: "mock" }), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

describe("runTrio", () => {
  beforeEach(() => vi.unstubAllGlobals());
  afterEach(() => vi.unstubAllGlobals());

  it("approves and verifies a clean plan in round 1 without any fixes", async () => {
    const { calls } = mockAgents([APPROVE]);
    const events: AgentEvent[] = [];
    const result = await runTrio(input, (e) => events.push(e));

    expect(result.verified).toBe(true);
    expect(result.status).toBe("approved");
    expect(result.rounds).toBe(1);
    expect(result.revisionLog).toEqual([]);
    expect(calls.filter((c) => c === "workhorse_fix")).toHaveLength(0);
    expect(events.some((e) => e.kind === "fix")).toBe(false);
    expect(events.filter((e) => e.text.startsWith("Mastermind assigned"))).toHaveLength(3);
    expect(events.at(-1)?.kind).toBe("final");
    expect(events.some((e) => e.kind === "round" && (e.data as { phase: string }).phase === "verified")).toBe(true);
  });

  it("sends a flagged step back to the Workhorse and logs before -> after changes", async () => {
    const { calls } = mockAgents([REVISE, APPROVE], { fixBudget: FIXED_BUDGET });
    const events: AgentEvent[] = [];
    const result = await runTrio(input, (e) => events.push(e));

    // only the budget was sent back
    expect(calls.filter((c) => c === "workhorse_fix")).toEqual(["workhorse_fix"]);
    expect(result.rounds).toBe(2);
    expect(result.reviews[0].verdict).toBe("revise");
    expect(result.reviews[1].verdict).toBe("approve");
    expect(result.reviews[0].issues[0]).toMatchObject({ source: "ai", stepId: "S1", resolved: true });

    const decor = result.revisionLog.find((r) => r.label === "Decor");
    expect(decor).toMatchObject({ before: "₹3,000", after: "₹2,000", section: "budget", by: "workhorse" });
    expect(result.revisionLog.some((r) => r.label === "Sound system" && r.note === "new line")).toBe(true);
    expect(events.filter((e) => e.kind === "fix").length).toBeGreaterThan(0);
    expect(events.filter((e) => e.kind === "issue").map((e) => e.text)).toContain("No budget for a sound system.");
    expect(result.plan.budget.lines.find((l) => l.category === "Decor")?.amount).toBe(2000);
  });

  it("keeps going with rule checks when the Devil's Advocate call fails", async () => {
    mockAgents([APPROVE]);
    const original = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (JSON.parse(String(init.body)).role === "devils_advocate") {
        return new Response(JSON.stringify({ error: "bad request" }), { status: 400 });
      }
      return original(url, init);
    });
    const events: AgentEvent[] = [];
    const result = await runTrio(input, (e) => events.push(e));
    expect(events.some((e) => e.kind === "error" && e.text.includes("AI review failed"))).toBe(true);
    expect(result.verified).toBe(true); // rules pass, nothing critical
  });

  it("fixes a plain overspend in code instead of calling the Workhorse", async () => {
    const over = { ...BUDGET, lines: [...BUDGET.lines, { category: "Photographer", amount: 4000 }] }; // ₹22,000 > ₹20,000
    const { calls } = mockAgents([APPROVE]);
    const original = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.role === "workhorse" && body.messages[0].content.includes("BUDGET SECTION")) {
        calls.push("workhorse");
        return new Response(JSON.stringify({ text: JSON.stringify(over), model: "mock" }), { status: 200 });
      }
      return original(url, init);
    });
    const result = await runTrio(input, () => {});
    expect(calls).not.toContain("workhorse_fix");
    expect(result.revisionLog.some((r) => r.by === "system" && r.label === "Total planned")).toBe(true);
    const total = result.plan.budget.lines.reduce((n, l) => n + l.amount, 0) + result.plan.budget.reserve;
    expect(total).toBeLessThanOrEqual(input.budget);
  });

  it("reuses the last review instead of calling the Devil's Advocate when a fix changed nothing", async () => {
    const { calls } = mockAgents([REVISE, REVISE, REVISE], { fixBudget: BUDGET });
    const events: AgentEvent[] = [];
    await runTrio(input, (e) => events.push(e));
    expect(calls.filter((c) => c === "devils_advocate")).toHaveLength(1);
    expect(events.some((e) => e.text.includes("previous review still stands"))).toBe(true);
  });

  it("stops the whole run when the daily AI quota is used up", async () => {
    const { calls } = mockAgents([APPROVE]);
    const original = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (JSON.parse(String(init.body)).role === "devils_advocate") {
        calls.push("devils_advocate");
        return new Response(JSON.stringify({ error: "Today's free AI quota is used up.", quota: "daily" }), { status: 429 });
      }
      return original(url, init);
    });
    await expect(runTrio(input, () => {})).rejects.toThrow(/quota/);
    expect(calls.filter((c) => c === "devils_advocate")).toHaveLength(1); // no retries
  });

  it("stops when cancelled", async () => {
    mockAgents([APPROVE]);
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(runTrio(input, () => {}, ctrl.signal)).rejects.toThrow();
  });
});

describe("sectionWaves", () => {
  const step = (id: string, section: PlanStep["section"], dependsOn: string[] = []): PlanStep => ({
    id,
    section,
    title: id,
    instructions: "",
    assignee: "workhorse",
    status: "pending",
    dependsOn,
  });

  it("orders sections by dependency, at most 2 at a time", () => {
    const waves = sectionWaves([step("S1", "budget"), step("S2", "schedule"), step("S3", "checklist", ["S1", "S2"])]);
    expect(waves).toEqual([["budget", "schedule"], ["checklist"]]);
    expect(waves.every((w) => w.length <= 2)).toBe(true);
  });

  it("runs a dependent schedule after the budget", () => {
    expect(sectionWaves([step("S1", "budget"), step("S2", "schedule", ["S1"]), step("S3", "checklist", ["S2"])])).toEqual([
      ["budget"],
      ["schedule"],
      ["checklist"],
    ]);
  });
});

describe("enforceBudget (safety net)", () => {
  it("scales lines down proportionally when the plan is over budget and logs a system fix", () => {
    const plan: EventPlan = {
      schedule: [],
      checklist: [],
      budget: {
        total: 20000,
        currency: "INR",
        reserve: 1000,
        lines: [
          { id: "B1", category: "Venue", amount: 12000, percent: 60 },
          { id: "B2", category: "Catering", amount: 10000, percent: 50 },
        ],
      },
    };
    const log = enforceBudget(plan, input, 2);
    const total = plan.budget.lines.reduce((n, l) => n + l.amount, 0) + plan.budget.reserve;
    expect(total).toBeLessThanOrEqual(20000);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ by: "system", section: "budget", before: "₹23,000" });
  });

  it("does nothing when the plan is within budget", () => {
    const plan: EventPlan = {
      schedule: [],
      checklist: [],
      budget: { total: 20000, currency: "INR", reserve: 1000, lines: [{ id: "B1", category: "Venue", amount: 5000, percent: 25 }] },
    };
    expect(enforceBudget(plan, input, 1)).toEqual([]);
  });
});

describe("disaster drills", () => {
  beforeEach(() => vi.unstubAllGlobals());
  afterEach(() => vi.unstubAllGlobals());

  it("re-plans the current plan around a drill and records it on the result", async () => {
    mockAgents([APPROVE]);
    const first = await runTrio(input, () => {});
    const { fetchMock } = mockAgents([APPROVE]);
    const events: AgentEvent[] = [];
    const drilled = await runWhatIf(
      first,
      { budget: input.budget, guests: input.guests, drill: { title: "It rains", scenario: "Heavy rain all day." } },
      (e) => events.push(e),
    );
    expect(drilled.whatIf?.drill).toBe("It rains");
    expect(drilled.input.budget).toBe(input.budget);
    expect(events[0].text).toContain("Disaster drill: It rains");
    const mmPrompt = fetchMock.mock.calls
      .map(([, init]) => JSON.parse(String((init as RequestInit).body)) as { role: string; messages: { content: string }[] })
      .find((b) => b.role === "mastermind")!.messages[0].content;
    expect(mmPrompt).toContain("WHAT WENT WRONG");
    expect(mmPrompt).toContain("Heavy rain all day.");
  });
});

describe("readiness score", () => {
  beforeEach(() => vi.unstubAllGlobals());
  afterEach(() => vi.unstubAllGlobals());

  it("scores a clean verified plan high, out of four 25-point parts", async () => {
    mockAgents([APPROVE]);
    const result = await runTrio(input, () => {});
    const r = readiness(result);
    expect(r.parts.map((p) => p.key)).toEqual(["budget", "timing", "risks", "essentials"]);
    expect(r.score).toBe(r.parts.reduce((s, p) => s + p.score, 0));
    expect(r.score).toBeGreaterThanOrEqual(70);
    expect(r.parts.find((p) => p.key === "risks")!.score).toBe(25);
  });

  it("drops budget health when the plan overspends and risks when open issues remain", async () => {
    mockAgents([APPROVE]);
    const result = await runTrio(input, () => {});
    const clean = readiness(result);
    const broken = structuredClone(result);
    broken.plan.budget.lines[0].amount += 10000;
    broken.remainingIssues = [{ id: "A1-1", section: "schedule", severity: "major", problem: "No rain plan", fix: "Add one", source: "ai" }];
    const r = readiness(broken);
    expect(r.parts.find((p) => p.key === "budget")!.score).toBeLessThan(clean.parts.find((p) => p.key === "budget")!.score);
    expect(r.parts.find((p) => p.key === "risks")!.score).toBe(18);
    expect(r.score).toBeLessThan(clean.score);
  });
});
