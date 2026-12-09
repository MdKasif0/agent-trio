// The Agent Trio loop: Mastermind plans -> Workhorse executes -> Devil's Advocate audits -> fixes go back.

import { z } from "zod";
import { chatJSON, QuotaError, setRateLimitListener } from "./agentClient";
import { formatLocalDate, formatMoney, pad2 } from "./format";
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
  RevisionEntry,
  RoundInfo,
  ScheduleItem,
  Section,
} from "./types";
import { daysUntil, feasibilityIssues, runRuleChecks, toMinutes } from "./validators";

/** Review rounds: draft -> review 1 -> fix -> review 2 -> fix -> review 3. */
export const MAX_ROUNDS = 3;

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

const normTime = (t: string): string => {
  const m = toMinutes(t);
  return Number.isNaN(m) ? t : `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
};

function addDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return formatLocalDate(d);
}

const toPercent = (amount: number, total: number) => (total > 0 ? +((amount / total) * 100).toFixed(1) : 0);

function toSchedule(raw: z.infer<typeof ScheduleZ>): ScheduleItem[] {
  return raw.items
    .map((it, i) => ({ ...it, id: `T${i + 1}`, start: normTime(it.start), end: normTime(it.end) }))
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
}

function toBudget(raw: z.infer<typeof BudgetZ>, input: EventInput): BudgetPlan {
  const lines = raw.lines.map((l, i) => {
    const amount = Math.round(l.amount);
    return { id: `B${i + 1}`, category: l.category, amount, notes: l.notes, percent: toPercent(amount, input.budget) };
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
      ? { items: plan.schedule.map(({ start, end, title, description, owner }) => ({ start, end, title, description, owner })) }
      : s === "budget"
        ? { lines: plan.budget.lines.map(({ category, amount, notes }) => ({ category, amount, notes })), reserve: plan.budget.reserve }
        : { items: plan.checklist.map(({ task, category, dueDaysBefore, owner, priority }) => ({ task, category, dueDaysBefore, owner, priority })) },
  );

/** Short, human-readable summary of a section: enough for consistency, far fewer tokens than JSON. */
const sectionSummary = (plan: EventPlan, s: Section) =>
  s === "schedule"
    ? plan.schedule.map((x) => `${x.start}-${x.end} ${x.title}`).join("; ")
    : s === "budget"
      ? `${plan.budget.lines.map((l) => `${l.category} ${l.amount}`).join("; ")}; reserve ${plan.budget.reserve}`
      : plan.checklist.map((t) => `${t.task} (T-${t.dueDaysBefore})`).join("; ");

const FORMAT: Record<Section, string> = { schedule: SCHEDULE_FORMAT, budget: BUDGET_FORMAT, checklist: CHECKLIST_FORMAT };

// ---------- the agents ----------
async function workhorseSection(
  section: Section,
  steps: PlanStep[],
  brief: string,
  input: EventInput,
  context: string,
  signal?: AbortSignal,
): Promise<{ plan: Partial<EventPlan>; note: string; fixNotes: string[] }> {
  const user = `EVENT BRIEF
${brief}

YOUR STEPS FOR THE ${section.toUpperCase()} SECTION
${steps.map((s) => `${s.id}. ${s.title}: ${s.instructions}`).join("\n")}
${context ? `\nALREADY DECIDED BY THE TEAM (stay consistent with it)\n${context}\n` : ""}
Return JSON exactly in this shape:
${FORMAT[section]}`;
  return applySection(section, await callSection(section, "workhorse", user, signal), input);
}

async function callSection(
  section: Section,
  role: "workhorse" | "workhorse_fix",
  user: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const opts = { maxTokens: 3000, signal };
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

const SECTIONS: Section[] = ["budget", "schedule", "checklist"];
const fmtMoney = formatMoney;

/**
 * Order sections by the Mastermind's step dependencies, in waves of at most 2.
 * A section depends on another if any of its steps depends on a step in that section.
 */
export function sectionWaves(steps: PlanStep[]): Section[][] {
  const sectionOf = new Map(steps.map((s) => [s.id, s.section]));
  const deps = new Map<Section, Set<Section>>(SECTIONS.map((s) => [s, new Set<Section>()]));
  for (const st of steps) {
    for (const d of st.dependsOn ?? []) {
      const other = sectionOf.get(d);
      if (other && other !== st.section) deps.get(st.section)!.add(other);
    }
  }
  const waves: Section[][] = [];
  const done = new Set<Section>();
  while (done.size < SECTIONS.length) {
    let ready = SECTIONS.filter((s) => !done.has(s) && [...deps.get(s)!].every((d) => done.has(d)));
    // Cycle or bad ids: fall back to the default order (budget, schedule, checklist).
    if (ready.length === 0) ready = SECTIONS.filter((s) => !done.has(s));
    const wave = ready.slice(0, 2); // never more than 2 Workhorse calls at once
    wave.forEach((s) => done.add(s));
    waves.push(wave);
  }
  return waves;
}

/** Human-readable before -> after changes between two versions of a section. */
export function diffSection(before: EventPlan, after: EventPlan, section: Section, input: EventInput, round: number): RevisionEntry[] {
  const out: RevisionEntry[] = [];
  const c = input.currency;
  if (section === "budget") {
    const prev = new Map(before.budget.lines.map((l) => [l.category.toLowerCase(), l]));
    const next = new Map(after.budget.lines.map((l) => [l.category.toLowerCase(), l]));
    const planned = after.budget.lines.reduce((n, l) => n + l.amount, 0) + after.budget.reserve;
    const diff = input.budget - planned;
    const note = diff >= 0 ? `budget now ${fmtMoney(diff, c)} under` : `still ${fmtMoney(-diff, c)} over`;
    for (const [k, l] of next) {
      const p = prev.get(k);
      if (!p) out.push({ round, by: "workhorse", section, label: l.category, before: "—", after: fmtMoney(l.amount, c), note: "new line" });
      else if (p.amount !== l.amount) out.push({ round, by: "workhorse", section, label: l.category, before: fmtMoney(p.amount, c), after: fmtMoney(l.amount, c), note });
    }
    for (const [k, p] of prev) if (!next.has(k)) out.push({ round, by: "workhorse", section, label: p.category, before: fmtMoney(p.amount, c), after: "removed", note });
    if (before.budget.reserve !== after.budget.reserve) {
      out.push({ round, by: "workhorse", section, label: "Reserve", before: fmtMoney(before.budget.reserve, c), after: fmtMoney(after.budget.reserve, c), note });
    }
  } else if (section === "schedule") {
    const prev = new Map(before.schedule.map((s) => [s.title.toLowerCase(), s]));
    const next = new Map(after.schedule.map((s) => [s.title.toLowerCase(), s]));
    for (const [k, it] of next) {
      const p = prev.get(k);
      if (!p) out.push({ round, by: "workhorse", section, label: it.title, before: "—", after: `${it.start}–${it.end}`, note: "new slot" });
      else if (p.start !== it.start || p.end !== it.end) out.push({ round, by: "workhorse", section, label: it.title, before: `${p.start}–${p.end}`, after: `${it.start}–${it.end}` });
    }
    for (const [k, p] of prev) if (!next.has(k)) out.push({ round, by: "workhorse", section, label: p.title, before: `${p.start}–${p.end}`, after: "removed" });
  } else {
    const prev = new Set(before.checklist.map((t) => t.task.toLowerCase()));
    const added = after.checklist.filter((t) => !prev.has(t.task.toLowerCase()));
    for (const t of added.slice(0, 5)) out.push({ round, by: "workhorse", section, label: t.task, before: "—", after: t.dueDaysBefore === 0 ? "event day" : `T-${t.dueDaysBefore}`, note: "new task" });
    if (before.checklist.length !== after.checklist.length || added.length > 5) {
      out.push({ round, by: "workhorse", section, label: "Checklist", before: `${before.checklist.length} tasks`, after: `${after.checklist.length} tasks` });
    }
  }
  return out;
}

/** Code-level safety net: if the budget is still over, scale every non-reserve line down proportionally. */
export function enforceBudget(plan: EventPlan, input: EventInput, round: number): RevisionEntry[] {
  const lines = plan.budget.lines;
  let reserve = plan.budget.reserve;
  const allocated = lines.reduce((n, l) => n + l.amount, 0);
  if (allocated + reserve <= input.budget || allocated <= 0) return [];
  const c = input.currency;
  const before = allocated + reserve;
  if (reserve > input.budget * 0.1) reserve = Math.round(input.budget * 0.05);
  const factor = (input.budget - reserve) / allocated;
  plan.budget.lines = lines.map((l) => {
    const amount = Math.floor(l.amount * factor);
    return { ...l, amount, percent: toPercent(amount, input.budget) };
  });
  plan.budget.reserve = reserve;
  const after = plan.budget.lines.reduce((n, l) => n + l.amount, 0) + reserve;
  return [
    {
      round,
      by: "system",
      section: "budget",
      label: "Total planned",
      before: fmtMoney(before, c),
      after: fmtMoney(after, c),
      note: `scaled all lines by ${(factor * 100).toFixed(1)}% to fit the ${fmtMoney(input.budget, c)} limit`,
    },
  ];
}

function abortError(signal?: AbortSignal) {
  return signal?.reason instanceof Error ? signal.reason : new DOMException("Planning was cancelled", "AbortError");
}

async function runWithRateLimit(
  emit: Emit,
  cancelledText: string,
  errorPrefix: string,
  run: () => Promise<FinalResult>,
  signal?: AbortSignal,
): Promise<FinalResult> {
  setRateLimitListener((sec) => emit("system", "message", `AI provider rate limit hit — waiting ${sec}s and retrying…`));
  try {
    return await run();
  } catch (e) {
    if ((e as Error).name === "AbortError" || signal?.aborted) {
      emit("system", "error", cancelledText);
      throw abortError(signal);
    }
    emit("system", "error", `${errorPrefix}: ${(e as Error).message}`);
    throw e;
  } finally {
    setRateLimitListener(null);
  }
}

async function reviseSection(opts: {
  section: Section;
  round: number;
  prompt: string;
  input: EventInput;
  plan: EventPlan;
  steps: PlanStep[];
  revisionLog: RevisionEntry[];
  emit: Emit;
  artifactText: string;
  errorVerb: string;
  emitNotes: boolean;
  signal?: AbortSignal;
}): Promise<void> {
  const { section, round, prompt, input, plan, steps, revisionLog, emit, artifactText, errorVerb, emitNotes, signal } = opts;
  try {
    const res = applySection(section, await callSection(section, "workhorse_fix", prompt, signal), input);
    const before: EventPlan = structuredClone(plan);
    Object.assign(plan, res.plan);
    steps.filter((st) => st.section === section).forEach((st) => (st.status = "revised"));
    const changes = diffSection(before, plan, section, input, round);
    revisionLog.push(...changes);
    emit("workhorse", "artifact", artifactText, structuredClone(plan));
    for (const ch of changes.slice(0, 6)) {
      emit("workhorse", "fix", `${ch.label}: ${ch.before} → ${ch.after}${ch.note ? `, ${ch.note}` : ""}`, ch);
    }
    if (emitNotes) {
      if (res.fixNotes.length) emit("workhorse", "message", res.fixNotes.slice(0, 4).join(" · "));
      else if (!changes.length) emit("workhorse", "message", `Revised ${section}. ${res.note}`);
    }
  } catch (e) {
    if (signal?.aborted || e instanceof QuotaError) throw e;
    emit("workhorse", "error", `Could not ${errorVerb} ${section} (${(e as Error).message}); keeping the previous version.`);
  }
}

// ---------- orchestrator ----------
/** Run the full Agent Trio. `onEvent` receives every live event; pass an AbortSignal to cancel. */
export async function runTrio(input: EventInput, onEvent: (e: AgentEvent) => void, signal?: AbortSignal): Promise<FinalResult> {
  let n = 0;
  const emit: Emit = (agent, kind, text, data) => onEvent({ id: `e${++n}`, ts: Date.now(), agent, kind, text, data });
  return runAgentTrio(input, emit, signal);
}

export async function runAgentTrio(input: EventInput, emit: Emit, signal?: AbortSignal): Promise<FinalResult> {
  return runWithRateLimit(emit, "Planning cancelled.", "The team could not finish", () => runInner(input, emit, signal), signal);
}

async function runInner(input: EventInput, emit: Emit, signal?: AbortSignal): Promise<FinalResult> {
  const check = () => {
    if (signal?.aborted) throw abortError(signal);
  };
  const left = daysUntil(input.date);
  const brief = describeEvent(input, left);

  // 1. MASTERMIND — plan the steps (fallback plan if it fails, so the team can still work)
  emit("mastermind", "thinking", "Reading the brief and breaking the job into steps…");
  let steps: PlanStep[];
  try {
    const mm = await chatJSON("mastermind", `EVENT BRIEF\n${brief}`, MastermindZ, { maxTokens: 1800, signal });
    steps = mm.steps.map((s, i) => ({
      id: s.id || `S${i + 1}`,
      section: s.section,
      title: s.title,
      instructions: s.instructions,
      dependsOn: s.dependsOn,
      assignee: "workhorse",
      status: "pending",
    }));
    emit("mastermind", "message", mm.analysis || "Plan of attack ready.");
    if (mm.assumptions.length) emit("mastermind", "message", `Assumptions: ${mm.assumptions.join(" · ")}`, { assumptions: mm.assumptions });
  } catch (e) {
    if (signal?.aborted || e instanceof QuotaError) throw e;
    emit("mastermind", "error", `Mastermind failed (${(e as Error).message}). Using a standard 3-step plan instead.`);
    steps = [];
  }
  for (const sec of SECTIONS) {
    if (!steps.some((s) => s.section === sec)) {
      steps.push({ id: `S${steps.length + 1}`, section: sec, title: `Draft the ${sec}`, instructions: `Produce a complete ${sec} for this event.`, assignee: "workhorse", status: "pending", dependsOn: sec === "checklist" ? steps.filter((s) => s.section !== "checklist").map((s) => s.id) : [] });
    }
  }
  emit("mastermind", "steps", `Assigned ${steps.length} steps to the Workhorse.`, steps);
  for (const st of steps) emit("mastermind", "message", `Mastermind assigned '${st.title}' to Workhorse`, { stepId: st.id });

  for (const i of feasibilityIssues(input)) {
    emit("devils_advocate", "issue", `Before we start: ${i.problem}`, i);
  }

  // 2. WORKHORSE — sections in dependency order, at most 2 at a time
  const bySection = (s: Section) => steps.filter((x) => x.section === s);
  const plan: EventPlan = {
    schedule: [],
    budget: { total: input.budget, currency: input.currency, lines: [], reserve: 0 },
    checklist: [],
  };
  const drafted = new Set<Section>();
  for (const wave of sectionWaves(steps)) {
    check();
    for (const sec of wave) {
      for (const st of bySection(sec)) {
        st.status = "working";
        emit("workhorse", "step_start", `Working on ${st.id}: ${st.title}`, { ...st });
      }
    }
    const context = [...drafted].map((d) => `${d}: ${sectionSummary(plan, d)}`).join("\n");
    const results = await Promise.all(wave.map((sec) => workhorseSection(sec, bySection(sec), brief, input, context, signal)));
    results.forEach((res, k) => {
      const sec = wave[k];
      Object.assign(plan, res.plan);
      drafted.add(sec);
      emit("workhorse", "artifact", `Drafted the ${sec}`, structuredClone(plan));
      for (const st of bySection(sec)) {
        st.status = "done";
        emit("workhorse", "step_done", `Done ${st.id}: ${st.title}`, { ...st });
      }
      if (res.note) emit("workhorse", "message", res.note);
    });
  }

  return reviewLoop({ input, brief, steps, plan, emit, signal, revisionLog: [] });
}

interface LoopCtx {
  input: EventInput;
  brief: string;
  steps: PlanStep[];
  plan: EventPlan;
  emit: Emit;
  signal?: AbortSignal;
  revisionLog: RevisionEntry[];
  whatIf?: FinalResult["whatIf"];
}

/** 3-6. Review rounds (rule checks, then Devil's Advocate, then targeted fixes), safety net, verdict. */
async function reviewLoop(ctx: LoopCtx): Promise<FinalResult> {
  const { input, brief, steps, plan, emit, signal, revisionLog } = ctx;
  const check = () => {
    if (signal?.aborted) throw abortError(signal);
  };
  const bySection = (s: Section) => steps.filter((x) => x.section === s);
  const reviews: ReviewResult[] = [];
  let risks: string[] = [];
  const round = (info: RoundInfo, text: string) => emit("system", "round", text, info);
  let lastReviewed = null as { planKey: string; aiIssues: Issue[]; summary: string } | null;

  for (let r = 1; r <= MAX_ROUNDS; r++) {
    check();
    round({ round: r, maxRounds: MAX_ROUNDS, phase: "reviewing" }, `Review round ${r} of ${MAX_ROUNDS}`);
    emit("devils_advocate", "thinking", r === 1 ? "Auditing the draft: rule checks first, then a practical review…" : `Re-checking after revision ${r - 1}…`);

    const ruleIssues = runRuleChecks(input, plan);
    emit(
      "devils_advocate",
      "message",
      ruleIssues.length ? `Rule checks flagged ${ruleIssues.length} problem(s).` : "Rule checks passed: budget adds up, no time clashes, deadlines are possible.",
    );
    for (const i of ruleIssues) emit("devils_advocate", "issue", i.problem, i);

    let aiIssues: Issue[] = [];
    let summary = "";
    const planKey = JSON.stringify(plan);
    if (planKey === lastReviewed?.planKey) {
      // Nothing changed since the last review: reuse it instead of asking the model again.
      aiIssues = lastReviewed.aiIssues.map((i) => ({ ...i, resolved: false }));
      summary = lastReviewed.summary;
      emit("devils_advocate", "message", "The plan did not change, so the previous review still stands.");
      for (const i of aiIssues) emit("devils_advocate", "issue", i.problem, i);
    } else try {
      const ai = await chatJSON(
        "devils_advocate",
        `EVENT BRIEF\n${brief}\n\nPLAN STEPS\n${steps.map((st) => `${st.id} [${st.section}] ${st.title}`).join("\n")}\n\nCURRENT PLAN\nSchedule: ${sectionJson(plan, "schedule")}\nBudget (total ${input.budget}): ${sectionJson(plan, "budget")}\nChecklist: ${sectionJson(plan, "checklist")}\n\nRULE-CHECK PROBLEMS ALREADY FOUND (do not repeat)\n${ruleIssues.map((i) => `- [${i.severity}] ${i.problem}`).join("\n") || "none"}\n\nThis is review round ${r} of ${MAX_ROUNDS}.`,
        ReviewZ,
        { maxTokens: 2000, signal },
      );
      risks = ai.risks;
      summary = ai.summary;
      const known = new Set(steps.map((s) => s.id));
      aiIssues = ai.issues.map((i, k) => ({
        ...i,
        // trust the step's section over the model's if they disagree
        section: (i.stepId && known.has(i.stepId) ? steps.find((s) => s.id === i.stepId)!.section : i.section) as Section,
        id: `A${r}-${k + 1}`,
        source: "ai",
      }));
      for (const i of aiIssues) emit("devils_advocate", "issue", i.problem, i);
      lastReviewed = { planKey, aiIssues, summary };
    } catch (e) {
      if (signal?.aborted || e instanceof QuotaError) throw e;
      summary = "AI review unavailable this round; relying on rule checks.";
      emit("devils_advocate", "error", `AI review failed (${(e as Error).message}). Continuing with rule checks only.`);
    }

    const issues = [...ruleIssues, ...aiIssues];
    // Round 1: critical + major block. Later rounds: only critical issues and failed rule checks
    // block, so the reviewer can't keep moving the goalposts with fresh nitpicks.
    const blocking = issues.filter(
      (i) => !i.unfixable && (i.severity === "critical" || (i.severity === "major" && (r === 1 || i.source === "rule"))),
    );
    const verdict: ReviewResult["verdict"] = blocking.length ? "revise" : "approve";
    const now = new Set(issues.map(issueKey));
    for (const prev of reviews) for (const i of prev.issues) if (!now.has(issueKey(i))) i.resolved = true;
    const review: ReviewResult = { round: r, verdict, summary, issues };
    reviews.push(review);
    emit(
      "devils_advocate",
      "review",
      verdict === "approve" ? `Approved. ${summary}` : `Sending ${blocking.length} problem(s) back to the Workhorse. ${summary}`,
      review,
    );
    if (verdict === "approve" || r === MAX_ROUNDS) break;

    // 4. Send ONLY the affected sections back, grouped by the steps the issues target.
    round({ round: r, maxRounds: MAX_ROUNDS, phase: "fixing" }, `Round ${r}: fixing ${blocking.length} issue(s)`);
    const fixSections = SECTIONS.filter((sec) => blocking.some((i) => i.section === sec));
    emit("workhorse", "revision", `Fixing ${fixSections.join(", ")} (${blocking.length} issue(s))…`, blocking);
    for (const sec of fixSections) {
      check();
      const list = issues.filter((i) => i.section === sec && i.severity !== "minor");
      // Overspend alone is arithmetic: fix it in code instead of spending a model call.
      if (sec === "budget" && list.length > 0 && list.every((i) => i.source === "rule" && i.problem.startsWith("Overspend"))) {
        const changes = enforceBudget(plan, input, r);
        revisionLog.push(...changes);
        for (const ch of changes) emit("system", "fix", `${ch.label}: ${ch.before} → ${ch.after}, ${ch.note}`, ch);
        emit("system", "artifact", "Budget scaled to fit", structuredClone(plan));
        continue;
      }
      const targeted = [...new Set(list.map((i) => i.stepId).filter(Boolean))] as string[];
      const stepLines = bySection(sec)
        .filter((st) => targeted.length === 0 || targeted.includes(st.id))
        .map((st) => `${st.id}. ${st.title}: ${st.instructions}`)
        .join("\n");
      const user = `EVENT BRIEF\n${brief}\n\nSTEPS BEING REVISED\n${stepLines}\n\nCURRENT ${sec.toUpperCase()}\n${sectionJson(plan, sec)}\n\nOTHER SECTIONS (for consistency)\n${SECTIONS.filter((x) => x !== sec)
        .map((x) => `${x}: ${sectionSummary(plan, x)}`)
        .join("\n")}\n\nDEVIL'S ADVOCATE ISSUES TO FIX\n${list.map((i) => `- ${i.id} [${i.severity}] ${i.problem} FIX: ${i.fix}`).join("\n")}\n\nReturn the full corrected ${sec} as JSON exactly in this shape:\n${FORMAT[sec]}`;
      await reviseSection({
        section: sec,
        round: r,
        prompt: user,
        input,
        plan,
        steps,
        revisionLog,
        emit,
        artifactText: `Revised the ${sec}`,
        errorVerb: "revise",
        emitNotes: true,
        signal,
      });
    }
  }

  // 6. Code safety net, then final verification on the final plan.
  const lastRound = reviews.length;
  const net = enforceBudget(plan, input, lastRound);
  for (const ch of net) {
    revisionLog.push(ch);
    emit("system", "fix", `Safety net — ${ch.label}: ${ch.before} → ${ch.after}, ${ch.note}`, ch);
  }
  if (net.length) emit("system", "artifact", "Budget scaled to fit", structuredClone(plan));
  const finalRules = runRuleChecks(input, plan);
  const lastAi = reviews.at(-1)?.issues.filter((i) => i.source === "ai") ?? [];
  const remainingIssues = [...finalRules, ...lastAi];
  const verified =
    !remainingIssues.some((i) => i.severity === "critical") && !finalRules.some((i) => i.severity !== "minor");

  round(
    { round: lastRound, maxRounds: MAX_ROUNDS, phase: verified ? "verified" : "done_with_risks" },
    verified ? "Verified ✓" : "Finished with open risks",
  );
  const result: FinalResult = {
    input,
    plan,
    steps,
    reviews,
    risks,
    status: verified ? "approved" : "approved_with_warnings",
    rounds: lastRound,
    verified,
    remainingIssues,
    revisionLog,
    whatIf: ctx.whatIf,
  };
  emit(
    "system",
    "final",
    verified
      ? `Plan verified after ${lastRound} review round(s): no critical issues and every rule check passes.`
      : `Plan ready after ${lastRound} review round(s), with ${remainingIssues.length} remaining risk(s) shown below.`,
    result,
  );
  return result;
}

const WhatIfZ = z.object({
  analysis: z.string().default(""),
  steps: z
    .array(z.object({ id: z.string().optional(), section: SectionZ, title: z.string(), instructions: z.string(), dependsOn: z.array(z.string()).default([]) }))
    .min(1)
    .max(4),
});

/**
 * What-if: re-plan an existing result under new constraints instead of starting from scratch.
 * Mastermind decides which sections must change, Workhorse adjusts only those, Devil's Advocate re-checks.
 */
export type WhatIfChange = { budget: number; guests: number; drill?: { title: string; scenario: string } };

export async function runWhatIf(
  prev: FinalResult,
  change: WhatIfChange,
  onEvent: (e: AgentEvent) => void,
  signal?: AbortSignal,
): Promise<FinalResult> {
  let n = 0;
  const emit: Emit = (agent, kind, text, data) => onEvent({ id: `w${++n}`, ts: Date.now(), agent, kind, text, data });
  return runWithRateLimit(emit, "What-if cancelled.", "The team could not finish the what-if", () => whatIfInner(prev, change, emit, signal), signal);
}

async function whatIfInner(
  prev: FinalResult,
  change: WhatIfChange,
  emit: Emit,
  signal?: AbortSignal,
): Promise<FinalResult> {
  const old = prev.input;
  const input: EventInput = { ...old, budget: Math.round(change.budget), guests: Math.max(1, Math.round(change.guests)) };
  const plan: EventPlan = structuredClone(prev.plan);
  plan.budget = { ...plan.budget, total: input.budget };
  const brief = describeEvent(input, daysUntil(input.date));
  const c = input.currency;
  const changeText = [
    input.budget !== old.budget ? `Budget ${fmtMoney(old.budget, c)} → ${fmtMoney(input.budget, c)}` : "",
    input.guests !== old.guests ? `Guests ${old.guests} → ${input.guests}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  const drill = change.drill;
  const numbersChanged = input.budget !== old.budget || input.guests !== old.guests;
  const situation = drill ? `DISASTER DRILL: ${drill.title}. ${drill.scenario}${changeText ? ` (${changeText})` : ""}` : changeText;
  emit(
    "system",
    "message",
    drill
      ? `Disaster drill: ${drill.title}. ${drill.scenario} Revising the current plan to survive it.`
      : `What-if: ${changeText || "no change"}. Revising the current plan instead of starting over.`,
  );

  // 1. Mastermind decides what has to change
  emit("mastermind", "thinking", drill ? `Working out what "${drill.title}" breaks in the plan…` : "Working out which parts of the plan the new numbers affect…");
  let steps: PlanStep[];
  try {
    const mm = await chatJSON(
      "mastermind",
      `EVENT BRIEF (UPDATED)\n${brief}\n\n${drill ? "WHAT WENT WRONG" : "WHAT-IF CHANGE"}\n${situation}\n\nCURRENT PLAN (built for the old numbers)\nSchedule: ${sectionJson(plan, "schedule")}\nBudget: ${sectionJson(plan, "budget")}\nChecklist: ${sectionJson(plan, "checklist")}\n\nThis is a WHAT-IF REVISION, not a new plan. Return 1-4 steps ONLY for the sections that must change because of ${drill ? "this situation" : "the new numbers"} (the budget must change when the budget or guest count changes; the schedule only if timings are affected; the checklist only if new tasks are needed). Each step's instructions must say exactly what to change and by how much. Use the same JSON shape (analysis, steps); assumptions are optional.`,
      WhatIfZ,
      { maxTokens: 1200, signal },
    );
    steps = mm.steps.map((s, i) => ({
      id: s.id || `W${i + 1}`,
      section: s.section,
      title: s.title,
      instructions: s.instructions,
      dependsOn: s.dependsOn,
      assignee: "workhorse",
      status: "pending",
    }));
    emit("mastermind", "message", mm.analysis || "Revision plan ready.");
  } catch (e) {
    if (signal?.aborted || e instanceof QuotaError) throw e;
    emit("mastermind", "error", `Mastermind failed (${(e as Error).message}). Re-balancing the budget only.`);
    steps = [];
  }
  if (!steps.length && drill) {
    steps.push({ id: "W1", section: "checklist", title: `Prepare for: ${drill.title}`, instructions: `Add the tasks needed to handle this: ${drill.scenario}`, assignee: "workhorse", status: "pending" });
  }
  if ((numbersChanged || !drill) && !steps.some((s) => s.section === "budget")) {
    steps.unshift({ id: "W0", section: "budget", title: "Re-balance the budget", instructions: `Re-split the budget for the new total ${input.budget} ${c} and ${input.guests} guests.`, assignee: "workhorse", status: "pending" });
  }
  emit("mastermind", "steps", `Sent ${steps.length} change(s) to the Workhorse.`, steps);
  for (const st of steps) emit("mastermind", "message", `Mastermind assigned '${st.title}' to Workhorse`, { stepId: st.id });

  // 2. Workhorse adjusts only those sections, in order budget -> schedule -> checklist
  const revisionLog: RevisionEntry[] = [];
  for (const sec of SECTIONS) {
    const mine = steps.filter((s) => s.section === sec);
    if (!mine.length) continue;
    if (signal?.aborted) throw abortError(signal);
    mine.forEach((st) => {
      st.status = "working";
      emit("workhorse", "step_start", `Working on ${st.id}: ${st.title}`, { ...st });
    });
    const user = `EVENT BRIEF (UPDATED)\n${brief}\n\nCURRENT ${sec.toUpperCase()}\n${sectionJson(plan, sec)}\n\nOTHER SECTIONS (for consistency)\n${SECTIONS.filter((x) => x !== sec)
      .map((x) => `${x}: ${sectionJson(plan, x)}`)
      .join("\n")}\n\nDEVIL'S ADVOCATE ISSUES TO FIX\n${mine.map((st) => `- ${st.id} [major] ${drill ? "Disaster drill" : "What-if change"} (${situation}). FIX: ${st.instructions}`).join("\n")}\n\nReturn the full corrected ${sec} as JSON exactly in this shape:\n${FORMAT[sec]}`;
    await reviseSection({
      section: sec,
      round: 0,
      prompt: user,
      input,
      plan,
      steps: mine,
      revisionLog,
      emit,
      artifactText: `Adjusted the ${sec}`,
      errorVerb: "adjust",
      emitNotes: false,
      signal,
    });
    mine.forEach((st) => {
      st.status = "done";
      emit("workhorse", "step_done", `Done ${st.id}: ${st.title}`, { ...st });
    });
  }

  // 3. Devil's Advocate re-checks with the normal loop
  return reviewLoop({ input, brief, steps, plan, emit, signal, revisionLog, whatIf: { budgetFrom: old.budget, guestsFrom: old.guests, ...(drill ? { drill: `${drill.title}` } : {}) } });
}
