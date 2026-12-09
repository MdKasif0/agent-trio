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

### Step 9 — Orchestration loop (Step 3 of the build spec)
**Purpose:** make the Mastermind → Workhorse → Devil's Advocate loop explicit: dependency-ordered execution, per-issue and before → after fix events, a revision log, up to 3 rounds, a Verified flag, a code safety net, cancellation and loop tests; delegate README sections and the live feed UI.

````text
if its not done then do these things:

Step 3: the orchestration loop — the heart of the judging criteria. Log this prompt in PROMPTS.md.

src/lib/orchestrator.ts (runs in the browser, calls /api/agent):
runTrio(input, onEvent: (AgentEvent) => void, signal?: AbortSignal): Promise<FinalPlan>
  1. Mastermind → plan. Emit events for the summary, assumptions and each assigned step ("Mastermind assigned 'Split the budget' to Workhorse").
  2. Workhorse executes steps in dependency order (independent steps may run 2 at a time, max). Emit thinking/output events per step.
  3. REVIEW ROUND: run validators.ts (rule issues) first, then Devil's Advocate (llm issues). Emit each issue as an event with severity.
  4. If any critical or warning issues exist: group them by targetStepId and send ONLY those steps back to Workhorse with the issues. Emit "fix" events showing before → after (e.g. "Catering ₹42,000 → ₹36,000, budget now ₹1,000 under"). Record every change in revisionLog.
  5. Repeat for at most 3 rounds. verified = true only when no critical issues remain and all rule checks pass. If round 3 still has issues, keep them in FinalPlan.issues as "Remaining risks" (never hide them).
  6. Final safety net in code: if the budget still exceeds the limit, scale the non-contingency lines proportionally and log it as a system fix.
  Support cancellation via AbortSignal, and surface agent failures as clear events instead of crashing.

Add unit tests for the loop with a mocked /api/agent (one test where the advocate forces a fix, one where everything passes in round 1). Run the tests and the smoke test, then commit.

While you build this, delegate in parallel (background, same rules as before, log the prompts):
- COPILOT TASK C: write README.md skeleton sections (Overview, Problem, How the Trio works with a mermaid diagram, Tech stack, Run locally, Environment variables, Prompts used → link to PROMPTS.md, Live demo: TODO, Screenshots: TODO). Edit README.md only.
- ANTIGRAVITY TASK D: src/components/AgentFeed.tsx — a live "war room" feed of AgentEvent[] with three agent avatars/colours (Mastermind = indigo/strategist, Workhorse = amber/builder, Devil's Advocate = red/critic). New events animate in; issue events show a severity badge; fix events show before→after. Also src/components/RoundTracker.tsx — shows "Round 1/3 → 2/3 → Verified ✓" progress. Presentational only.
Review their output before committing.
````

**How it was applied:**
- `runTrio(input, onEvent, signal)` added in `src/lib/orchestrator.ts` (the existing `runAgentTrio` stays as the internal entry). New event kinds `issue`, `fix`, `round`; new types `RevisionEntry`, `RoundInfo`; `FinalResult` gained `verified`, `remainingIssues` and `revisionLog` (the spec's `FinalPlan` / `FinalPlan.issues`).
- Sections run in waves from the Mastermind's `dependsOn` graph (`sectionWaves`, max 2 at once). Fixes send only the affected sections and only the targeted step ids. `diffSection` produces the before → after entries; `enforceBudget` is the safety net.
- Mastermind, Devil's Advocate or a single fix failing now emits an error event and the loop continues (fallback plan / rule checks only / keep previous version). Abort stops at the next step and cancels in-flight fetches and back-off waits.
- The spec's "warning" severity maps to `major`. Rounds after the first block only on critical issues or failed rule checks, so the reviewer cannot keep moving the goalposts.
- `src/lib/orchestrator.test.ts`: 8 tests with a mocked `/api/agent` (approved in round 1, advocate forces a budget fix with before → after, AI review failure, cancellation, wave ordering, safety net). Suite: 39 / 39 pass. `npm run smoke` passes.
- Copilot's README draft was written while the loop was mid-rewrite and said the safety net / revision log / Verified state did not exist; the lead AI corrected those lines.

### Step 10 — Product experience (Step 4 of the build spec)
**Purpose:** turn the app into a real product: live split layout, Risks & Fixes tab, exports with a one-page print view, a what-if re-plan, polish; delegate exporter tests and CI.

````text
if its not done then do these things:

Step 4: wire the experience together and make it look like a real product. Log this prompt in PROMPTS.md.

1. src/app/page.tsx flow: Hero (one line: "Three AI agents plan your event — and argue until it's right") → EventForm → on submit, a split layout: left = AgentFeed + RoundTracker streaming live from runTrio's onEvent; right = results tabs (Schedule / Budget / Checklist / Risks & Fixes) that fill in as artifacts arrive.
2. The "Risks & Fixes" tab is our differentiator: list every issue the Devil's Advocate or the rules caught, what Workhorse changed, and which round. Show a "Verified ✓" or "Needs attention" banner. Flagged schedule items and budget lines are highlighted in the other tabs.
3. Export bar: Copy as Markdown, Download .ics (add the schedule to your calendar), Download JSON, and Print/Save PDF (add a print stylesheet that renders a clean one-page plan).
4. A "What-if" panel after the plan is done: sliders for budget −30%..+30% and guests −30%..+50%. Re-running sends the current plan + the new constraints to the Trio (Mastermind decides what to change, Workhorse adjusts, Devil's Advocate re-checks) instead of starting from scratch.
5. Polish: responsive down to 375px, dark theme by default with good contrast, loading skeletons, empty and error states with retry, a Cancel button, ₹ formatting with Indian grouping (1,25,000), and keyboard-accessible controls with labels. Save the last plan in localStorage inside try/catch.
6. Review Antigravity's components and refactor them for consistency (spacing, colours, typography) so the whole page feels like one design system.
Run the build and test all 4 presets end to end in the browser, fix bugs, then commit.

Parallel (background):
- COPILOT TASK E: add tests for exporters.ts (valid ICS format, markdown contains all sections), and a GitHub Actions workflow .github/workflows/ci.yml that runs lint + test + build on push. Only those files.
````

**How it was applied:** new `page.tsx` (hero → form that collapses into a summary bar → war room on the left, results on the right that fill in from new `artifact` events). New `RisksFixesView` (Verified ✓ / Needs attention banner, every issue per round with Fixed/Open, the Workhorse's before → after changes per round, remaining risks), `WhatIfPanel` + `runWhatIf()` in the orchestrator (Mastermind returns 1–4 change steps for the affected sections, Workhorse revises the current plan, then the normal review loop), `PrintPlan` + an A4 print stylesheet, flagged budget lines in `BudgetView`, retry / cancel / skeletons / localStorage restore. Antigravity's agent cards were made compact for the narrow column and the page grid fixed for 375 px. Tested in the browser: Birthday party (Verified in 12 s), what-if −30 % budget / +20 % guests (adjusted, re-reviewed, Verified), College fest (Verified in 14 s), all tabs at 375 px with no horizontal scroll.

### Step 11 — Ship it (Step 5 of the build spec)
**Purpose:** harden (all checks, every preset twice, edge cases), security scan, deploy, finish the README with screenshots, run the submission checklist and draft the LinkedIn post.

````text
if its not done then do these things:

Step 5: ship it. Log this prompt in PROMPTS.md.

1. Hardening: run lint, typecheck, tests and the build — everything must pass. Run each preset 2 times and an edge case (tiny budget ₹2,000 with 100 guests; same-day event; 1 guest). The app must respond gracefully: the Devil's Advocate should flag an impossible budget clearly rather than produce nonsense.
2. Security check: grep the whole repo and git history for "gsk_" and any key-like strings; confirm .env.local is untracked; confirm the API route never exposes the key or a stack trace.
3. Deploy: deploy to Vercel (or Netlify) from the GitHub repo, and set GROQ_API_KEY and the model env vars in the dashboard. Open the live URL and run one full plan there.
4. README (Presentation is 10 points): finish it — live link at the top, a 3-line pitch, the mermaid agent-flow diagram, a "Why three agents beat one" section with a real example from a test run (what the Devil's Advocate caught and how Workhorse fixed it), features, tech stack, run-locally steps, env vars table, "How it was built" (Claude Code orchestrating Antigravity CLI + Copilot CLI in parallel, with the task split), and a "Key prompts" section summarising the 3 agent system prompts with a link to PROMPTS.md. Add 2–3 screenshots taken from the live app (compressed, keep the repo < 10 MB).
5. Final submission checks, and report each as pass/fail: repo public; exactly one branch (`git branch -a`); repo size < 10 MB; no secrets; README has the live link; PROMPTS.md complete; the live link works in a private window.
6. Draft a LinkedIn post (under 200 words) that tags Syntax Squad and Hack2skill, has the repo link and live link, a hook line, 3 bullets on what makes it unique, and hashtags #PromptWars #Hack2skill #BuildWithAI. Save it as LINKEDIN_POST.md for me to copy (don't commit it if I say so).
Commit and push.
````

**How it was applied:** see the "Submission checks" notes at the end of this file. Added a feasibility rule (`feasibilityIssues`): a budget under ₹150 per guest is flagged up front as a critical, *unfixable* problem with concrete options, so the loop does not waste rounds on it and the plan is never marked Verified. `scripts/e2e.ts` (`npm run e2e`) runs the real orchestrator for every preset twice plus the three edge cases. Deployed with the Netlify CLI; `GROQ_API_KEY` was added in the Netlify dashboard by the user (the lead AI never handles the key).

---

### Step 12 — Run it locally
**Purpose:** start the dev server and open the app.

````text
run the app in local host
````

**How it was applied:** `npm run dev` on port 3000, opened in the in-app browser.

---

### Step 13 — Premium redesign with light + dark themes
**Purpose:** use Anthropic's design skill to give the app a polished startup-grade UI, without purple or "AI" colours, with a light theme and detailed micro-interactions.

````text
use anthropic design skill to make the app ui/ux like a million dollar startup website. do not use purple or any ai slop colours. add light theme too. keep detailing for every small interactions
````

**How it was applied:** ran the `design:design-system` skill to audit the old UI and define the "Paper & Ink" system (`docs/DESIGN_SYSTEM.md`): warm paper/ink neutrals, three agent colours (ink-blue, ochre, brick), status colours, Instrument Serif + Geist, motion rules with reduced-motion support. Tokens live in `globals.css` and switch with `<html data-theme>` (pre-paint script, no flash; `ThemeToggle`). The lead AI restyled the page shell, Risks & Fixes and What-if; Antigravity (H11) and Copilot (H12) restyled the other components in parallel from a shared brief.

---

### Step 14 — Model fallback
**Purpose:** keep the app working when a Groq model runs out of its free daily tokens.

````text
Yes, add fallback
````

(Answer to the lead AI's question "Should I add fallback Groq models for when the daily limit runs out?", asked after both gpt-oss models hit Groq's 200k tokens-per-day limit.)

**How it was applied:** `/api/agent` tries the agent's model, then `GROQ_FALLBACK_MODELS` (default `qwen/qwen3.8-27b`, then the other gpt-oss model). A model that hit its daily limit is skipped until Groq says it resets. When every model is out, the route answers `quota: "daily"` without calling Groq, and the browser stops the run with a clear message.

---

### Step 15 — Fewer API requests
**Purpose:** cut how many model calls and tokens each plan uses.

````text
its using a lot of api request. optimise it
````

**How it was applied:** server cache for identical agent requests (a repeated preset replays for free); browser retries on 429 cut from 4 to 2 and none on a used-up daily quota; plain overspend fixed in code (`enforceBudget`) instead of a Workhorse call; the Devil's Advocate is not called again when a fix round left the plan unchanged; draft and fix prompts send one-line summaries of the other sections instead of their full JSON. New tests count the calls (`orchestrator.test.ts`, `api/agent/route.test.ts`).

---

### Step 16 — Questions about splitting API keys
**Purpose:** ask whether separate APIs or keys per agent would avoid the rate limits.

````text
what if i use different api for each agent? will it work?
````

````text
Several Groq keys from different  account?
````

**How it was applied:** answered, no code change. Keys in one Groq account share its limits; keys from several accounts would work technically, but Groq's Acceptable Use Policy forbids exceeding rate limits "by registering multiple accounts", so the lead AI advised against it. Different providers per agent, or Groq Dev Tier, were offered instead.

---

### Step 17 — Host on Google Cloud
**Purpose:** deploy on Google Cloud for the judges' bonus points.

````text
judges told there is extra 5 points if i host it on google cloud. so host it on google cloud
````

Follow-ups during the deploy, verbatim: "Signed in", "i will login with another google account, send the login", "Signed in", "use the free credits on google cloud", "Trial activated", "which command?".

**How it was applied:** added a multi-stage `Dockerfile` (Next standalone server, port 8080, non-root), `.dockerignore`/`.gcloudignore`, installed the gcloud CLI, and deployed with `gcloud run deploy --source .` to Cloud Run in asia-south1 on the user's free-trial project (max 3 instances, scales to zero). The user signed in to Google and activated the free trial themselves, and set `GROQ_API_KEY` on the service with a command that reads it from `.env.local`, so the lead AI never handled the key. Cloud Run is now the primary live link; Netlify stays as a mirror.

---

### Step 18 — Gemini on the free trial?
**Purpose:** ask whether the Google Cloud free-trial credits can pay for Gemini models, and their limits.

````text
can i use gemini models instead of groq models from the free trial of google cloud? what are the models i can use and what are their limits. answer in short
````

**How it was applied:** answered, no code change. Google's free-trial terms say the $300 credit can't pay for Gemini/Vertex AI for sign-ups on or after 16 Nov 2026; the free route is the Gemini API free tier in Google AI Studio (separate key, per-minute and per-day limits).

---

### Step 19 — Switch the agents to Gemini 3.5 Flash-Lite
**Purpose:** replace Groq with the Google AI Studio API.

````text
instead of using groq api use google ai studio api. use this model in that: Gemini 3.5 Flash Lite
````

**How it was applied:** `src/lib/llm.ts` now calls the Gemini API (`generateContent`, `gemini-3.5-flash-lite`) for all four agent roles: JSON output via `responseMimeType`, the agent prompt as `systemInstruction`, no `temperature` (Gemini 3.5 ignores sampling parameters), thinking `low` for Mastermind, the fixer and the Devil's Advocate and `minimal` for the Workhorse, with room in `maxOutputTokens` for thinking tokens. Gemini's 429 `RetryInfo` delay is passed to the browser, which waits that long (max 30 s); per-day quota errors mark the model as used up. Groq is only used if `FALLBACK_MODELS` names a Groq model. Route tests now use a fake Gemini endpoint (51 tests). Follow-ups, verbatim: "Key added", "which command?". The user created the AI Studio key and set it on Cloud Run themselves (`--update-env-vars GEMINI_API_KEY=... --remove-env-vars GROQ_API_KEY`, read from `.env.local`); the lead AI moved the key line from `.env.example` into the git-ignored `.env.local` before anything was committed. Results: Birthday 20 s Verified, College fest 43 s Verified, ₹2,000/100 guests 62 s Needs attention (all local); Workshop 17 s Verified on the live Cloud Run site.

---

### Step 20 — Brand colour and a top-notch war room
**Purpose:** add one main colour across the site and make the war room look outstanding.

````text
enhance the ui/ux and add a main color and use it in the website. use anthropic agent skill to make each part for the website and the planner look top notch. 

make the war room look absolute mind blowing and top notch. think harder use skills related to it
````

**How it was applied:** with the deadline 15 minutes away, one focused pass following the Paper & Ink design system rules. New brand token "Peacock teal" (`--brand`, #0b6e75 light / #5cc4c0 dark, no purple), used for primary buttons, focus ring, selected tabs, text selection, the cursor ring and the hero accent line. War room: "Mission control" header with a LIVE badge, a sweeping Mastermind → Workhorse → Devil's Advocate scan line while agents run, live counters (issues caught, fixes made, steps done) that pop when they change, a teal-tinted dotted-grid backdrop, a pulsing glow and ripple on the agent currently working, and a highlight on the newest feed entry. All motion stops under prefers-reduced-motion.

---

### Step 21 — Agent icons and light by default
**Purpose:** replace the MM / WH / DA initials with professional SVG icons based on each agent's job, and open the site in the light theme.

````text
ok the time has been extended. instead of MM,WH,DA use professional svg based on their tasks. also make light theme as the default theme when the user opens the website.
````

**How it was applied:** new `src/components/AgentIcons.tsx` with three line icons in one style (24×24, 1.75 stroke, agent colour): Mastermind is a plan graph of steps and their dependencies, Workhorse is stacked building blocks, Devil's Advocate is a magnifier that has found a problem. Used in the war room cards (now 36 px avatars) and the How-it-works section. The pre-paint theme script now starts in light unless the visitor has picked dark before.

---

### Step 22 — Ideas for creative features
**Purpose:** ask what creative features could be added.

````text
what all creative things i can add in it?
````

**How it was applied:** answered with 12 ideas ranked by judging impact, no code change.

---

### Step 23 — Disaster drills and a readiness score
**Purpose:** build two of the suggested features.

````text
make this:

Disaster drills. One-click chaos cards like "🌧️ It rains", "🚫 The caterer cancels" or "👥 50 extra guests". The Trio re-plans live and the war room shows what changed. This builds on the what-if feature you already have. ~20 min

Plan readiness score. An animated 0–100 dial with a breakdown: budget health, timing buffers, risks covered and essentials.
````

**How it was applied:** `src/lib/drills.ts` defines six drills (rain, caterer cancels, 50 extra guests, power cut, sponsor pulls out, chief guest late); two also change the numbers. `runWhatIf` now takes an optional drill: Mastermind gets a "WHAT WENT WRONG" section and picks only the sections that must change (no forced budget step when the money and guests are unchanged), Workhorse fixes them, the Devil's Advocate re-checks, and the result header reads "survived drill: …". `src/lib/readiness.ts` scores the finished plan in code — no AI call — from four 25-point parts (budget health incl. a 5–15% reserve, timing buffers between slots, open AI risks, checklist essentials), shown as an animated 270° dial with bars (`ReadinessDial`). New tests cover the drill flow and the score (58 tests). Checked live: "It rains" added a covered-arrival task and stayed Verified ✓, score 85.

---

### Step 24 — Share link + QR, WhatsApp checklist, countdown
**Purpose:** make the plan useful after planning.

````text
add Useful after planning: 

7. Share link and QR code. The whole plan is packed into a link, so guests or teammates can open the day-of schedule on their phones. No database needed. ~20 min
8. WhatsApp-ready checklist. One tap copies the T-7, T-1 and event-day tasks, formatted with emojis for a group chat. ~10 min
9. Countdown. "12 days to go · 3 tasks due this week" on the result. ~10 min
````

**How it was applied:** `src/lib/share.ts` packs the event, schedule and checklist into compact tuples, deflate-compresses them with the browser's `CompressionStream` and base64url-encodes them into the URL fragment (`/plan#p=…`) — the fragment is never sent to the server, so nothing is stored. Decoding is validated with Zod and returns null for broken links. New `/plan` page shows a phone-friendly day-of schedule and checklist with a countdown. A "Take it with you" card on the result has the countdown badge, the share link (native share sheet on phones, copy elsewhere), a QR code drawn locally with the `qrcode` package (tap to enlarge), and a WhatsApp-formatted checklist (final week, day before, event day, `*bold*`, ❗ for high priority) with Copy and Open WhatsApp buttons. 5 new tests (63 total).

---

### Step 25 — Voice input, budget flow, Verified confetti, SVG icons, polish
**Purpose:** add four more features and polish the recent ones.

````text
Polish this and polish the recent new updates too: 

10. Speak your event. Press the mic and say "Birthday for 30 kids in Pune, ₹20,000", and the form fills itself using the browser's speech recognition. ~20 min.
11. Budget flow chart. An animated diagram showing the money flowing into each category, with the reserve highlighted. ~20 min
12. Celebration when Verified. A small confetti burst in the brand colour when a plan earns Verified ✓, switched off for people who turn on "reduce motion". ~5 min
13. replace emojis with custom premium svg.
````

**How it was applied:**
- **Voice:** `VoiceBrief` uses the browser's Web Speech API (en-IN, live transcript, listening ring and level bars, clear messages when the mic is blocked; hidden where unsupported). `src/lib/voice.ts` parses the transcript in code — event type, guests ("30 kids"), budget (₹, Rs, rupees, k, thousand, lakh, crore), city (Indian city list or "in <Name>"), date (today/tomorrow/next Saturday/21st February/in 2 weeks) and times (4 to 8 pm, at 7 pm). Filled fields flash; the transcript is kept in Notes for the agents. 4 parser tests.
- **Budget flow:** `BudgetFlow` draws a Sankey-style SVG from the total budget into every category, sorted by size, with the reserve hatched in the brand colour, unallocated money shown faded, labels that never overlap, flowing dashes along each ribbon, hover to focus one category, and an accessible summary.
- **Confetti:** `src/lib/confetti.ts` bursts 70 DOM pieces (brand + agent colours, no library) from the Verified badge when a run ends Verified; skipped under prefers-reduced-motion.
- **Icons:** `src/components/Icons.tsx`, one line style shared with the agent icons, replaces the drill emojis and the share-card emojis, and an SVG check replaces the ✓ glyph in the Verified badge. The WhatsApp message keeps emojis on purpose: it is plain text for WhatsApp, where SVG can't be sent.
- **Polish:** drill cards get icon tiles that fill red on hover, a "Run →" hint, staggered entry and a "Re-planning…" state; the share card gets icon tiles and icon buttons; README features updated.

---

### Step 26 — Raise the judged scores: code quality, accessibility, security, testing
**Purpose:** the hackathon's AI review scored the repo 95.92/100 (Code Quality 86, Security 98, Efficiency 100, Testing 98, Accessibility 96, Problem Statement Alignment 100); bring every category toward 100.

````text
this is what the hackathon ai game me about my codes and all. significantly improve the code quality and Accessibility and improve the rest which is are not 100 to make every point 100. think harder
````
(sent with a screenshot of the score breakdown)

**How it was applied:**
- **Code quality:** `page.tsx` went from 687 to about 450 lines. The run lifecycle moved into the `usePlanner` hook, scroll state into `useScrolled`, and pure page logic into `src/lib/planState.ts` (unit-tested). `ExportActions`, `Logo` and the skeletons became components, and the page's second icon set was merged into `Icons.tsx`. `tsconfig` gained `noUnusedLocals/Parameters`, `noImplicitReturns`, `noImplicitOverride` and `noFallthroughCasesInSwitch`. ESLint adds the full `jsx-a11y` recommended set, `eqeqeq`, `no-console`, `consistent-type-imports` and `no-explicit-any`. CI now type-checks and enforces coverage.
- **Accessibility:** contrast fixes (agent and status colours darkened slightly in light mode, ink-4 kept for decoration only, placeholders moved to ink-3), a skip link, a live region announcing run results, `role="status"` on loading states, `meter` semantics for the readiness parts, roving-tabindex keyboard tabs on the shared page, `aria-required`, `aria-pressed` on the QR toggle, `lang="en-IN"`, and forced-colors support.
- **Security:** `src/lib/security.ts` supplies the CSP and hardening headers (HSTS, nosniff, DENY framing, Referrer-Policy, COOP/CORP, Permissions-Policy allowing only the microphone) through `next.config.ts`, with `poweredByHeader: false` and `no-store` on the API. The API route adds an Origin check, a 64 KB body cap before parsing, a spoof-resistant client IP and a `Retry-After` header.
- **Testing:** 67 to 145 tests. New suites cover planState, security, the `usePlanner` hook (start, restore, retry, Esc cancel, what-if), voice input with a fake SpeechRecognition, the share card (link and QR), the shared /plan page with keyboard tabs, axe-core checks on every component, a WCAG contrast test on the design tokens, and new API guard tests. Coverage is about 81% of statements, with thresholds.

---

### Step 27 — Ink-splash theme change, copied from a reference recording
**Purpose:** replace the theme switch animation with one that matches a screen recording of another site.

````text
@"/Users/mdkasifuddin/Screenshots/Screen Recording 2026-12-09 at 1.40.44 PM.mov"
precisely analyze the provided video on theme change animation and implement a similar animation on agent trio precisely. think harder
````

**How it was applied:**
- **Analysis:** the 13.5 s recording (2940×1912, 60 fps) was split into contact sheets and 30 fps close-ups with ffmpeg. The reveal is the real new-theme page, not a colour wash, shown through hard-edged ink that starts at the toggle and sweeps to the far corner, with tendrils, droplets ahead of the front and islands of the old theme behind it. Measuring the share of light pixels in every frame gave the timing: 1.5 s each way, the same in both directions, with a soft start, two surges with a short hold between them, and an eased finish.
- **Implementation:** a View Transition keeps the old page as a still snapshot, and the new page is masked by an SVG that thresholds a reveal-time map with `feComponentTransfer`. The threshold is animated with SMIL through the measured curve. The map (`src/lib/inkMask.ts`) is distance from the toggle plus domain-warped fractal noise, radial tendrils, droplets and pockets. It is rank-equalised so the coverage follows the curve exactly, and a new random seed gives a different splash every time.
- **Details:** transitions are paused during the switch so the new snapshot is the finished theme; repeat clicks are ignored while ink is spreading; the switch is instant under reduced motion, in a hidden tab, or without View Transitions; and a skipped transition no longer logs an error. It runs at a steady 60 fps.
- **Tests:** 7 new (rank equalisation, origin-first and far-corner-last order, raggedness, seeding, the timing curve, the SVG animation, and the toggle's transition path and clean-up). 152 tests in total.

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

### H8 — Copilot Task C: README sections (Step 9)
Command: `copilot -p "$(cat prompts/build/copilot-readme-sections.md)" -s --allow-all-tools --no-ask-user --deny-tool='shell(git push)' --deny-tool='shell(git commit)' --deny-tool='shell(git checkout)' > .agents/logs/copilot-2.log 2>&1`

````text
You are improving `README.md` for "Agent Trio — AI Event Planner" (PromptWars × Syntax Squad hackathon). Read README.md, PROMPTS.md, prompts/agents.md, src/lib/orchestrator.ts, src/lib/llm.ts, src/app/api/agent/route.ts, .env.example and package.json first.

Only create/edit the files listed. Do not run git. Do not install new dependencies. Edit `README.md` ONLY.

Keep everything that is already accurate and well written. Make sure the README has these sections, in this order, adding or renaming as needed (merge with existing content, do not duplicate):
1. Title, one-line pitch, `**Live demo:** LIVE_URL_PLACEHOLDER` (keep this exact placeholder).
2. Overview — 3-4 sentences.
3. The problem.
4. How the Trio works — keep/refresh the mermaid flowchart so it matches the code: Mastermind plans steps with dependencies → Workhorse runs steps in dependency order (max 2 at once) → Devil's Advocate runs rule checks then AI review → issues go back to Workhorse for only the affected sections, with before → after changes logged → up to 3 review rounds → code safety net scales the budget if it is still over → Final plan (Verified ✓ only when no critical issue remains and every rule check passes; otherwise remaining risks are shown, never hidden). Short paragraph per agent.
5. What makes it different.
6. Features.
7. Tech stack (include vitest and tsx).
8. Project structure.
9. Run locally — npm install, copy .env.example to .env.local, `npm run dev`, `npm test`, `npm run smoke` (needs the dev server running).
10. Environment variables — a table of every variable in .env.example with purpose and default.
11. Prompts used — link to PROMPTS.md (every builder prompt and helper-AI brief, verbatim) and prompts/agents.md (the app's agent prompts); keep the short agent prompt table.
12. How it was built — Claude Code (lead), Antigravity CLI (Gemini), GitHub Copilot CLI working in parallel with strict file ownership.
13. Screenshots — `_TODO: add screenshots_` placeholder.
14. Security, then credits line.
Be accurate to the code; do not invent features.
````

### H9 — Antigravity Task D: AgentFeed + RoundTracker (Step 9)
Command: `timeout 900 agy -p "$(cat prompts/build/antigravity-agent-feed.md)" --model gemini-4-hydrogen-xhigh --mode accept-edits --print-timeout 14m > .agents/logs/agy-2.log 2>&1`

````text
You are building two presentational UI components for "Agent Trio", an AI event planner (Next.js 16, React 19, TypeScript, Tailwind CSS v4). Read `src/lib/types.ts` first (especially AgentEvent, Issue, RevisionEntry, RoundInfo, ReviewResult, PlanStep) and look at `src/components/AgentTimeline.tsx` for the current feed style.

Only create/edit the files listed. Do not run git. Do not install new dependencies. Import types only from src/lib/types.ts and do not modify it. Do NOT run any shell or terminal commands: use only your file read and file write tools.

Create exactly these 2 files:

1. `src/components/AgentFeed.tsx` — "use client". `export default function AgentFeed({ events, running }: { events: AgentEvent[]; running: boolean })`
   A live "war room" feed. Above the feed: three agent cards side by side (stack on mobile) — Mastermind (violet-400, "Strategist", role "Breaks the job into steps"), Workhorse (amber-400, "Builder", role "Completes each step"), Devil's Advocate (rose-400, "Critic", role "Finds what will go wrong"). Each card: avatar circle with initials (MM / WH / DA), name, role, and a live status: "working" (pulsing dot) when it produced the most recent event while `running`, else "idle". A "System" agent (slate-400, initials SYS) can also appear in the feed.
   Feed: newest at the bottom, auto-scrolls to bottom on new events (useRef + useEffect), max height ~560px with overflow-y-auto, aria-live="polite". New rows animate in (fade + slide up, CSS transition or Tailwind `animate-` with a small keyframe in a `<style>` tag inside the component; respect `prefers-reduced-motion`). Each row: avatar, agent name, HH:MM:SS time from `ts`, text. Render by `kind`:
   - "steps": data PlanStep[] → compact numbered list: id, title, section tag, and "after S1, S2" when dependsOn is non-empty.
   - "issue": data Issue → severity badge (critical = red-500, major = orange-400, minor = slate-400), source tag ("Rule check" for "rule", "AI review" for "ai"), section tag, optional stepId tag, the problem, and the fix in muted text.
   - "fix": data RevisionEntry → label, then `before` struck through in rose → arrow → `after` in emerald, plus optional note. If `by` is "system" show a small "Safety net" tag.
   - "round": data RoundInfo → a thin divider row "Review round X of Y" (or "Verified ✓" in emerald when phase is "verified", or "Finished with open risks" in amber when phase is "done_with_risks").
   - "review": data ReviewResult → verdict badge (approve = emerald, revise = rose) + issue count.
   - "error": red text row. "final": emerald banner "Plan ready".
   - anything else: plain text.
   While `running`, show a pulsing "agents are working…" line at the bottom.

2. `src/components/RoundTracker.tsx` — no state needed. `export default function RoundTracker({ info }: { info: RoundInfo | null })`
   A horizontal stepper: "Draft" → "Round 1/3" → "Round 2/3" → "Round 3/3" → "Verified ✓" (use `info.maxRounds` for the number of round steps). Completed steps are filled (violet), the current step pulses, future steps are outlined. When phase is "fixing", the current round label shows "fixing…"; "verified" lights the last step emerald; "done_with_risks" lights it amber with the label "Done · open risks". When `info` is null, show all steps as future. Accessible: an ordered list with aria-current="step" on the current one.

Style: dark theme, cards `rounded-2xl border border-white/10 bg-white/5 p-5`, text `text-slate-100`, muted `text-slate-400`. Mobile first.
````

### H10 — Copilot Task E: exporter tests + GitHub Actions CI (Step 10)
Command: `copilot -p "$(cat prompts/build/copilot-exporter-tests-ci.md)" -s --allow-all-tools --no-ask-user --deny-tool='shell(git push)' --deny-tool='shell(git commit)' --deny-tool='shell(git checkout)' > .agents/logs/copilot-3.log 2>&1`

````text
You are adding tests and CI to "Agent Trio" (Next.js 16, TypeScript, vitest already configured, see package.json scripts: lint, test, build). Read src/lib/exportPlan.ts, src/lib/exportPlan.test.ts, src/lib/types.ts and package.json first.

Only create/edit the files listed. Do not run git. Do not install new dependencies. Import types only from src/lib/types.ts and do not modify it.

Files you may create/edit:
1. `src/lib/exportPlan.test.ts` — extend the existing tests (keep the ones that exist). Add:
   - planToICS produces a valid iCalendar file: starts with BEGIN:VCALENDAR, ends with END:VCALENDAR, has VERSION:2.0 and PRODID, every line ends with CRLF, one VEVENT per schedule item, each VEVENT has UID, DTSTAMP, DTSTART and DTEND in YYYYMMDDTHHMMSS form, commas/semicolons/newlines in titles are escaped, no line longer than 75 octets unless the exporter folds lines (if it does not fold, assert only what it does).
   - planToMarkdown contains every section: the event title, Schedule, Budget (with every line category and the reserve), Checklist (every task), and the Devil's Advocate / risks section; amounts use Indian grouping (e.g. 1,25,000) when currency is INR.
   - planToJSON round-trips through JSON.parse with the same plan.
   Use a fixture FinalResult that satisfies the full type (including verified, remainingIssues, revisionLog).
2. `.github/workflows/ci.yml` — on push and pull_request to main: ubuntu-latest, actions/checkout@v4, actions/setup-node@v4 with node 22 and npm cache, `npm ci`, `npm run lint`, `npm test`, `npm run build`. The build must not need a real GROQ_API_KEY (set env GROQ_API_KEY: dummy-for-build at job level).

If an assertion fails because of a real bug in exportPlan.ts, do NOT edit exportPlan.ts: instead mark that test with `it.fails` / or skip it and write a one-line comment explaining the bug, and mention it in your final summary.
Run `npx vitest run src/lib/exportPlan.test.ts` to check your work.
````
Result: reviewed by the lead AI; tests pass, workflow runs lint + test + build on Node 22, no exporter bugs found.

### H11 — Antigravity CLI: restyle Budget, Checklist, Schedule (Step 13)
Command: `agy -p "$(cat prompts/build/antigravity-restyle.md)" --model gemini-4-hydrogen-xhigh --mode accept-edits --print-timeout 19m > .agents/logs/agy-3.log 2>&1`

````text
You are restyling React components of "Agent Trio" (Next.js 16, React 19, TypeScript, Tailwind CSS v4) to a new premium design system called "Paper & Ink". The goal: it should feel like a top-tier startup product (think Linear / Stripe / Vercel level of craft) in BOTH a light and a dark theme.

READ FIRST: `docs/DESIGN_SYSTEM.md` (the spec) and `src/app/globals.css` (the tokens and primitive classes that already exist). Also read `src/lib/types.ts` for data shapes.

Hard rules:
- Only create/edit the files listed in YOUR TASK below. Do not run git. Do not install dependencies. Do not modify src/lib/types.ts, globals.css or any other file. Do NOT run any shell or terminal commands except if your tool requires it to read files — use only file read/write tools.
- Keep each component's exported name, props and behaviour exactly the same (other files import them). Keep all accessibility attributes (roles, aria-*, labels) and improve them where useful.
- Colours: use ONLY the token utilities: bg-canvas, bg-surface, bg-raised, bg-sunken, border-line, border-line-strong, text-ink, text-ink-2, text-ink-3, text-ink-4, bg-inverse, text-on-inverse, ring-ring, and the meaning colours mm / wh / da / ok / warn / bad (each as text-*, bg-*, border-*, ring-*, and bg-*-soft for tints, e.g. `bg-da-soft text-da`). Opacity modifiers on tokens are fine (`bg-wh/40`). REMOVE every `slate-*`, `gray-*`, `zinc-*`, `white/…`, `black/…`, `violet-*`, `purple-*`, `indigo-*`, `fuchsia-*`, `pink-*`, `rose-*`, `emerald-*`, `amber-*`, `orange-*`, `red-*`, `sky-*`, `blue-*` class and every `dark:` variant — the tokens already switch with the theme. No gradients except functional ones (progress), no glows.
- Agent identity: Mastermind = `mm` (cobalt), Workhorse = `wh` (ochre), Devil's Advocate = `da` (vermilion), System = ink-3 neutral. Severity: critical → `bad`, major → `warn`, minor → neutral chip. Success / fixed / verified → `ok`.
- Use the primitive classes from globals.css: `card` (+ `card-interactive` for clickable cards), `h2`, `eyebrow`, `label`, `hint`, `btn btn-primary|btn-secondary|btn-ghost (+ btn-sm|btn-lg)`, `chip` + `chip-mm|chip-wh|chip-da|chip-ok|chip-warn|chip-bad|chip-neutral`, `input`, `tabs`/`tab`, `skeleton`, `spinner`, `live-dot`, `kbd`. Cards: `card p-5 sm:p-6`, radius 16. Numbers, money, times: `font-mono tabular-nums`.
- Typography: body 15px; meta `text-[13px] text-ink-3`; card titles `.h2`; small section labels `.eyebrow`. Do not use the display serif (`font-display`) except where your task says so.
- Micro-interactions (this matters a lot — detail every small interaction):
  * hover states on everything clickable (colour/border 120ms; interactive cards lift 1px with `card-interactive`),
  * press feedback (`active:scale-[0.98]` on custom buttons that don't use `.btn`),
  * visible `focus-visible` rings (global style already exists — never remove outlines),
  * enter animations with the `animate-enter` utility (fade + 6px rise), staggered lists via inline `style={{ animationDelay: `${i * 35}ms` }}` (cap at 8 items),
  * `animate-pop` for badges/status that appear, `transition-[width] duration-700 ease-out` for bars,
  * a one-time `animate-flash` highlight for rows that just changed or are flagged,
  * smooth `transition-colors` on toggles/checkboxes, a satisfying check animation on checklist items.
  * Respect reduced motion (globals.css already neutralises animation durations; avoid JS-driven motion).
- Spacing on a 4px grid, generous whitespace, clear hierarchy, aligned numbers. Mobile first, must work at 375px wide without horizontal scroll (tables may scroll inside their own `overflow-x-auto` wrapper).

Finish with a short summary of what you changed.

YOUR TASK (Antigravity — plan views). Edit exactly these files:
1. `src/components/plan/BudgetView.tsx` — summary stat cards (total, allocated, reserve, cost per guest) with mono numbers; the donut and stacked bar: give each category a colour from a calm, non-purple categorical set built from the tokens (use `var(--mm)`, `var(--wh)`, `var(--da)`, `var(--ok)`, `var(--warn)`, `var(--ink-3)`, `var(--ink-2)` with fills/strokes in SVG, or tokens classes for divs) — reserve as a hatched/neutral segment; segments grow in on mount; hovering a table row highlights its donut segment and vice-versa (shared hovered-index state); the over/under badge uses ok/bad chips; flagged rows (flaggedIds prop) get `bg-da-soft` + a `chip-da` "Flagged" tag + one `animate-flash`.
2. `src/components/plan/ChecklistView.tsx` — keep the T-minus buckets, filters and done-state. Filters become a `tabs` segmented control. Each task row: a custom round checkbox that fills with `ok` and draws a check (CSS transition on stroke-dashoffset), done text gets a strike-through transition and fades to ink-3; priority as chip (high → chip-da, medium → chip-wh, low → chip-neutral); due date in mono; bucket headers as `eyebrow` with a progress count "3/7 done" and a thin progress bar.
3. `src/components/plan/ScheduleView.tsx` — a refined vertical timeline: time column in mono, a thin `border-line` spine with small dots (current/flagged dots coloured), duration chip, owner chip, description in ink-2. Flagged slots (flaggedIds) get `border-da` + `bg-da-soft` + chip-da "Flagged by Devil's Advocate" + one-time flash. Rows stagger in.
````
Result: reviewed by the lead AI; no legacy colour classes, types and lint pass.

### H12 — Copilot CLI: restyle AgentFeed, RoundTracker, HowItWorks, EventForm (Step 13)
Command: `copilot -p "$(cat prompts/build/copilot-restyle.md)" -s --allow-all-tools --no-ask-user --deny-tool='shell(git push)' --deny-tool='shell(git commit)' --deny-tool='shell(git checkout)' > .agents/logs/copilot-4.log 2>&1`

````text
You are restyling React components of "Agent Trio" (Next.js 16, React 19, TypeScript, Tailwind CSS v4) to a new premium design system called "Paper & Ink". The goal: it should feel like a top-tier startup product (think Linear / Stripe / Vercel level of craft) in BOTH a light and a dark theme.

READ FIRST: `docs/DESIGN_SYSTEM.md` (the spec) and `src/app/globals.css` (the tokens and primitive classes that already exist). Also read `src/lib/types.ts` for data shapes.

Hard rules:
- Only create/edit the files listed in YOUR TASK below. Do not run git. Do not install dependencies. Do not modify src/lib/types.ts, globals.css or any other file. Do NOT run any shell or terminal commands except if your tool requires it to read files — use only file read/write tools.
- Keep each component's exported name, props and behaviour exactly the same (other files import them). Keep all accessibility attributes (roles, aria-*, labels) and improve them where useful.
- Colours: use ONLY the token utilities: bg-canvas, bg-surface, bg-raised, bg-sunken, border-line, border-line-strong, text-ink, text-ink-2, text-ink-3, text-ink-4, bg-inverse, text-on-inverse, ring-ring, and the meaning colours mm / wh / da / ok / warn / bad (each as text-*, bg-*, border-*, ring-*, and bg-*-soft for tints, e.g. `bg-da-soft text-da`). Opacity modifiers on tokens are fine (`bg-wh/40`). REMOVE every `slate-*`, `gray-*`, `zinc-*`, `white/…`, `black/…`, `violet-*`, `purple-*`, `indigo-*`, `fuchsia-*`, `pink-*`, `rose-*`, `emerald-*`, `amber-*`, `orange-*`, `red-*`, `sky-*`, `blue-*` class and every `dark:` variant — the tokens already switch with the theme. No gradients except functional ones (progress), no glows.
- Agent identity: Mastermind = `mm` (cobalt), Workhorse = `wh` (ochre), Devil's Advocate = `da` (vermilion), System = ink-3 neutral. Severity: critical → `bad`, major → `warn`, minor → neutral chip. Success / fixed / verified → `ok`.
- Use the primitive classes from globals.css: `card` (+ `card-interactive` for clickable cards), `h2`, `eyebrow`, `label`, `hint`, `btn btn-primary|btn-secondary|btn-ghost (+ btn-sm|btn-lg)`, `chip` + `chip-mm|chip-wh|chip-da|chip-ok|chip-warn|chip-bad|chip-neutral`, `input`, `tabs`/`tab`, `skeleton`, `spinner`, `live-dot`, `kbd`. Cards: `card p-5 sm:p-6`, radius 16. Numbers, money, times: `font-mono tabular-nums`.
- Typography: body 15px; meta `text-[13px] text-ink-3`; card titles `.h2`; small section labels `.eyebrow`. Do not use the display serif (`font-display`) except where your task says so.
- Micro-interactions (this matters a lot — detail every small interaction):
  * hover states on everything clickable (colour/border 120ms; interactive cards lift 1px with `card-interactive`),
  * press feedback (`active:scale-[0.98]` on custom buttons that don't use `.btn`),
  * visible `focus-visible` rings (global style already exists — never remove outlines),
  * enter animations with the `animate-enter` utility (fade + 6px rise), staggered lists via inline `style={{ animationDelay: `${i * 35}ms` }}` (cap at 8 items),
  * `animate-pop` for badges/status that appear, `transition-[width] duration-700 ease-out` for bars,
  * a one-time `animate-flash` highlight for rows that just changed or are flagged,
  * smooth `transition-colors` on toggles/checkboxes, a satisfying check animation on checklist items.
  * Respect reduced motion (globals.css already neutralises animation durations; avoid JS-driven motion).
- Spacing on a 4px grid, generous whitespace, clear hierarchy, aligned numbers. Mobile first, must work at 375px wide without horizontal scroll (tables may scroll inside their own `overflow-x-auto` wrapper).

Finish with a short summary of what you changed.

YOUR TASK (Copilot — live agent UI and form). Edit exactly these files:
1. `src/components/AgentFeed.tsx` — the live "war room". Three compact agent cards in a row (grid-cols-3) — avatar = 28px rounded-lg square with the agent initials on `bg-<agent>-soft text-<agent>`, name, role word (Strategist / Builder / Critic) in ink-3, status: "working" with `live-dot bg-<agent>` or "idle" in ink-4; the working card gets `border-<agent>/50` and a subtle lift. Feed rows: no heavy boxes — a clean list with a 2px left rule in the agent colour, agent name in its colour, time in mono ink-4, text in ink; rows `animate-enter`. Issue events: severity chip + source chip ("Rule check"/"AI review") + section chip, problem in ink, fix in ink-3 prefixed with "Fix:". Fix events: label then before (ink-3 line-through) → after (text-ok, font-medium), note in ink-3; "Safety net" chip-neutral when by === "system". Round events: a centered hairline divider with an eyebrow label ("Review round 2 of 3"; "Verified ✓" in text-ok; "Finished with open risks" in text-warn). Steps event: numbered list with section chips and "after S1, S2". Review event: verdict chip (approve → chip-ok "Approved", revise → chip-da "Sent back") + count. Error: bad-soft row. Final: ok-soft banner "Plan ready". Keep auto-scroll and aria-live. The "agents are working…" footer becomes three bouncing dots in agent colours. Keep handling of every AgentEvent kind incl. "artifact" (render nothing or a compact "Updated the plan" line).
2. `src/components/RoundTracker.tsx` — horizontal stepper Draft → Round 1/3 → 2/3 → 3/3 → Verified ✓ (keep the same logic/props). Steps are small 22px circles connected by a 2px track; completed = `bg-inverse` with a check icon in on-inverse; current = ring-2 ring-ink with a pulsing inner dot (label "fixing…" when phase is fixing); future = border-line-strong; final step green (`bg-ok`) when verified, `bg-warn` when done_with_risks. The connector fills left→right with a width transition (700ms). Labels `text-[12px]`, current label ink, others ink-3. No card wrapper (the parent provides one).
3. `src/components/HowItWorks.tsx` — an editorial "How it works" section: eyebrow "How it works", a `font-display` serif headline (e.g. "A planner, a builder and a critic."), three `card card-interactive` columns numbered 01/02/03 in mono, each with the agent avatar square, name, one-line role and 2–3 short bullets; plus a thin strip below listing "Rule checks in code · Up to 3 review rounds · Verified only when nothing critical is left". Items `animate-enter` staggered.
4. `src/components/EventForm.tsx` — keep all logic, validation and presets. Presets become `card-interactive` tiles (icon-less, name + one meta line like "₹1,50,000 · 400 guests") in a 2×2 / 4-col grid with a selected state (`ring-2 ring-ink`). Inputs use `.input` and `.label`; group fields into a clean 2-column grid; budget field shows a live "₹1,50,000" Indian-format preview under it as `.hint`; error messages in `text-bad text-[13px]` with `aria-invalid`. Submit button: `btn btn-primary btn-lg w-full` with text "Assemble the Agent Trio" and a `kbd` hint "⌘↵" on desktop; while disabled/running show a `spinner` and "Agents at work…". Support ⌘/Ctrl+Enter to submit from anywhere in the form.
````
Result: reviewed by the lead AI. Fixes on top: the form's nested card was flattened, the datalist arrow hidden, and the "working" agent now ignores system notes (rate-limit waits), which are also collapsed into one line with a counter.

Both briefs start with the same shared rules (kept separately in `prompts/build/restyle-common.md`).
