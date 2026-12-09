// Deterministic checks the Devil's Advocate runs before its AI review.
// These catch the mistakes LLMs make most: arithmetic, overlapping times, impossible deadlines.

import type { EventInput, EventPlan, Issue, ScheduleItem } from "./types";

export function toMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm ?? "");
  if (!m) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function daysUntil(dateIso: string, from = new Date()): number {
  const target = new Date(`${dateIso}T00:00:00`);
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

const money = (n: number, currency: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);

let counter = 0;
const issue = (i: Omit<Issue, "id" | "source">): Issue => ({ ...i, id: `R${++counter}`, source: "rule" });

const FOOD = /food|cater|meal|lunch|dinner|snack|refresh|cake|beverage|drink/i;

function scheduleIssues(input: EventInput, items: ScheduleItem[]): Issue[] {
  const out: Issue[] = [];
  if (items.length === 0) {
    return [issue({ section: "schedule", severity: "critical", problem: "The schedule is empty.", fix: "Create a full timed schedule for the event hours." })];
  }
  const open = toMinutes(input.startTime || "10:00");
  const close = toMinutes(input.endTime || "18:00");
  const sorted = [...items].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));

  for (const it of sorted) {
    const s = toMinutes(it.start);
    const e = toMinutes(it.end);
    if (Number.isNaN(s) || Number.isNaN(e)) {
      out.push(issue({ section: "schedule", severity: "major", problem: `"${it.title}" has an invalid time (${it.start}–${it.end}).`, fix: `Give "${it.title}" valid 24h HH:MM start and end times.` }));
      continue;
    }
    if (e <= s) {
      out.push(issue({ section: "schedule", severity: "critical", problem: `"${it.title}" ends (${it.end}) before or when it starts (${it.start}).`, fix: `Set an end time after ${it.start} for "${it.title}".` }));
    }
    if (s < open - 120 || e > close + 60) {
      out.push(issue({ section: "schedule", severity: "major", problem: `"${it.title}" (${it.start}–${it.end}) falls outside event hours ${input.startTime}–${input.endTime}.`, fix: `Move "${it.title}" inside the event hours (setup may start up to 2h early, wrap-up up to 1h late).` }));
    }
  }
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    const prevEnd = toMinutes(prev.end);
    const curStart = toMinutes(cur.start);
    if (curStart < prevEnd) {
      out.push(issue({ section: "schedule", severity: "major", problem: `"${cur.title}" (${cur.start}) clashes with "${prev.title}" which runs until ${prev.end}.`, fix: `Re-time "${cur.title}" to start at or after ${prev.end}, or shorten "${prev.title}".` }));
    } else if (curStart - prevEnd > 90) {
      out.push(issue({ section: "schedule", severity: "minor", problem: `Unplanned ${curStart - prevEnd}-minute gap between "${prev.title}" and "${cur.title}".`, fix: `Fill or shorten the gap after "${prev.title}".` }));
    }
  }
  return out;
}

function budgetIssues(input: EventInput, plan: EventPlan): Issue[] {
  const out: Issue[] = [];
  const { lines, reserve } = plan.budget;
  const c = input.currency;
  if (lines.length === 0) {
    return [issue({ section: "budget", severity: "critical", problem: "The budget has no categories.", fix: "Split the full budget into categories plus a reserve." })];
  }
  const allocated = lines.reduce((s, l) => s + l.amount, 0);
  if (allocated + reserve > input.budget) {
    out.push(issue({ section: "budget", severity: "critical", problem: `Overspend: categories (${money(allocated, c)}) + reserve (${money(reserve, c)}) = ${money(allocated + reserve, c)}, which is over the ${money(input.budget, c)} budget.`, fix: `Cut categories by at least ${money(allocated + reserve - input.budget, c)} so lines + reserve <= ${money(input.budget, c)}.` }));
  }
  if (reserve < input.budget * 0.04) {
    out.push(issue({ section: "budget", severity: "major", problem: `Contingency reserve is only ${money(reserve, c)} (${((reserve / input.budget) * 100).toFixed(1)}% of budget).`, fix: `Keep a reserve of 5-10% (${money(input.budget * 0.05, c)}–${money(input.budget * 0.1, c)}) by trimming the largest category.` }));
  }
  for (const l of lines) {
    if (!(l.amount > 0)) {
      out.push(issue({ section: "budget", severity: "major", problem: `"${l.category}" has no money allocated.`, fix: `Give "${l.category}" a realistic amount or remove it.` }));
    }
  }
  const food = lines.filter((l) => FOOD.test(l.category));
  if (food.length === 0) {
    out.push(issue({ section: "budget", severity: "major", problem: `No food or refreshments budget for ${input.guests} guests.`, fix: "Add a food & beverages line sized to the guest count." }));
  } else {
    const perGuest = food.reduce((s, l) => s + l.amount, 0) / Math.max(1, input.guests);
    if (c === "INR" && perGuest < 80) {
      out.push(issue({ section: "budget", severity: "major", problem: `Food budget works out to only ${money(perGuest, c)} per guest, which is unrealistic.`, fix: `Raise food to at least ${money(120 * input.guests, c)} (about ₹120+/guest) or reduce other categories.` }));
    }
  }
  return out;
}

function foodShareIssues(input: EventInput, plan: EventPlan): Issue[] {
  const foodAmount = plan.budget.lines
    .filter((line) => FOOD.test(line.category))
    .reduce((sum, line) => sum + line.amount, 0);
  if (input.budget <= 0 || foodAmount / input.budget <= 0.4) return [];
  return [
    issue({
      section: "budget",
      severity: "major",
      problem: `Food and catering take ${(foodAmount / input.budget * 100).toFixed(1)}% of the total budget, above the 40% limit.`,
      fix: `Reduce food and catering spending to at most ${money(input.budget * 0.4, input.currency)} (40% of the total budget).`,
    }),
  ];
}

function essentialChecklistIssues(input: EventInput, plan: EventPlan): Issue[] {
  const text = plan.checklist.map((item) => `${item.task} ${item.category}`).join(" ").toLowerCase();
  const required: { name: string; matches: RegExp; fix: string }[] = [
    {
      name: "venue",
      matches: /\b(venue|location|hall|site|premises|facility|auditorium|room|space|campus)\b/i,
      fix: "Add a checklist task to book and confirm the event venue.",
    },
    {
      name: "food/catering",
      matches: FOOD,
      fix: "Add a checklist task to arrange and confirm food or catering for the guests.",
    },
    {
      name: "invitations/registration/promotion",
      matches: /\b(invitation|invitations|invite|invites|registration|register|promotion|promote|marketing|publicity|outreach)\b/i,
      fix: "Add a checklist task to send invitations, open registration, or promote the event.",
    },
    {
      name: "first aid/medical",
      matches: /\b(first aid|medical|medic|health|ambulance)\b/i,
      fix: "Add a checklist task to arrange first-aid supplies and medical support for the event.",
    },
  ];
  if (/\b(college|fest|university)\b/i.test(input.eventType)) {
    required.push({
      name: "college-authority permission/approval",
      matches: /(?=.*\b(permission|approval|authorize|authorization)\b)(?=.*\b(college|university|campus|authorit(?:y|ies)|administration|dean)\b)/i,
      fix: "Add a checklist task to obtain event permission or approval from the college/university authorities.",
    });
  }

  return required
    .filter((requirement) => !requirement.matches.test(text))
    .map((requirement) =>
      issue({
        section: "checklist",
        severity: "major",
        problem: `The checklist is missing an essential task for ${requirement.name}.`,
        fix: requirement.fix,
      }),
    );
}

function checklistIssues(input: EventInput, plan: EventPlan): Issue[] {
  const out: Issue[] = [];
  const items = plan.checklist;
  const left = daysUntil(input.date);
  if (items.length < 6) {
    out.push(issue({ section: "checklist", severity: items.length === 0 ? "critical" : "major", problem: `Checklist has only ${items.length} tasks — too thin to run an event.`, fix: "Expand to at least 10 concrete tasks across venue, food, logistics, promotion and day-of operations." }));
  }
  const late = items.filter((t) => t.dueDaysBefore > left);
  if (late.length > 0 && left >= 0) {
    out.push(issue({ section: "checklist", severity: "major", problem: `${late.length} task(s) are already overdue — they were due more than ${left} days before the event (e.g. "${late[0].task}", due ${late[0].dueDaysBefore} days before).`, fix: `Compress these deadlines to at most ${left} days before the event, starting with the highest-priority bookings.` }));
  }
  if (items.some((t) => t.dueDaysBefore < 0)) {
    out.push(issue({ section: "checklist", severity: "minor", problem: "Some tasks are due after the event.", fix: "Use 0 for event-day tasks; post-event tasks are out of scope." }));
  }
  const text = items.map((t) => `${t.task} ${t.category}`.toLowerCase()).join(" | ");
  const uncovered = plan.budget.lines.filter((l) => {
    const words = l.category.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3);
    return words.length > 0 && !words.some((w) => text.includes(w.slice(0, 5)));
  });
  if (uncovered.length > 0) {
    out.push(issue({ section: "checklist", severity: "minor", problem: `No checklist task covers budget categories: ${uncovered.map((u) => u.category).join(", ")}.`, fix: `Add a booking/purchase task for each: ${uncovered.map((u) => u.category).join(", ")}.` }));
  }
  return [...out, ...essentialChecklistIssues(input, plan)];
}

/** Minimum realistic spend per guest for a hosted event in India (venue share + basic food). */
export const MIN_INR_PER_GUEST = 150;

/** Problems with the brief itself, which no amount of re-planning can fix. */
export function feasibilityIssues(input: EventInput): Issue[] {
  if (input.currency !== "INR" || input.guests <= 0) return [];
  const perGuest = input.budget / input.guests;
  if (perGuest >= MIN_INR_PER_GUEST) return [];
  const maxGuests = Math.floor(input.budget / MIN_INR_PER_GUEST);
  return [
    issue({
      section: "budget",
      severity: "critical",
      unfixable: true,
      problem: `The budget is not realistic: ${money(input.budget, input.currency)} for ${input.guests} guests is only ${money(perGuest, input.currency)} per guest, below the ~${money(MIN_INR_PER_GUEST, input.currency)} per guest a basic hosted event needs.`,
      fix: `Raise the budget to at least ${money(MIN_INR_PER_GUEST * input.guests, input.currency)}, cut the guest list to about ${maxGuests}, or make it a no-food / potluck event. The plan below is the best possible within the current limit.`,
    }),
  ];
}

/** Run every rule check. Returns issues sorted most severe first. */
export function runRuleChecks(input: EventInput, plan: EventPlan): Issue[] {
  const order = { critical: 0, major: 1, minor: 2 } as const;
  return [
    ...feasibilityIssues(input),
    ...budgetIssues(input, plan),
    ...foodShareIssues(input, plan),
    ...scheduleIssues(input, plan.schedule),
    ...checklistIssues(input, plan),
  ].sort((a, b) => order[a.severity] - order[b.severity]);
}
