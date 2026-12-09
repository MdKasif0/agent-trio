# PROMPTS.md — every prompt used to build Agent Trio

This log records, in order, every prompt the builder gave the lead AI (Claude Code) and every prompt the lead AI sent to the helper AIs (Antigravity CLI, GitHub Copilot CLI). The prompts the **app itself** sends to its three agents are documented separately in [`prompts/agents.md`](prompts/agents.md) and live in code in [`src/lib/prompts.ts`](src/lib/prompts.ts).

| Tool | Role in the build | Model |
|---|---|---|
| Claude Code | Lead engineer: architecture, agent orchestration, rule checks, API, integration, review, deploy | Claude Opus |
| Antigravity CLI | UI components (headless `agy -p`) | Gemini 4 Hydrogen (XHigh) |
| GitHub Copilot CLI | Components, utilities, tests, docs (headless `copilot -p`) | Copilot Fusion (auto) |

---

## Part 1 — Builder → Claude Code

### Step 1 — Tool setup
**Purpose:** make sure the helper CLIs are installed and current before the event.

> is antigravity cli installed here? if no install it. it yes update it to the latest version

> install github copilot cli too

> my mac is showing this, fix this issue *(screenshot of macOS "copilot Not Opened" Gatekeeper warning)*

> update copilot to the latest version. also i will be using copilot cli for tasks just antigravity to code the app faster

### Step 2 — Working style
**Purpose:** set the multi-agent build strategy (lead AI + two helper AIs in parallel).

> i will be using claude code and antigravity cli to vibe code a project for a hackathon. give basic tasks to antigravity and rest will be done by you to vibe code the app fatest.

> open antigravity in terminal one and copillot in terminal 2. i will use antigravity through my google account which has google pro

> use hydrogen xhigh in antigravity and gpt 6 in copilot. i will be using groq api for that.
>
> you will be using antigravity cli and copilot cli to make the app in parallel and in the fatest way possible

> Use Fusion for now

### Step 3 — Problem statement
**Purpose:** hand over the official brief (PDF + problem statement image: "The Agent Trio (AI Event Planner)").

> @syntaxsquadXpromptwars.pdf here are the details of the hackathon and the problem statement.

### Step 4 — Start building
**Purpose:** begin the build.

> i talked to the hackathon judges they said start building from now 9am

### Step 5 — Groq key ready
**Purpose:** unblock live testing of the agents (key stored only in `.env.local`, never committed).

> Key added

### Step 6 — Check on helpers
**Purpose:** confirm the helper AIs are doing real work.

> are you using antigravity and copilot?

### Step 7 — Full build specification
**Purpose:** lock down repo rules, shared contract, presets, helper tasks (UI upgrades, validators, tests, exporters) and this prompt log.

````text
if its not done then do these things:

We are building "The Agent Trio — AI Event Planner" for a 4-hour hackathon (PromptWars x Syntax Squad). The user enters event type, date, budget and number of guests; three AI agents (Mastermind, Workhorse, Devil's Advocate) collaborate to produce a schedule, a budget split and a checklist. Judging: creativity 20, problem-solving 20, output quality/working state 20, prompt clarity 15, accuracy 15, presentation 10.

HARD RULES (repo is judged):
- Single git branch (main) only. Never create branches or worktrees. Repo must stay < 10 MB.
- Never commit secrets. GROQ_API_KEY lives only in .env.local (gitignored) and the host's env settings. Add .env.example with placeholder values.
- Commit after every meaningful milestone with clear messages (commit history is checked).
- Keep a PROMPTS.md file: append every prompt I give you (verbatim, with a step number and one-line purpose) and every prompt you send to Antigravity CLI or Copilot CLI.

STACK: Next.js (latest, App Router) + TypeScript + Tailwind CSS + zod + groq-sdk. Deployable on Vercel or Netlify with zero config.

DO NOW:
1. Scaffold the Next.js app in the current repo folder. Set up .gitignore (node_modules, .next, .env*, except .env.example, and .agents/logs/).
2. Create src/lib/types.ts: the SINGLE shared contract every other file uses. Define with zod schemas + inferred TS types:
   - EventInput { eventType, date (ISO), startTime, endTime, budget (number), currency (default "INR"), guests (int), city?, notes? }
   - PlanStep { id, title, kind: "schedule" | "budget" | "checklist", instructions, dependsOn: string[] }
   - ScheduleItem { id, start "HH:MM", end "HH:MM", title, owner, notes }
   - BudgetLine { id, category, amount, perGuest, rationale }
   - ChecklistItem { id, task, dueOffsetDays (days before event, int), owner, priority: "high"|"medium"|"low", done: boolean }
   - Issue { id, severity: "critical"|"warning"|"info", source: "rule"|"llm", targetStepId, message, suggestedFix }
   - AgentEvent { ts, agent: "mastermind"|"workhorse"|"devils_advocate"|"system", type: "thinking"|"output"|"issue"|"fix"|"done", message, payload? } — this drives the live activity feed.
   - FinalPlan { input, schedule[], budget[], checklist[], issues[], rounds, verified: boolean, revisionLog[] }
3. Create src/lib/presets.ts with 4 sample inputs (college fest, workshop, birthday party, wedding reception) using realistic Indian ₹ budgets.
4. Create empty placeholder files with TODO headers for the components the helpers will build (see below) so imports resolve.
5. Verify `npm run build` passes, then commit.

THEN START THE HELPERS IN PARALLEL (run in the background with your Bash tool, keep working while they run):
- First run `agy --help` and `copilot --help` to confirm the headless flags available on this machine.
- Antigravity CLI: `timeout 900 agy -p "<task>" <auto-approve flag from agy --help> > .agents/logs/agy-1.log 2>&1`. agy's headless mode has a known bug where it hangs without a TTY: if the log is still empty after ~3 minutes, kill it and do that task yourself.
- Copilot CLI: `copilot -p "<task>" -s --allow-all-tools --deny-tool='shell(git push)' --deny-tool='shell(git commit)' --deny-tool='shell(git checkout)' > .agents/logs/copilot-1.log 2>&1`
- Every helper prompt must say: "Only create/edit the files listed. Do not run git. Do not install new dependencies unless listed. Import types only from src/lib/types.ts and do not modify it."

ANTIGRAVITY TASK A (basic UI components, pure presentational, props in → JSX out, Tailwind, no API calls):
  - src/components/EventForm.tsx: inputs for EventInput, preset chips from presets.ts, validation messages using the zod schema, a big "Assemble the Trio" submit button. Props: onSubmit(input), disabled.
  - src/components/ScheduleTimeline.tsx: vertical timeline of ScheduleItem[] with time labels; highlights items whose ids are in a `flaggedIds` prop.
  - src/components/BudgetBreakdown.tsx: table + a simple SVG donut chart (no chart library) of BudgetLine[], shows total vs budget with an over/under badge.
  - src/components/ChecklistBoard.tsx: ChecklistItem[] grouped by "T-30 days / T-7 / T-1 / Event day", checkboxes toggle locally, priority pills.

COPILOT TASK B (utilities and tests):
  - src/lib/validators.ts: deterministic checks returning Issue[] (source "rule"): budget total > budget (critical), any line negative or zero, schedule overlaps, items outside startTime–endTime, end before start, perGuest math wrong (>2% off), checklist missing essentials for the event type (venue, food/catering, invitations, first-aid, permissions for college events), unrealistic per-guest food cost (< ₹80 or > 40% of total budget for food), checklist tasks due after the event.
  - Set up vitest and write src/lib/validators.test.ts covering each rule with pass and fail cases.
  - src/lib/exporters.ts: toMarkdown(FinalPlan), toICS(FinalPlan) (one VEVENT per schedule item on the event date), toJSON.

When helpers finish: read their logs, review the diffs carefully, fix anything that breaks types or the build, then commit as "feat: UI components (antigravity) + validators/exporters (copilot), reviewed".
````

**How it was applied:** most of this was already built earlier in the session under equivalent names (`types.ts` contract, `validators.ts`, `exportPlan.ts`, `EventForm`, `ScheduleView`/`BudgetView`/`ChecklistView`), so the lead AI kept the working code and the existing names and only filled the gaps: `presets.ts` with the wedding preset, `.agents/logs/` ignore, this file, the donut chart + T-minus checklist grouping + flagged schedule items (Antigravity), and the essentials/food-share rules, vitest tests, and ICS/JSON exporters (Copilot).

### Step 8 — Agent layer (Step 2 of the build spec)
**Purpose:** harden the agent layer: per-role Groq models from the live list, JSON calls with zod + retry, sectioned agent prompts, a validated and rate-limited API route, and a smoke test.

````text
if its not done then do these things:

Step 2: build the agent layer. Log this prompt in PROMPTS.md.

1. src/lib/groq.ts (server only):
   - Call GET https://api.groq.com/openai/v1/models once now (with my key from .env.local) and print which models are available. Pick defaults from the live list: a strong model for Mastermind and Devil's Advocate (prefer openai/gpt-oss-120b) and a fast one for Workhorse (prefer openai/gpt-oss-20b or llama-3.3-70b-versatile). Make them configurable via env: GROQ_MODEL_MASTERMIND, GROQ_MODEL_WORKHORSE, GROQ_MODEL_ADVOCATE.
   - callAgentJSON(model, system, user, zodSchema): use response_format json_schema with strict:true when the model supports it; otherwise fall back to json_object. Parse with zod; on a parse failure, retry once and send the zod error back to the model. Handle 429 with exponential backoff (respect retry-after). Use a 25s timeout. Use low temperature (0.3) for Mastermind/Advocate and 0.6 for Workhorse.

2. src/lib/agents/prompts.ts: well-structured system prompts (these are judged, so make them clean, sectioned and explicit about the output schema):
   - MASTERMIND: "You are the project lead of an event-planning team." Takes EventInput and returns { summary, assumptions[], steps: PlanStep[] } with 5–8 steps covering schedule, budget split and checklist, ordered by dependency (budget before vendor-related checklist items, etc.). It must state assumptions explicitly (e.g. venue already booked?).
   - WORKHORSE: "You are the executor." Takes EventInput + one PlanStep + the outputs completed so far + optional Issue[] to fix, and returns only the artifact for that step kind (ScheduleItem[] / BudgetLine[] / ChecklistItem[]) plus a short `notes`. When fixing, it must address every issue id and say how in `fixNotes`.
   - DEVIL'S ADVOCATE: "You are a skeptical reviewer whose job is to find what will go wrong." Takes EventInput + the full draft + the rule-based issues already found, and returns additional Issue[] (source "llm") about practical risks: weather/backup venue, vendor lead times, buffer time between sessions, crowd management for the guest count, contingency fund (should be 5–10%), accessibility, food dietary options. It must target a specific step id and give a concrete suggestedFix, and must NOT repeat rule issues. If the plan is solid, it returns an empty list.
   - All prompts: use the currency given, use Indian context by default when city is missing, never invent vendor names or phone numbers, and output JSON only.

3. src/app/api/agent/route.ts: POST { role, payload }. Validate with zod, choose the system prompt + model by role, call Groq, and return JSON. Add a simple in-memory per-IP rate limit (e.g. 30 req/min) and size limits on the input. Never return the key or raw provider errors to the client.

4. Write a quick script (scripts/smoke.ts) that runs Mastermind → one Workhorse step → Advocate on the "birthday party" preset and prints the results. Run it, fix issues, then commit.
````

**How it was applied:** the agent layer already existed (`src/lib/llm.ts`, `src/lib/prompts.ts`, `src/lib/agentClient.ts`, `src/app/api/agent/route.ts`), so the lead AI kept those files and filled the gaps:
- Live `/models` list showed `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b` and others, but **no** `llama-3.3-70b-versatile`. Defaults: Mastermind + fixes on gpt-oss-120b, Workhorse + Devil's Advocate on gpt-oss-20b (the free tier allows 8,000 tokens/min per model, and Qwen only 1,000 output tokens/min, so it was dropped). Env overrides: `GROQ_MODEL_MASTERMIND`, `GROQ_MODEL_WORKHORSE`, `GROQ_MODEL_FIXER`, `GROQ_MODEL_ADVOCATE`.
- Temperatures are now chosen on the server per role (0.3 / 0.6 / 0.4 fix / 0.3).
- Prompts rewritten with ROLE / INPUT / RULES / OUTPUT sections and shared rules (currency, Indian default, no invented vendor names or phone numbers, JSON only); Mastermind gives 5-8 steps with `dependsOn`; fix mode answers every issue id in `fixNotes`; Devil's Advocate targets a `stepId`, covers the listed risk areas and returns an empty list when the plan is solid.
- Route: zod-validated body, per-IP limit of 30 calls/min, size limits, safe error messages only.
- `json_schema` strict mode was not used: the existing JSON mode + zod validation + retry-with-error loop already returns valid output reliably, and strict mode would require every optional field to be made required.
- `scripts/smoke.ts` (`npm run smoke`) passed: Mastermind 2.1 s, Workhorse 0.5 s, Devil's Advocate 1.1 s.

---

## Part 2 — Claude Code → helper AIs

Each brief gives the helper a strict list of files it may touch, so all three AIs could work at the same time without conflicts. Full text below (also kept as files in [`prompts/build/`](prompts/build/)).

### H1 — Antigravity CLI: Plan view components (schedule, budget, checklist, Devil's Advocate report)
**File:** [`prompts/build/antigravity-plan-views.md`](prompts/build/antigravity-plan-views.md)  
**Command:** `agy -p "<prompt>" --model gemini-4-hydrogen-xhigh --mode accept-edits`

````text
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
````

### H2 — Copilot CLI: Event form with presets + live agent timeline
**File:** [`prompts/build/copilot-form-timeline.md`](prompts/build/copilot-form-timeline.md)  
**Command:** `copilot -p "<prompt>" --allow-all-tools --no-ask-user`

````text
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
````

### H3 — Copilot CLI: README + documented agent prompts
**File:** [`prompts/build/copilot-docs.md`](prompts/build/copilot-docs.md)  
**Command:** `copilot -p "<prompt>" --allow-all-tools --no-ask-user`

````text
You are writing documentation for "Agent Trio — AI Event Planner", a hackathon project for PromptWars × Syntax Squad (Hack2skill). Judges score: creativity 20, problem-solving 20, output quality 20, PROMPT CLARITY 15, accuracy 15, PRESENTATION (README) 10. Make the docs excellent for those judges.

Read these files first (do not modify any of them): `src/lib/prompts.ts`, `src/lib/orchestrator.ts`, `src/lib/validators.ts`, `src/lib/agentClient.ts`, `src/app/api/agent/route.ts`, `src/lib/types.ts`, and everything in `prompts/build/`.

Create or overwrite exactly these 2 files and touch NO other file:

1. `prompts/agents.md` — "Agent prompts". For each agent (Mastermind, Workhorse, Workhorse in fix mode, Devil's Advocate): its role, the exact system prompt copied verbatim from `src/lib/prompts.ts` in a fenced block, the JSON output shape it must return, and 2-3 bullets on the prompt-engineering choices (why strict JSON, why hard numbers, why the Devil's Advocate is told not to repeat rule-check findings, why fixes return the full section, the retry-with-validation-error loop in agentClient.ts). Then a section "Rule checks that back up the Devil's Advocate" listing every deterministic check in `src/lib/validators.ts` in plain English.

2. `README.md` — replace the create-next-app boilerplate completely. Sections:
   - Title + one-line pitch + a placeholder line exactly `**Live demo:** LIVE_URL_PLACEHOLDER`
   - The problem (from the PromptWars "Agent Trio" statement: organising events by hand, overspending, clashing timings, forgotten items, a single AI can't catch its own mistakes).
   - How it works: a mermaid flowchart (Event form → Mastermind → Workhorse budget+schedule in parallel → Workhorse checklist → Devil's Advocate rule checks + AI review → revise loop back to Workhorse max 2 times → Final plan), then a short explanation of each agent.
   - What makes it different (live agent timeline, hybrid code+AI auditing, "What the Devil's Advocate caught" report with resolved issues, Markdown/PDF export, whitelisted agent API — not an open LLM proxy, each agent call is a short request so it works on serverless limits).
   - Features list (inputs, outputs, presets).
   - Tech stack (Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Groq API with `openai/gpt-oss-120b` by default, zod validation, Netlify).
   - Project structure tree of `src/` with one-line descriptions.
   - Run locally: `npm install`, copy `.env.example` to `.env.local` and set `GROQ_API_KEY`, `npm run dev`, open http://localhost:3000.
   - Deploy: Netlify, set `GROQ_API_KEY` (and optional `GROQ_MODEL`) as environment variables.
   - Key prompts: summarise each agent prompt in 1-2 lines and link to `prompts/agents.md`.
   - How it was built: vibe-coded during the PromptWars build window with three AI coding tools working in parallel — Claude Code (lead: architecture, agent orchestration, rule checks, API, integration, deploy), Antigravity CLI on Gemini (plan view components; prompt in `prompts/build/antigravity-plan-views.md`), GitHub Copilot CLI (event form, agent timeline, these docs; prompts in `prompts/build/copilot-*.md`). Mention that each tool got a strict file-ownership brief so they could work at the same time without conflicts.
   - Security: no secrets in the repo, API key only on the server, `.env*` ignored.
   - Credits line: Built for PromptWars × Syntax Squad by Hack2skill.
   Keep it scannable: short paragraphs, tables where useful, no fluff, no emojis overload (a few are fine).

Do NOT run any git commands. Do not start a dev server. Do not invent features that are not in the code.
````

### H4 — Antigravity CLI: "How the Agent Trio works" section
**File:** [`prompts/build/antigravity-how-it-works.md`](prompts/build/antigravity-how-it-works.md)  
**Command:** `agy -p "<prompt>" --model gemini-4-hydrogen-xhigh --mode accept-edits`

````text
You are adding one UI component to "Agent Trio", an AI event planner (Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4). Read `src/lib/prompts.ts` and `src/lib/validators.ts` to understand what the agents and rule checks do (do not edit them).

Create exactly ONE file and touch NO other file: `src/components/HowItWorks.tsx`
`export default function HowItWorks()` — a static section explaining the team, shown under the main form on the home page:
- Heading "How the Agent Trio works" and a one-line subtitle: "A single AI drafts fast but misses its own mistakes. Three agents with different jobs catch them."
- 3 cards in a responsive grid (1 column mobile, 3 columns desktop), connected by arrows on desktop:
  1. Mastermind (violet-400 accent, initials "MM"): "Breaks your event into 6-9 concrete steps across schedule, budget and checklist, with hard numbers and constraints."
  2. Workhorse (amber-400, "WH"): "Builds the budget and schedule in parallel, then a checklist that prepares everything they rely on."
  3. Devil's Advocate (rose-400, "DA"): "Runs code checks (overspend, time clashes, impossible deadlines, food per guest) plus a practical AI review, and sends work back until it passes."
- Below the cards, a slim rose-tinted strip with a looping arrow icon: "Up to 2 revision rounds. Every issue it finds is shown in the final report, with what was fixed."
Style: dark theme, cards `rounded-2xl border border-white/10 bg-white/5 p-5`, text `text-slate-100`, muted `text-slate-400`. Inline SVG icons only, no new dependencies. Server component (no "use client").

Do NOT run any shell or terminal commands: use only your file read and file write tools. Do not edit any other file.
````

### H5 — Copilot CLI: LinkedIn post draft
**File:** [`prompts/build/copilot-linkedin.md`](prompts/build/copilot-linkedin.md)  
**Command:** `copilot -p "<prompt>" --allow-all-tools --no-ask-user`

````text
Read `README.md` and `prompts/agents.md` (do not modify them). Create exactly ONE file and touch no other file: `docs/linkedin-post.md`.

It must contain a ready-to-post LinkedIn post (first person, solo builder) for the PromptWars × Syntax Squad hackathon by Hack2skill, showcasing "Agent Trio — AI Event Planner":
- Hook line, then 3-4 short paragraphs: the problem (events go wrong through overspending, clashing timings and forgotten items; one AI can't catch its own mistakes), what I built (Mastermind plans, Workhorse executes, Devil's Advocate audits with code checks + AI review and sends work back), what stood out (hybrid code + AI auditing, live agent timeline, "What the Devil's Advocate caught" report), and how I built it (vibe-coded in the build window with Claude Code, Antigravity CLI and GitHub Copilot CLI working in parallel; app runs on Groq).
- Lines exactly: `🔗 Live demo: LIVE_URL_PLACEHOLDER` and `💻 Code: REPO_URL_PLACEHOLDER`
- Tag line: `@Syntax Squad @Hack2skill` (the author will convert these to real tags in LinkedIn).
- 6-8 hashtags including #PromptWars #Hack2skill #SyntaxSquad #AIAgents #BuildWithAI.
Under 1,300 characters for the post body. Plain text friendly (no markdown headings inside the post). Do not run git commands.
````

### H6 — Antigravity CLI: Donut chart, T-minus checklist buckets, flagged schedule items
**File:** [`prompts/build/antigravity-ui-upgrades.md`](prompts/build/antigravity-ui-upgrades.md)  
**Command:** `timeout 900 agy -p "<prompt>" --model gemini-4-hydrogen-xhigh --mode accept-edits > .agents/logs/agy-1.log`

````text
You are upgrading UI components you built earlier for "Agent Trio", an AI event planner (Next.js 16, React 19, TypeScript, Tailwind CSS v4). Read `src/lib/types.ts` first; import types only from it and do not modify it.

Only create/edit the files listed. Do not run git. Do not install new dependencies. Do NOT run any shell or terminal commands: use only your file read and file write tools.

Edit exactly these 3 files and nothing else:

1. `src/components/plan/BudgetView.tsx` — keep the existing props `{ budget: BudgetPlan; guests: number }` and everything that works. ADD a simple SVG donut chart (no chart library): one arc per budget line plus the reserve (striped or grey), centre label showing total planned and "of ₹X". Place it next to the allocation summary (side by side on desktop, stacked on mobile). Use the same colour per category as the existing stacked bar and table so they match. Add an over/under badge near the total: "Over by ₹X" (rose) or "Under by ₹X" (emerald) comparing sum(lines)+reserve with total.

2. `src/components/plan/ChecklistView.tsx` — keep the existing props `{ items: ChecklistItem[] }`, checkboxes, progress bar and filters. CHANGE the grouping from category to time buckets based on `dueDaysBefore`: "T-30+ days" (>= 30), "T-7 to T-29" (7-29), "T-1 to T-6" (1-6), "Event day" (0). Show buckets in that order, skip empty ones, show each item's category as a small tag instead.

3. `src/components/plan/ScheduleView.tsx` — change the props to `{ items: ScheduleItem[]; flaggedIds?: string[] }` (flaggedIds optional, default []). Items whose `id` is in `flaggedIds` get a rose ring/border and a small "Flagged by Devil's Advocate" tag. Keep everything else.

Keep the dark theme (cards `rounded-2xl border border-white/10 bg-white/5 p-5`, text `text-slate-100`, muted `text-slate-400`), accessibility (aria labels on the SVG: role="img" with an aria-label summarising the split) and mobile-first layout.
````

### H7 — Copilot CLI: Extra rule checks, vitest tests, ICS/JSON exporters
**File:** [`prompts/build/copilot-validators-tests-exports.md`](prompts/build/copilot-validators-tests-exports.md)  
**Command:** `timeout 900 copilot -p "<prompt>" -s --allow-all-tools --no-ask-user --deny-tool='shell(git push)' --deny-tool='shell(git commit)' --deny-tool='shell(git checkout)' > .agents/logs/copilot-1.log`

````text
You are working on "Agent Trio", an AI event planner (Next.js 16, TypeScript). Read `src/lib/types.ts`, `src/lib/validators.ts`, `src/lib/exportPlan.ts` and `src/lib/orchestrator.ts` first.

Only create/edit the files listed. Do not run git. Do not install new dependencies unless listed. Import types only from src/lib/types.ts and do not modify it.

Files you may create/edit: `src/lib/validators.ts`, `src/lib/validators.test.ts`, `src/lib/exportPlan.ts`, `src/lib/exportPlan.test.ts`, `vitest.config.ts`, `package.json` (ONLY to add the devDependency and the "test" script below). Allowed new dependency: `vitest` (dev). Install it with `npm install -D vitest`.

1. `src/lib/validators.ts` — keep `runRuleChecks(input, plan)` and every existing check and its exported helpers (`toMinutes`, `daysUntil`). Keep the Issue shape from types.ts (severity "critical" | "major" | "minor", source "rule"). ADD these rule checks:
   - Missing essentials in the checklist (match task + category text, case-insensitive, with sensible synonyms): venue, food/catering, invitations/registration/promotion, first aid/medical. For event types containing "college", "fest" or "university" also require permission/approval from college authorities. Severity "major", section "checklist", fix tells the Workhorse exactly which tasks to add.
   - Food share too high: food/catering lines (use the existing FOOD regex) above 40% of the total budget → "major", section "budget". Keep the existing too-low per-guest food check.
   Keep the code readable with one small function per rule group.

2. `src/lib/validators.test.ts` — vitest tests for EVERY rule in validators.ts with at least one passing case (no issue raised) and one failing case (issue raised with the right section and severity). Build small fixture plans with a helper. Use a date far in the future for `input.date` so deadline tests are stable, except the overdue-deadline test, which should use a date a few days from now computed at test time.

3. `src/lib/exportPlan.ts` — keep `planToMarkdown`. ADD `planToICS(result: FinalResult): string` producing a valid iCalendar file (VCALENDAR with PRODID "-//Agent Trio//EN", VERSION 2.0, CRLF line endings) with one VEVENT per schedule item on the event date (DTSTART/DTEND as local floating time `YYYYMMDDTHHMMSS`, SUMMARY = title, DESCRIPTION = description + owner, UID unique per item, DTSTAMP now in UTC), escaping commas, semicolons and newlines. ADD `planToJSON(result: FinalResult): string` (pretty-printed, 2 spaces).

4. `src/lib/exportPlan.test.ts` — tests that the ICS has one VEVENT per schedule item, correct DTSTART for a known item, CRLF endings and escaping; JSON round-trips.

5. `vitest.config.ts` with node environment and the `@/` alias resolving to `./src`. Add `"test": "vitest run"` to package.json scripts.

Finally run `npx vitest run` and `npx tsc --noEmit` (ignore any pre-existing error about `LayoutProps` in src/app/layout.tsx) and fix failures in YOUR files only.
````

### Notes from running the helpers
- Antigravity's headless mode cannot approve shell commands, and an "approve everything" flag was refused by the lead AI's safety checks, so Antigravity briefs tell it to use only its file tools; the lead AI type-checks its output.
- Every helper diff was reviewed (type-check, lint, build, and a live run in the browser) before it was committed.
