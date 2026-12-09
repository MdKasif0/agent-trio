You are upgrading UI components you built earlier for "Agent Trio", an AI event planner (Next.js 16, React 19, TypeScript, Tailwind CSS v4). Read `src/lib/types.ts` first; import types only from it and do not modify it.

Only create/edit the files listed. Do not run git. Do not install new dependencies. Do NOT run any shell or terminal commands: use only your file read and file write tools.

Edit exactly these 3 files and nothing else:

1. `src/components/plan/BudgetView.tsx` — keep the existing props `{ budget: BudgetPlan; guests: number }` and everything that works. ADD a simple SVG donut chart (no chart library): one arc per budget line plus the reserve (striped or grey), centre label showing total planned and "of ₹X". Place it next to the allocation summary (side by side on desktop, stacked on mobile). Use the same colour per category as the existing stacked bar and table so they match. Add an over/under badge near the total: "Over by ₹X" (rose) or "Under by ₹X" (emerald) comparing sum(lines)+reserve with total.

2. `src/components/plan/ChecklistView.tsx` — keep the existing props `{ items: ChecklistItem[] }`, checkboxes, progress bar and filters. CHANGE the grouping from category to time buckets based on `dueDaysBefore`: "T-30+ days" (>= 30), "T-7 to T-29" (7-29), "T-1 to T-6" (1-6), "Event day" (0). Show buckets in that order, skip empty ones, show each item's category as a small tag instead.

3. `src/components/plan/ScheduleView.tsx` — change the props to `{ items: ScheduleItem[]; flaggedIds?: string[] }` (flaggedIds optional, default []). Items whose `id` is in `flaggedIds` get a rose ring/border and a small "Flagged by Devil's Advocate" tag. Keep everything else.

Keep the dark theme (cards `rounded-2xl border border-white/10 bg-white/5 p-5`, text `text-slate-100`, muted `text-slate-400`), accessibility (aria labels on the SVG: role="img" with an aria-label summarising the split) and mobile-first layout.
