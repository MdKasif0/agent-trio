You are building UI components for "Agent Trio", an AI event planner (Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4). Read `src/lib/types.ts` first: it is the contract and you must NOT edit it.

Create exactly these 2 files and touch NO other file (no package.json, no new dependencies, no app/ pages, no globals.css, nothing under src/components/plan/):

1. `src/components/EventForm.tsx` — "use client".
   `export default function EventForm({ onSubmit, disabled }: { onSubmit: (input: EventInput) => void; disabled?: boolean })`
   Fields: event type (text, with a datalist of suggestions), date (type=date, min = today), budget (number, ₹, min 1000), guests (number, min 1), city (optional), start time and end time (type=time, defaults 10:00 and 18:00), notes (textarea, optional, placeholder "e.g. vegetarian food, outdoor, needs a stage and projector").
   Above the form, 3 one-click preset chips that fill all fields: "College fest" (College tech fest, 30 days from today, 150000, 400 guests, Pune, 09:00-20:00, notes "2 tracks: hackathon + cultural night, need sound system"), "Workshop" (AI workshop, 14 days from today, 25000, 60 guests, Bengaluru, 10:00-17:00, "hands-on, needs Wi-Fi and laptops charging"), "Birthday party" (10th birthday party, 10 days from today, 15000, 30 guests, Mumbai, 16:00-20:00, "kids + parents, cake, games, eggless").
   Validation with inline error text (required fields, positive numbers, end after start). currency is always "INR". Submit button text "Assemble the Agent Trio" with a disabled/loading state when `disabled`.

2. `src/components/AgentTimeline.tsx` — "use client".
   `export default function AgentTimeline({ events, running }: { events: AgentEvent[]; running: boolean })`
   A live, chat-like feed of agent events, newest at the bottom, auto-scrolls to the bottom when events change (useRef + useEffect). Each row: agent avatar circle with initials and colour (mastermind "MM" violet-400, workhorse "WH" amber-400, devils_advocate "DA" rose-400, system "SYS" slate-400), agent display name ("Mastermind", "Workhorse", "Devil's Advocate", "System"), time (HH:MM:SS from ts), and `text`. Special rendering by `kind`:
   - "steps": data is PlanStep[] → small numbered list of step titles with section tags.
   - "review": data is ReviewResult → verdict badge (approve=emerald, revise=rose) + issue count.
   - "error": red text.
   - "final": emerald "Plan approved" banner.
   While `running`, show a pulsing "agents are working…" indicator at the bottom. Above the feed show 3 agent status cards (Mastermind / Workhorse / Devil's Advocate) with a short role line each ("Breaks the job into steps", "Completes each step", "Finds mistakes, sends work back") and a live state dot: active (pulsing) if that agent produced the most recent event while running, else idle. Max height ~520px with overflow-y-auto for the feed.

Visual style (must match the rest of the app): dark theme. Cards `rounded-2xl border border-white/10 bg-white/5 p-5`, text `text-slate-100` / muted `text-slate-400`, inputs `rounded-xl bg-slate-900/80 border border-white/10 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-500`. Use `import type { ... } from "@/lib/types"`. Accessible labels on every input. Mobile first.

When done, run `npx tsc --noEmit` and fix any errors in YOUR files only. Do not run git commands. Do not start a dev server.
