// Shared contracts between the agents, the API stream and the UI.

export type Section = "schedule" | "budget" | "checklist";
export type AgentName = "mastermind" | "workhorse" | "devils_advocate" | "system";

/** What the user types into the form. */
export interface EventInput {
  eventType: string; // e.g. "College tech fest"
  date: string; // ISO date, "2026-12-20"
  budget: number; // total budget in `currency`
  guests: number;
  currency: string; // "INR"
  city?: string;
  startTime?: string; // "HH:MM" 24h
  endTime?: string; // "HH:MM" 24h
  notes?: string; // free-text wishes / constraints
}

/** Mastermind output: one unit of work handed to the Workhorse. */
export interface PlanStep {
  id: string; // "S1"
  section: Section;
  title: string;
  instructions: string;
  assignee: "workhorse";
  dependsOn?: string[]; // ids of steps that must be done first
  status: "pending" | "working" | "done" | "revised";
}

export interface ScheduleItem {
  id: string;
  start: string; // "HH:MM" 24h
  end: string; // "HH:MM" 24h
  title: string;
  description?: string;
  owner?: string; // who runs this slot
}

export interface BudgetLine {
  id: string;
  category: string; // "Food & beverages"
  amount: number;
  percent: number; // share of total budget, 0-100
  notes?: string;
}

export interface BudgetPlan {
  total: number; // the user's budget
  currency: string;
  lines: BudgetLine[];
  reserve: number; // contingency kept aside, NOT in lines. Rule: sum(lines) + reserve <= total
}

export interface ChecklistItem {
  id: string;
  task: string;
  category: string; // "Venue", "Food", "Promotion"...
  dueDaysBefore: number; // 0 = on event day
  dueDate?: string; // ISO date, filled by the server
  owner?: string;
  priority: "high" | "medium" | "low";
}

export interface EventPlan {
  schedule: ScheduleItem[];
  budget: BudgetPlan;
  checklist: ChecklistItem[];
}

/** One problem found by the Devil's Advocate. */
export interface Issue {
  id: string;
  section: Section;
  severity: "critical" | "major" | "minor";
  problem: string;
  fix: string; // what the Workhorse must change
  source: "rule" | "ai"; // deterministic code check vs LLM review
  stepId?: string; // plan step the issue targets (AI issues)
  resolved?: boolean; // set true once a later review no longer finds it
  /** The problem is in the brief itself (e.g. impossible budget): the Workhorse cannot fix it, so it never blocks a round. */
  unfixable?: boolean;
}

export interface ReviewResult {
  round: number; // 1-based
  verdict: "approve" | "revise";
  summary: string;
  issues: Issue[];
}

/** One concrete change made while fixing, shown as before -> after. */
export interface RevisionEntry {
  round: number; // review round that triggered it
  by: "workhorse" | "system"; // system = code safety net
  section: Section;
  label: string; // "Catering", "Registration", "Checklist"
  before: string; // "₹42,000"
  after: string; // "₹36,000"
  note?: string; // "budget now ₹1,000 under"
}

/** Progress of the review loop, for the round tracker. */
export interface RoundInfo {
  round: number; // 1-based current review round
  maxRounds: number;
  phase: "reviewing" | "fixing" | "verified" | "done_with_risks";
}

export interface FinalResult {
  input: EventInput;
  plan: EventPlan;
  steps: PlanStep[];
  reviews: ReviewResult[];
  risks: string[]; // remaining practical risks to watch
  status: "approved" | "approved_with_warnings";
  rounds: number; // how many review rounds ran
  verified: boolean; // true only when no critical issue remains AND every rule check passes
  remainingIssues: Issue[]; // unresolved issues after the last round (never hidden)
  revisionLog: RevisionEntry[];
  /** Set when this plan came from a what-if re-run of an earlier plan. */
  whatIf?: { budgetFrom: number; guestsFrom: number; drill?: string };
}

/** One live event from the agents, driving the activity feed. */
export interface AgentEvent {
  id: string;
  ts: number; // epoch ms
  agent: AgentName;
  kind:
    | "thinking" // agent started working
    | "message" // free text from the agent
    | "steps" // mastermind produced steps (data: PlanStep[])
    | "step_start" // data: PlanStep
    | "step_done" // data: PlanStep
    | "review" // data: ReviewResult
    | "revision" // workhorse starts fixing (data: Issue[])
    | "issue" // one problem found (data: Issue)
    | "fix" // one before -> after change (data: RevisionEntry)
    | "round" // review loop progress (data: RoundInfo)
    | "artifact" // the plan so far, after a section is drafted or fixed (data: EventPlan)
    | "final" // data: FinalResult
    | "error";
  text: string;
  data?: unknown;
}
