// The Agent Trio loop: Mastermind plans -> Workhorse executes -> Devil's Advocate audits -> fixes go back.

import { z } from "zod";
import { chatJSON, setRateLimitListener } from "./agentClient";
import { BUDGET_FORMAT, CHECKLIST_FORMAT, SCHEDULE_FORMAT, describeEvent } from "./prompts";
import type {
  AgentEvent,
  AgentName,
  BudgetPlan,
  ChecklistItem,
  EventInput,
  EventPlan,
  FinalResult,
  Issue,
  PlanStep,
  ReviewResult,
  ScheduleItem,
  Section,
} from "./types";
import { daysUntil, runRuleChecks, toMinutes } from "./validators";

const MAX_REVISIONS = 2;

// ---------- schemas (lenient: coerce numbers, default optional bits) ----------
const SectionZ = z.enum(["schedule", "budget", "checklist"]);
const MastermindZ = z.object({
  analysis: z.string().default(""),
  assumptions: z.array(z.string()).default([]),
  steps: z
    .array(z.object({ id: z.string().optional(), section: SectionZ, title: z.string(), instructions: z.string(), dependsOn: z.array(z.string()).default([]) }))
    .min(3),
});
const ScheduleZ = z.object({
  items: z.array(
    z.object({
      start: z.string(),
      end: z.string(),
      title: z.string(),
      description: z.string().optional(),
      owner: z.string().optional(),
    }),
  ),
  note: z.string().default(""),
  fixNotes: z.array(z.string()).default([]),
});
const BudgetZ = z.object({
  lines: z.array(z.object({ category: z.string(), amount: z.coerce.number(), notes: z.string().optional() })),
  reserve: z.coerce.number().default(0),
  note: z.string().default(""),
  fixNotes: z.array(z.string()).default([]),
});
const ChecklistZ = z.object({
  items: z.array(
    z.object({
      task: z.string(),
      category: z.string().default("General"),
      dueDaysBefore: z.coerce.number().int().default(0),
      owner: z.string().optional(),
      priority: z.enum(["high", "medium", "low"]).catch("medium"),
    }),
  ),
  note: z.string().default(""),
  fixNotes: z.array(z.string()).default([]),
});
const ReviewZ = z.object({
  verdict: z.enum(["approve", "revise"]).catch("revise"),
  summary: z.string().default(""),
  issues: z
    .array(z.object({ stepId: z.string().optional(), section: SectionZ, severity: z.enum(["critical", "major", "minor"]).catch("minor"), problem: z.string(), fix: z.string() }))
    .default([]),
  risks: z.array(z.string()).default([]),
});

// ---------- helpers ----------
type Emit = (agent: AgentName, kind: AgentEvent["kind"], text: string, data?: unknown) => void;

const pad = (n: number) => String(n).padStart(2, "0");
function normTime(t: string): string {
  const m = toMinutes(t);
  return Number.isNaN(m) ? t : `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

function addDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toSchedule(raw: z.infer<typeof ScheduleZ>): ScheduleItem[] {
  return raw.items
    .map((it, i) => ({ ...it, id: `T${i + 1}`, start: normTime(it.start), end: normTime(it.end) }))
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
}

function toBudget(raw: z.infer<typeof BudgetZ>, input: EventInput): BudgetPlan {
  const lines = raw.lines.map((l, i) => {
    const amount = Math.round(l.amount);
    return { id: `B${i + 1}`, category: l.category, amount, notes: l.notes, percent: +((amount / input.budget) * 100).toFixed(1) };
  });
  return { total: input.budget, currency: input.currency, lines, reserve: Math.round(raw.reserve) };
}

function toChecklist(raw: z.infer<typeof ChecklistZ>, input: EventInput): ChecklistItem[] {
  return raw.items
    .map((t, i) => ({ ...t, id: `C${i + 1}`, dueDate: addDays(input.date, -Math.max(0, t.dueDaysBefore)) }))
    .sort((a, b) => b.dueDaysBefore - a.dueDaysBefore);
}

const sectionJson = (plan: EventPlan, s: Section) =>
  JSON.stringify(
    s === "schedule"
      ? { items: plan.schedule.map(({ id: _id, ...r }) => r) }
      : s === "budget"
        ? { lines: plan.budget.lines.map(({ category, amount, notes }) => ({ category, amount, notes })), reserve: plan.budget.reserve }
        : { items: plan.checklist.map(({ id: _id, dueDate: _d, ...r }) => r) },
  );

const FORMAT: Record<Section, string> = { schedule: SCHEDULE_FORMAT, budget: BUDGET_FORMAT, checklist: CHECKLIST_FORMAT };

// ---------- the agents ----------
async function workhorseSection(
  section: Section,
  steps: PlanStep[],
  brief: string,
  input: EventInput,
  context: string,
): Promise<{ plan: Partial<EventPlan>; note: string; fixNotes: string[] }> {
  const user = `EVENT BRIEF
${brief}

YOUR STEPS FOR THE ${section.toUpperCase()} SECTION
${steps.map((s) => `${s.id}. ${s.title}: ${s.instructions}`).join("\n")}
${context ? `\nALREADY DECIDED BY THE TEAM (stay consistent with it)\n${context}\n` : ""}
Return JSON exactly in this shape:
${FORMAT[section]}`;
  return applySection(section, await callSection(section, "workhorse", user), input);
}

async function callSection(section: Section, role: "workhorse" | "workhorse_fix", user: string): Promise<unknown> {
  const opts = { temperature: 0.5, maxTokens: 3000 };
  if (section === "schedule") return chatJSON(role, user, ScheduleZ, opts);
  if (section === "budget") return chatJSON(role, user, BudgetZ, opts);
  return chatJSON(role, user, ChecklistZ, opts);
}

function applySection(
  section: Section,
  raw: unknown,
  input: EventInput,
): { plan: Partial<EventPlan>; note: string; fixNotes: string[] } {
  if (section === "schedule") {
    const r = raw as z.infer<typeof ScheduleZ>;
    return { plan: { schedule: toSchedule(r) }, note: r.note, fixNotes: r.fixNotes };
  }
  if (section === "budget") {
    const r = raw as z.infer<typeof BudgetZ>;
    return { plan: { budget: toBudget(r, input) }, note: r.note, fixNotes: r.fixNotes };
  }
  const r = raw as z.infer<typeof ChecklistZ>;
  return { plan: { checklist: toChecklist(r, input) }, note: r.note, fixNotes: r.fixNotes };
}

function issueKey(i: Pick<Issue, "section" | "problem">) {
  return `${i.section}:${i.problem.slice(0, 40).toLowerCase()}`;
}

// ---------- orchestrator ----------
export async function runAgentTrio(input: EventInput, emit: Emit): Promise<FinalResult> {
  setRateLimitListener((sec) => emit("system", "message", `AI provider rate limit hit — waiting ${sec}s and retrying…`));
  try {
    return await runInner(input, emit);
  } finally {
    setRateLimitListener(null);
  }
}

async function runInner(input: EventInput, emit: Emit): Promise<FinalResult> {
  const left = daysUntil(input.date);
  const brief = describeEvent(input, left);

  // 1. MASTERMIND
  emit("mastermind", "thinking", "Reading the brief and breaking the job into steps…");
  const mm = await chatJSON("mastermind", `EVENT BRIEF\n${brief}`, MastermindZ, { temperature: 0.3, maxTokens: 1800 });
  const steps: PlanStep[] = mm.steps.map((s, i) => ({
    id: s.id || `S${i + 1}`,
    section: s.section,
    title: s.title,
    instructions: s.instructions,
    dependsOn: s.dependsOn,
    assignee: "workhorse",
    status: "pending",
  }));
  for (const sec of ["schedule", "budget", "checklist"] as Section[]) {
    if (!steps.some((s) => s.section === sec)) {
      steps.push({ id: `S${steps.length + 1}`, section: sec, title: `Draft the ${sec}`, instructions: `Produce a complete ${sec} for this event.`, assignee: "workhorse", status: "pending" });
    }
  }
  emit("mastermind", "message", mm.analysis || "Plan of attack ready.", { assumptions: mm.assumptions });
  emit("mastermind", "steps", `Assigned ${steps.length} steps to the Workhorse.`, steps);

  // 2. WORKHORSE — budget + schedule in parallel, then checklist using both
  const bySection = (s: Section) => steps.filter((x) => x.section === s);
  const start = (sec: Section) =>
    bySection(sec).forEach((s) => {
      s.status = "working";
      emit("workhorse", "step_start", `Working on ${s.id}: ${s.title}`, { ...s });
    });
  const done = (sec: Section, note: string) => {
    bySection(sec).forEach((s) => {
      s.status = "done";
      emit("workhorse", "step_done", `Done ${s.id}: ${s.title}`, { ...s });
    });
    if (note) emit("workhorse", "message", note);
  };

  start("budget");
  start("schedule");
  const [b, s] = await Promise.all([
    workhorseSection("budget", bySection("budget"), brief, input, ""),
    workhorseSection("schedule", bySection("schedule"), brief, input, ""),
  ]);
  done("budget", b.note);
  done("schedule", s.note);

  const plan: EventPlan = {
    schedule: s.plan.schedule ?? [],
    budget: b.plan.budget ?? { total: input.budget, currency: input.currency, lines: [], reserve: 0 },
    checklist: [],
  };
  start("checklist");
  const c = await workhorseSection(
    "checklist",
    bySection("checklist"),
    brief,
    input,
    `Budget: ${sectionJson(plan, "budget")}\nSchedule: ${sectionJson(plan, "schedule")}`,
  );
  plan.checklist = c.plan.checklist ?? [];
  done("checklist", c.note);

  // 3. DEVIL'S ADVOCATE loop
  const reviews: ReviewResult[] = [];
  let risks: string[] = [];
  for (let round = 1; round <= MAX_REVISIONS + 1; round++) {
    emit("devils_advocate", "thinking", round === 1 ? "Auditing the draft: running rule checks, then a practical review…" : `Re-checking revision ${round - 1}…`);
    const ruleIssues = runRuleChecks(input, plan);
    if (ruleIssues.length) {
      emit("devils_advocate", "message", `Rule checks flagged ${ruleIssues.length} problem(s): ${ruleIssues.slice(0, 2).map((i) => i.problem).join(" ")}`);
    } else {
      emit("devils_advocate", "message", "Rule checks passed: budget adds up, no time clashes, deadlines are possible.");
    }

    const ai = await chatJSON(
      "devils_advocate",
      `EVENT BRIEF\n${brief}\n\nPLAN STEPS\n${steps.map((st) => `${st.id} [${st.section}] ${st.title}`).join("\n")}\n\nCURRENT PLAN\nSchedule: ${sectionJson(plan, "schedule")}\nBudget (total ${input.budget}): ${sectionJson(plan, "budget")}\nChecklist: ${sectionJson(plan, "checklist")}\n\nRULE-CHECK PROBLEMS ALREADY FOUND (do not repeat)\n${ruleIssues.map((i) => `- [${i.severity}] ${i.problem}`).join("\n") || "none"}\n\nThis is review round ${round}. ${round > 1 ? "The Workhorse has applied your earlier fixes; only raise issues that still matter." : ""}`,
      ReviewZ,
      { temperature: 0.2, maxTokens: 2000 },
    );
    risks = ai.risks;
    const aiIssues: Issue[] = ai.issues.map((i, k) => ({ ...i, id: `A${round}-${k + 1}`, source: "ai" }));
    const issues = [...ruleIssues, ...aiIssues];
    // Round 1: any critical/major issue blocks. Later rounds: only critical issues and failed
    // rule checks block, so the reviewer can't keep moving the goalposts with fresh nitpicks.
    const blocking = issues.filter(
      (i) => i.severity === "critical" || (i.severity === "major" && (round === 1 || i.source === "rule")),
    );
    const verdict: ReviewResult["verdict"] = blocking.length > 0 ? "revise" : "approve";

    // mark earlier issues resolved if they no longer appear
    const now = new Set(issues.map(issueKey));
    for (const prev of reviews) for (const i of prev.issues) if (!now.has(issueKey(i))) i.resolved = true;

    const review: ReviewResult = { round, verdict, summary: ai.summary, issues };
    reviews.push(review);
    emit(
      "devils_advocate",
      "review",
      verdict === "approve"
        ? `Approved. ${ai.summary}`
        : `Sending ${blocking.length} problem(s) back to the Workhorse. ${ai.summary}`,
      review,
    );

    if (verdict === "approve" || round > MAX_REVISIONS) break;

    // 4. WORKHORSE fixes only the flagged sections (in parallel)
    const fixSections = [...new Set(blocking.map((i) => i.section))];
    emit("workhorse", "revision", `Fixing ${fixSections.join(", ")} based on ${blocking.length} issue(s)…`, blocking);
    // Sequential, not parallel: keeps us under the provider's tokens-per-minute limit.
    const fixes: { sec: Section; res: { plan: Partial<EventPlan>; note: string; fixNotes: string[] } }[] = [];
    for (const sec of fixSections) {
      fixes.push(
        await (async () => {
        const list = issues.filter((i) => i.section === sec);
        const user = `EVENT BRIEF\n${brief}\n\nCURRENT ${sec.toUpperCase()}\n${sectionJson(plan, sec)}\n\nOTHER SECTIONS (for consistency)\n${(["schedule", "budget", "checklist"] as Section[])
          .filter((x) => x !== sec)
          .map((x) => `${x}: ${sectionJson(plan, x)}`)
          .join("\n")}\n\nDEVIL'S ADVOCATE ISSUES TO FIX\n${list.map((i) => `- ${i.id} [${i.severity}] ${i.problem} FIX: ${i.fix}`).join("\n")}\n\nReturn the full corrected ${sec} as JSON exactly in this shape:\n${FORMAT[sec]}`;
        return { sec, res: applySection(sec, await callSection(sec, "workhorse_fix", user), input) };
        })(),
      );
    }
    for (const { sec, res } of fixes) {
      Object.assign(plan, res.plan);
      steps.filter((s) => s.section === sec).forEach((s) => (s.status = "revised"));
      emit(
        "workhorse",
        "message",
        `Revised ${sec}. ${res.fixNotes.length ? res.fixNotes.slice(0, 4).join(" · ") : res.note}`,
      );
    }
  }

  const last = reviews[reviews.length - 1];
  const result: FinalResult = {
    input,
    plan,
    steps,
    reviews,
    risks,
    status: last.verdict === "approve" ? "approved" : "approved_with_warnings",
    rounds: reviews.length,
  };
  emit(
    "system",
    "final",
    result.status === "approved"
      ? `Plan checked and approved after ${reviews.length} review round(s).`
      : `Plan ready after ${reviews.length} review rounds — some warnings remain, see the Devil's Advocate panel.`,
    result,
  );
  return result;
}
