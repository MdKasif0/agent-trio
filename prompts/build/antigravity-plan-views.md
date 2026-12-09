You are building UI components for "Agent Trio", an AI event planner (Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4). Read `src/lib/types.ts` first: it is the contract and you must NOT edit it.

Create exactly these 4 files and touch NO other file (no package.json, no new dependencies, no app/ pages, no globals.css):

1. `src/components/plan/ScheduleView.tsx` — `export default function ScheduleView({ items }: { items: ScheduleItem[] })`
   Vertical timeline sorted by `start`. Each row: time range (start–end, mono font), title, description, owner chip. Show duration in minutes. Highlight gaps > 30 min between consecutive items with a subtle dashed "free time" marker.

2. `src/components/plan/BudgetView.tsx` — `export default function BudgetView({ budget, guests }: { budget: BudgetPlan; guests: number })`
   Header: total, allocated (sum of lines), reserve, cost per guest. A stacked horizontal bar of all lines + reserve (each category a different colour, reserve striped). Below, a table: category, amount, percent, notes, with a progress bar per row. Format money with `Intl.NumberFormat("en-IN", { style: "currency", currency: budget.currency, maximumFractionDigits: 0 })`. If sum(lines)+reserve > total show a red "Over budget by X" banner, else a green "Within budget, X unallocated" note. No chart libraries: pure divs + Tailwind.

3. `src/components/plan/ChecklistView.tsx` — `export default function ChecklistView({ items }: { items: ChecklistItem[] })`
   "use client". Group by `category`, sort each group by `dueDaysBefore` descending (earliest work first). Each item: checkbox (local useState of done ids), task, due label ("Event day" when 0, else "X days before" plus `dueDate` if present), owner, priority pill (high=rose, medium=amber, low=slate). Progress bar at the top "N of M done". Filter buttons: All / High priority / Due this week (dueDaysBefore <= 7).

4. `src/components/plan/IssuesView.tsx` — `export default function IssuesView({ reviews }: { reviews: ReviewResult[] })`
   Title "What the Devil's Advocate caught". For each review round: round number, verdict badge (approve=emerald, revise=rose), summary, then issues: severity pill (critical=red, major=orange, minor=slate), section tag, source tag ("Rule check" for source="rule", "AI review" for "ai"), problem text, arrow, fix text. Resolved issues get a line-through on the problem and a green "Fixed" tag. Empty state: "No issues found — plan approved on first review."

Visual style (must match the rest of the app): dark theme. Cards `rounded-2xl border border-white/10 bg-white/5 p-5`, text `text-slate-100` / muted `text-slate-400`, accent colours: Mastermind violet-400, Workhorse amber-400, Devil's Advocate rose-400, success emerald-400. Use `import type { ... } from "@/lib/types"`. Only components that use state need "use client". Make them responsive (mobile first) and accessible (labels on checkboxes, sufficient contrast).

When done, run `npx tsc --noEmit` and fix any errors in YOUR files only. Do not run git commands. Do not start a dev server.
