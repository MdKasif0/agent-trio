import { describe, expect, it } from "vitest";
import type { BudgetLine, ChecklistItem, EventInput, EventPlan, ScheduleItem } from "./types";
import { daysUntil, runRuleChecks, toMinutes } from "./validators";

const futureDate = "2099-12-31";
const input = (overrides: Partial<EventInput> = {}): EventInput => ({
  eventType: "Community Meetup",
  date: futureDate,
  budget: 100_000,
  guests: 100,
  currency: "INR",
  startTime: "10:00",
  endTime: "18:00",
  ...overrides,
});

const budgetLines: BudgetLine[] = [
  { id: "B1", category: "Venue", amount: 30_000, percent: 30 },
  { id: "B2", category: "Catering", amount: 20_000, percent: 20 },
  { id: "B3", category: "Promotion", amount: 10_000, percent: 10 },
  { id: "B4", category: "Medical supplies", amount: 1_000, percent: 1 },
];

const checklist: ChecklistItem[] = [
  { id: "C1", task: "Book the event venue", category: "Venue", dueDaysBefore: 30, priority: "high" },
  { id: "C2", task: "Confirm catering", category: "Food", dueDaysBefore: 15, priority: "high" },
  { id: "C3", task: "Promote event registration", category: "Promotion", dueDaysBefore: 20, priority: "medium" },
  { id: "C4", task: "Prepare first aid and medical support", category: "Safety", dueDaysBefore: 5, priority: "high" },
  { id: "C5", task: "Confirm event setup", category: "Operations", dueDaysBefore: 10, priority: "medium" },
  { id: "C6", task: "Test audio equipment", category: "Production", dueDaysBefore: 2, priority: "medium" },
  { id: "C7", task: "Brief event volunteers", category: "Operations", dueDaysBefore: 1, priority: "medium" },
  { id: "C8", task: "Prepare name badges", category: "Guest services", dueDaysBefore: 3, priority: "low" },
  { id: "C9", task: "Check registration list", category: "Registration", dueDaysBefore: 1, priority: "medium" },
  { id: "C10", task: "Clean up the venue", category: "Venue", dueDaysBefore: 0, priority: "low" },
];

const schedule: ScheduleItem[] = [
  { id: "T1", start: "10:00", end: "11:00", title: "Welcome" },
  { id: "T2", start: "11:30", end: "12:30", title: "Workshop" },
];

const plan = (overrides: Partial<EventPlan> = {}): EventPlan => ({
  schedule: [...schedule],
  budget: { total: 100_000, currency: "INR", lines: budgetLines.map((line) => ({ ...line })), reserve: 5_000 },
  checklist: checklist.map((item) => ({ ...item })),
  ...overrides,
});

const ruleIssue = (
  eventInput: EventInput,
  eventPlan: EventPlan,
  matches: string,
) => runRuleChecks(eventInput, eventPlan).find((issue) => issue.problem.toLowerCase().includes(matches.toLowerCase()));

describe("utility helpers", () => {
  it("converts valid 24-hour times and rejects malformed values", () => {
    expect(toMinutes("13:45")).toBe(825);
    expect(Number.isNaN(toMinutes("not a time"))).toBe(true);
  });

  it("counts calendar days until the target date", () => {
    expect(daysUntil("2099-12-31", new Date(2099, 11, 30))).toBe(1);
  });
});

describe("schedule rules", () => {
  it("passes a non-empty, valid, in-hours schedule with no clashes or long gaps", () => {
    expect(runRuleChecks(input(), plan())).toEqual([]);
  });

  it("flags an empty schedule as critical", () => {
    const issue = ruleIssue(input(), plan({ schedule: [] }), "schedule is empty");
    expect(issue).toMatchObject({ section: "schedule", severity: "critical" });
  });

  it("flags invalid schedule times as major", () => {
    const issue = ruleIssue(input(), plan({ schedule: [{ id: "T1", start: "noon", end: "13:00", title: "Welcome" }] }), "invalid time");
    expect(issue).toMatchObject({ section: "schedule", severity: "major" });
  });

  it("flags an end time that is not after its start as critical", () => {
    const issue = ruleIssue(input(), plan({ schedule: [{ id: "T1", start: "11:00", end: "11:00", title: "Welcome" }] }), "ends");
    expect(issue).toMatchObject({ section: "schedule", severity: "critical" });
  });

  it("flags schedule items outside event hours as major", () => {
    const issue = ruleIssue(input(), plan({ schedule: [{ id: "T1", start: "07:00", end: "08:00", title: "Welcome" }] }), "falls outside event hours");
    expect(issue).toMatchObject({ section: "schedule", severity: "major" });
  });

  it("flags overlapping schedule items as major", () => {
    const issue = ruleIssue(input(), plan({
      schedule: [
        { id: "T1", start: "10:00", end: "11:30", title: "Welcome" },
        { id: "T2", start: "11:00", end: "12:00", title: "Workshop" },
      ],
    }), "clashes");
    expect(issue).toMatchObject({ section: "schedule", severity: "major" });
  });

  it("flags unplanned gaps longer than 90 minutes as minor", () => {
    const issue = ruleIssue(input(), plan({
      schedule: [
        { id: "T1", start: "10:00", end: "11:00", title: "Welcome" },
        { id: "T2", start: "13:00", end: "14:00", title: "Workshop" },
      ],
    }), "unplanned 120-minute gap");
    expect(issue).toMatchObject({ section: "schedule", severity: "minor" });
  });
});

describe("budget rules", () => {
  it("flags an empty budget as critical", () => {
    const issue = ruleIssue(input(), plan({ budget: { total: 100_000, currency: "INR", lines: [], reserve: 5_000 } }), "budget has no categories");
    expect(issue).toMatchObject({ section: "budget", severity: "critical" });
  });

  it("flags categories plus reserve exceeding the total as critical", () => {
    const lines = budgetLines.map((line) => ({ ...line }));
    lines[0].amount = 90_000;
    const issue = ruleIssue(input(), plan({ budget: { total: 100_000, currency: "INR", lines, reserve: 5_000 } }), "overspend");
    expect(issue).toMatchObject({ section: "budget", severity: "critical" });
  });

  it("passes a reserve at or above the minimum threshold", () => {
    const current = plan();
    current.budget.reserve = 4_000;
    expect(ruleIssue(input(), current, "contingency reserve")).toBeUndefined();
  });

  it("flags an undersized contingency reserve as major", () => {
    const current = plan();
    current.budget.reserve = 3_000;
    const issue = ruleIssue(input(), current, "contingency reserve");
    expect(issue).toMatchObject({ section: "budget", severity: "major" });
  });

  it("flags budget lines without a positive allocation as major", () => {
    const lines = budgetLines.map((line) => ({ ...line }));
    lines[0].amount = 0;
    const issue = ruleIssue(input(), plan({ budget: { total: 100_000, currency: "INR", lines, reserve: 5_000 } }), "has no money allocated");
    expect(issue).toMatchObject({ section: "budget", severity: "major" });
  });

  it("flags a budget with no food category as major", () => {
    const lines = budgetLines.filter((line) => line.category !== "Catering");
    const issue = ruleIssue(input(), plan({ budget: { total: 100_000, currency: "INR", lines, reserve: 5_000 } }), "no food or refreshments budget");
    expect(issue).toMatchObject({ section: "budget", severity: "major" });
  });

  it("flags too little INR food budget per guest as major", () => {
    const lines = budgetLines.map((line) => ({ ...line }));
    lines[1].amount = 7_000;
    const issue = ruleIssue(input(), plan({ budget: { total: 100_000, currency: "INR", lines, reserve: 5_000 } }), "only");
    expect(issue).toMatchObject({ section: "budget", severity: "major" });
  });

  it("passes food spending at 40% of budget and flags a larger share as major", () => {
    const passLines = budgetLines.map((line) => ({ ...line }));
    passLines[1].amount = 40_000;
    expect(ruleIssue(input(), plan({ budget: { total: 100_000, currency: "INR", lines: passLines, reserve: 5_000 } }), "food and catering take")).toBeUndefined();

    const failLines = budgetLines.map((line) => ({ ...line }));
    failLines[1].amount = 50_000;
    const issue = ruleIssue(input(), plan({ budget: { total: 100_000, currency: "INR", lines: failLines, reserve: 5_000 } }), "food and catering take");
    expect(issue).toMatchObject({ section: "budget", severity: "major" });
  });
});

describe("checklist rules", () => {
  it("passes checklist size, deadlines, and coverage when tasks are complete", () => {
    expect(runRuleChecks(input(), plan())).toEqual([]);
  });

  it("flags fewer than six checklist tasks as major", () => {
    const issue = ruleIssue(input(), plan({ checklist: checklist.slice(0, 5).map((item) => ({ ...item })) }), "checklist has only 5 tasks");
    expect(issue).toMatchObject({ section: "checklist", severity: "major" });
  });

  it("flags a completely empty checklist as critical", () => {
    const issue = ruleIssue(input(), plan({ checklist: [] }), "checklist has only 0 tasks");
    expect(issue).toMatchObject({ section: "checklist", severity: "critical" });
  });

  it("flags an overdue deadline as major", () => {
    const eventDate = new Date();
    eventDate.setDate(eventDate.getDate() + 3);
    const date = `${eventDate.getFullYear()}-${String(eventDate.getMonth() + 1).padStart(2, "0")}-${String(eventDate.getDate()).padStart(2, "0")}`;
    const tasks = checklist.map((item) => ({ ...item, dueDaysBefore: 0 }));
    tasks[0].dueDaysBefore = 10;
    const issue = ruleIssue(input({ date }), plan({ checklist: tasks }), "already overdue");
    expect(issue).toMatchObject({ section: "checklist", severity: "major" });
  });

  it("flags tasks due after the event as minor", () => {
    const tasks = checklist.map((item) => ({ ...item }));
    tasks[0].dueDaysBefore = -1;
    const issue = ruleIssue(input(), plan({ checklist: tasks }), "due after the event");
    expect(issue).toMatchObject({ section: "checklist", severity: "minor" });
  });

  it("flags budget categories not covered by checklist tasks as minor", () => {
    const lines = [...budgetLines.map((line) => ({ ...line })), { id: "B5", category: "Drone rental", amount: 2_000, percent: 2 }];
    const issue = ruleIssue(input(), plan({ budget: { total: 100_000, currency: "INR", lines, reserve: 5_000 } }), "no checklist task covers budget categories");
    expect(issue).toMatchObject({ section: "checklist", severity: "minor" });
  });

  it.each([
    ["venue", "book and confirm the event venue", ["C1", "C10"]],
    ["food/catering", "arrange and confirm food or catering", ["C2"]],
    ["invitations/registration/promotion", "send invitations, open registration, or promote", ["C3", "C9"]],
    ["first aid/medical", "arrange first-aid supplies and medical support", ["C4"]],
  ])("requires the %s essential task and provides a specific fix", (name, expectedFix, missingIds) => {
    const tasks = checklist.filter((item) => !missingIds.includes(item.id));
    const issue = ruleIssue(input(), plan({ checklist: tasks }), `missing an essential task for ${name}`);
    expect(issue).toMatchObject({ section: "checklist", severity: "major" });
    expect(issue?.fix).toContain(expectedFix);
  });

  it("requires college approval for college, fest, and university events", () => {
    const withoutAuthorityApproval = checklist.map((item) => ({ ...item }));
    const withoutApproval = plan({ checklist: withoutAuthorityApproval });
    expect(ruleIssue(input({ eventType: "Community Meetup" }), withoutApproval, "college-authority")).toBeUndefined();

    for (const eventType of ["College Open Day", "Spring Fest", "University Research Day"]) {
      const issue = ruleIssue(input({ eventType }), plan({ checklist: withoutAuthorityApproval }), "college-authority");
      expect(issue).toMatchObject({ section: "checklist", severity: "major" });
      expect(issue?.fix).toContain("obtain event permission or approval from the college/university authorities");
    }

    const approvedTasks = [
      ...withoutAuthorityApproval,
      { id: "C11", task: "Obtain college approval", category: "Administration", dueDaysBefore: 20, priority: "high" as const },
    ];
    expect(ruleIssue(input({ eventType: "College Open Day" }), plan({ checklist: approvedTasks }), "college-authority")).toBeUndefined();
  });
});

describe("feasibilityIssues", () => {
  it("flags an impossible budget as a critical, unfixable issue", async () => {
    const { feasibilityIssues } = await import("./validators");
    const issues = feasibilityIssues({ eventType: "Party", date: "2030-01-01", budget: 2000, guests: 100, currency: "INR" });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ severity: "critical", unfixable: true, section: "budget" });
    expect(issues[0].problem).toContain("not realistic");
    expect(issues[0].fix).toContain("13"); // 2000 / 150 = 13 guests
  });

  it("accepts a realistic budget", async () => {
    const { feasibilityIssues } = await import("./validators");
    expect(feasibilityIssues({ eventType: "Party", date: "2030-01-01", budget: 15000, guests: 30, currency: "INR" })).toEqual([]);
  });
});
