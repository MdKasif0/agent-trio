<div align="center">

<img src="public/logo.png" alt="Agent Trio logo" width="72" />

# Agent Trio — AI Event Planner

**Three AI agents plan your event — and argue until it's right.**

[![Live on Cloud Run](https://img.shields.io/badge/Live_Demo-Google_Cloud_Run-2450B8?style=flat-square&logo=googlecloud&logoColor=white)](https://agent-trio-42869542682.asia-south1.run.app)
[![Mirror on Netlify](https://img.shields.io/badge/Mirror-Netlify-2D7A4E?style=flat-square&logo=netlify&logoColor=white)](https://agent-trio-planner.netlify.app)
[![Model](https://img.shields.io/badge/Gemini-3.5_Flash--Lite-9A600C?style=flat-square&logo=googlegemini&logoColor=white)](https://aistudio.google.com/)
[![Unit Tests](https://img.shields.io/badge/Tests-152_Passing-2D7A4E?style=flat-square)](src/lib/validators.test.ts)
[![Lint](https://img.shields.io/badge/ESLint-0_Warnings-2D7A4E?style=flat-square)](.github/workflows/ci.yml)
[![Auto Deploy](https://img.shields.io/badge/CI%2FCD-Cloud_Run_Auto--Deploy-16140F?style=flat-square&logo=githubactions&logoColor=white)](.github/workflows/ci.yml)

[Try Live Demo](https://agent-trio-42869542682.asia-south1.run.app) · [How It Works](#how-the-trio-works) · [Debate Trace](#live-debate-trace-and-state-machine) · [Why 3 Agents Beat 1](#why-three-agents-beat-one) · [Prompts Used to Build](#the-following-prompts-used-to-build-agent-trio) · [Agent Prompts](#in-app-agent-system-prompts) · [Run Locally](#run-locally)

<br />

![Agent Trio social preview](src/app/opengraph-image.jpg)

</div>

---

> **Mastermind** breaks your event brief into dependent steps, **Workhorse** builds the schedule, budget and checklist, and **Devil's Advocate** hunts for math errors and real-world risks — sending broken work back for up to 3 rounds until nothing critical remains.
>
> **Code checks the arithmetic; AI checks the common sense; you watch every catch and every `before → after` fix live in the war room.**

---

## Single AI Chat vs. Agent Trio

| What usually goes wrong with one AI | How **Agent Trio** prevents it |
|---|---|
| Confidently outputs ₹15,000 of items for a ₹10,500 budget | **Deterministic code rules** ([`validators.ts`](src/lib/validators.ts)) check sums, overlaps, lead times & food shares before AI review |
| Forgets rain backup, first aid, permits, or dietary needs | **Devil's Advocate** audits practical risks without repeating code findings and returns concrete fixes |
| Hides revisions behind one generic regeneration | **Live War Room & Risks Tab** stream every issue, severity, and `before → after` fix across up to 3 rounds |
| Fakes an answer for impossible briefs (e.g., ₹2,000 / 100 guests) | **Upfront Feasibility Gate** marks impossible per-guest budgets *Needs attention* with honest alternatives |
| Re-generates from scratch when budget or guest count changes | **What-If Sliders** (`-30%..+30%` budget, `-30%..+50%` guests) patch the *current* plan and re-audit |

---

## How the Trio works

```mermaid
flowchart TD
    A["Event Brief or Indian Preset"] --> B["Mastermind<br/>5-8 steps + dependsOn + assumptions"]
    B --> C["Workhorse<br/>Draft sections in dependency waves (max 2 parallel)"]
    C --> R["Code Rule Checks (validators.ts)<br/>Budget sums, overlaps, deadlines, essentials"]
    R --> E["Devil's Advocate<br/>Practical AI audit targeted at stepId (max 6 issues)"]
    E -->|"Critical or major issues<br/>(only affected sections)"| F["Workhorse Fix Mode<br/>Answer every issue id & log before → after"]
    F --> R
    E -->|"Approved, or Round 3 of 3 complete"| S["Code Safety Net (enforceBudget)<br/>Scale lines proportionally if still over"]
    S --> G{"Zero critical issues &<br/>all rule checks pass?"}
    G -->|Yes| V["Verified ✓"]
    G -->|No| W["Needs Attention<br/>(remaining risks shown openly)"]
    V -.->|"What-If sliders"| B
    W -.->|"What-If sliders"| B

    classDef mm fill:#1d2b45,stroke:#86a7f2,color:#eeece6
    classDef wh fill:#3b2d14,stroke:#e3aa52,color:#eeece6
    classDef da fill:#3b1a16,stroke:#f2806a,color:#eeece6
    classDef code fill:#1b1b18,stroke:#bdb9af,color:#eeece6
    classDef ok fill:#173023,stroke:#68c48f,color:#eeece6
    classDef warn fill:#362511,stroke:#f2a94e,color:#eeece6

    class B mm
    class C,F wh
    class E da
    class A,R,S,G code
    class V ok
    class W warn
```

### Meet the agents

| Agent | Colour | Model & Thinking | Responsibility |
|---|---|---|---|
| **Mastermind** | Cobalt (`mm`) | `gemini-3.5-flash-lite` · `low` | Project lead. Reads the brief, states assumptions, and assigns 5–8 steps with `dependsOn` ordering (budget before vendor tasks, schedule before day-of tasks). |
| **Workhorse** | Ochre (`wh`) | `gemini-3.5-flash-lite` · `minimal` (`low` in fix mode) | Builder. Drafts schedule, budget, and checklist in dependency waves (max 2 concurrent). In fix mode, answers every issue id in `fixNotes` and returns the full revised section. |
| **Devil's Advocate** | Vermilion (`da`) | `gemini-3.5-flash-lite` · `low` | Skeptical auditor. Runs deterministic code rules first, then checks weather backups, lead times, buffers, crowd queues, 5–10% contingency, accessibility, and dietary options. |

Up to **3 review rounds**. Only affected sections return to Workhorse. A plan earns **Verified ✓** only when zero critical issues remain *and* all code rule checks pass; otherwise remaining risks stay visible under **Risks & Fixes**.

---

## Live debate trace and state machine

<details open>
<summary><strong>Sequence Diagram — How the Trio argues and fixes across rounds</strong></summary>

```mermaid
sequenceDiagram
    autonumber
    actor U as Organiser
    participant MM as Mastermind
    participant WH as Workhorse
    participant RC as Code Rules
    participant DA as Devil's Advocate

    U->>MM: Event brief (type, date, budget, guests, city)
    MM-->>WH: 5-8 ordered steps + assumptions + dependsOn
    par Dependency Wave (max 2 parallel)
        WH-->>U: Stream Budget & Schedule artifacts
    end
    WH-->>U: Stream Checklist artifact

    loop Up to 3 Review Rounds
        RC->>RC: Check sums, overlaps, deadlines & essentials
        RC->>DA: Forward full draft + rule findings (do not repeat)
        DA-->>U: Stream Verdict + Issues (critical / major / minor)
        alt Critical or major issues remain
            Note over WH: Plain overspend fixed in code;<br/>other sections revised by Workhorse
            WH-->>U: Stream before → after RevisionEntry diffs
        else Approved
            Note over U,DA: Verified ✓ — zero criticals & all rules pass
        end
    end
```

</details>

<details>
<summary><strong>State Machine — Verification & What-If lifecycle</strong></summary>

```mermaid
stateDiagram-v2
    [*] --> Planning: Submit Event Brief
    Planning --> WaveExecution: Mastermind returns steps
    WaveExecution --> RuleChecks: Budget / Schedule / Checklist drafted
    RuleChecks --> AIReview: Deterministic checks logged
    AIReview --> TargetedFix: Blocking issues found (Round < 3)
    TargetedFix --> RuleChecks: Full revised section applied
    AIReview --> SafetyNet: Approved or Round 3 reached
    SafetyNet --> Verified: Zero criticals & all rules pass
    SafetyNet --> NeedsAttention: Remaining risks kept visible
    Verified --> WhatIfReplan: Adjust Budget / Guests sliders
    NeedsAttention --> WhatIfReplan: Adjust Budget / Guests sliders
    WhatIfReplan --> TargetedFix: Mastermind patches affected sections
```

</details>

---

## Why three agents beat one

Real run from our tests — **10th Birthday Party in Mumbai**, adjusted via **What-If** from `₹15,000 / 30 guests` to **`₹10,500 / 36 guests`**:

![What-If Audit Before vs After Chart](docs/charts/what-if-audit.svg)

| Round | What Devil's Advocate caught | How Workhorse fixed it |
|---|---|---|
| **Round 1** | **Critical (rule):** Categories ₹13,000 + reserve ₹2,000 = ₹15,000, over the ₹10,500 limit | Catering `₹5,400 → ₹4,000`, décor `₹2,600 → ₹2,000`, games `₹2,000 → ₹1,500`, reserve `₹2,000 → ₹1,000` — *within budget* |
| **Round 1** | **Major (rule):** Food takes 51% of the budget (above the 40% cap) | Catering brought down to **38%** of total budget |
| **Round 1** | **Major (AI):** No bad-weather plan for an outdoor party | Added task: *"Secure an indoor backup venue or tent"*, due **T-4** |
| **Round 1** | **Minor (AI):** 5-minute transition buffers too short for 36 guests | Arrival, games, and cake-cutting slots shifted to add buffer |
| **Round 2** | **Approved** — zero critical issues, every rule check passes | **Verified ✓** in 2 rounds: **6 issues caught, 6 fixed** |

### Built-in Indian presets vs. feasibility floor

![Built-In Indian Presets Per-Guest Spend vs 150 Floor](docs/charts/presets-scale.svg)

```mermaid
xychart-beta
    title "Preset Scale — Per-Guest Spend (INR) vs. Guest Count"
    x-axis ["College Fest (400)", "Workshop (60)", "Birthday (30)", "Wedding (250)"]
    y-axis "Per-Guest Budget (INR)" 0 --> 3500
    bar [375, 417, 500, 3200]
    line [150, 150, 150, 150]
```

And for truly impossible briefs (**₹2,000 for 100 guests = ₹20/guest**), Agent Trio refuses to hallucinate: it flags *"only ₹20 per guest… raise the budget to ₹15,000, cut the guest list to ~13, or make it a potluck"* and marks the plan **Needs attention**.

---

## Hybrid verification & automated test suite

![Two-Layer Verification Wall and 55 Vitest Tests](docs/charts/hybrid-checks.svg)

```mermaid
pie showData
    title "152 Passing Tests by Area (Vitest)"
    "Rule checks (validators)" : 30
    "Trio loop, drills, readiness (orchestrator)" : 14
    "Accessibility: components + axe" : 24
    "Accessibility: colour contrast (WCAG AA)" : 24
    "Page state, hook, voice, share, ink mask" : 37
    "API route + security headers" : 15
    "Exporters & formatting" : 8
```

**Coverage:** about 84% of statements, enforced in CI (`npm run test:coverage` fails below the threshold). Component tests render in jsdom and run **axe-core** (WCAG 2.2 A/AA rules) on every view, and a token test proves every text colour reaches **4.5:1** contrast on every surface in both themes.

---

## Features

- **Live War Room** — Agent status cards, animated event stream with severity chips and `before → after` diffs, and a step tracker (`Draft → Round 1/3 → 2/3 → Verified ✓`).
- **Live-Filling Plan Views** — Schedule timeline (with flagged slot highlights), interactive SVG Budget donut + table, and T-minus Checklist buckets (`T-30+`, `T-7`, `T-1`, `Event day`).
- **Risks & Fixes Audit Report** — Every finding grouped by round, labeled by source (`Rule check` vs `AI review`), with resolution status and exact revision diffs.
- **What-If Re-Planner** — Interactive sliders (`-30%..+30%` budget, `-30%..+50%` guests) patch the existing plan instead of discarding work.
- **Speak Your Event** — Tap the mic and say *"Birthday for 30 kids in Pune, ₹20,000, next Saturday from 4 to 8 pm"*: the browser's speech recognition hears it and a parser in code (no AI call) fills the type, guests, city, budget (₹, k, lakh), date and times.
- **Disaster Drills** — One-click problems (rain, caterer cancels, +50 guests, power cut, sponsor pulls out, chief guest late): the Trio re-plans the *current* plan live and the result reads "survived drill".
- **Readiness Score** — An animated 0–100 dial computed in code from the finished plan: budget health, timing buffers, risks covered and essentials (25 points each).
- **Where the Money Goes** — An animated flow chart from the total budget into every category, with the contingency reserve highlighted.
- **Take It With You** — A countdown ("12 days to go · 3 tasks due this week"), a share link + QR code that opens a phone-friendly day-of page (the plan lives inside the link, nothing is stored), and a WhatsApp-ready checklist.
- **Ink-Splash Theme Switch** — Switching light/dark bleeds the new theme out of the toggle as hard-edged ink, with tendrils, flying droplets and islands of the old theme, in 1.5 s. It uses the View Transitions API and a reveal-time map built from fractal noise, rank-equalised and thresholded by an animated SVG filter along a coverage curve measured from a reference recording ([`src/lib/inkMask.ts`](src/lib/inkMask.ts)). Instant under reduced motion.
- **Celebrates Verified** — A small confetti burst in the brand colours when a plan earns Verified (off under reduced motion).
- **One-Click Exports** — Copy Markdown, download calendar `.ics` (`VEVENT` per schedule slot), download JSON, or Print / Save as a clean A4 one-page PDF.
- **Indian Context by Default** — Indian Rupee formatting (`₹1,25,000`), four presets (*College fest*, *Workshop*, *Birthday party*, *Wedding reception*), zero invented vendor names or phone numbers.
- **Paper & Ink Design System** — Warm editorial light & dark themes (no flash on load, reduced-motion aware), documented in [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md).
- **API-Efficient & Resilient** — Server-side request cache, `429 RetryInfo` back-off, optional multi-provider `FALLBACK_MODELS`, code-level overspend safety net, cancellation (`Esc`), and `localStorage` restore.

---

## Screenshots

| Landing (Dark) | Live War Room (Light) | Risks & Fixes (Light) | Budget Donut (Dark) |
|---|---|---|---|
| ![Landing](docs/screenshots/hero.jpg) | ![War room](docs/screenshots/war-room.jpg) | ![Risks and fixes](docs/screenshots/risks-fixes.jpg) | ![Budget](docs/screenshots/budget.jpg) |

---

## The following prompts used to build Agent Trio

Agent Trio was engineered inside a 4-hour hackathon sprint using a **multi-agent coding workflow**: one human builder directing a lead AI (**Claude Code**) that orchestrated two helper CLIs (**Antigravity CLI** and **GitHub Copilot CLI**) **in parallel** with strict non-overlapping file ownership, followed by **Antigravity IDE** for brand assets, code quality refactoring, and automated Google Cloud Run CI/CD.

![Multi-Agent Build Topology and Repository Metrics](docs/charts/build-velocity.svg)

```mermaid
flowchart LR
    U["Human Builder<br/>19+ Milestone Prompts"] --> CC["Claude Code · Claude Opus<br/>Lead Architect, Loop, API, Reviews"]
    CC -->|"Parallel Briefs<br/>Non-overlapping files"| AGY["Antigravity CLI · Gemini 4 Hydrogen XHigh<br/>Plan Views, Donut, War Room, Restyle"]
    CC -->|"Parallel Briefs<br/>Non-overlapping files"| COP["GitHub Copilot CLI · Copilot Fusion<br/>Form, Validators, Tests, Exporters, CI"]
    U --> AGY_IDE["Antigravity IDE · Gemini 4 Hydrogen XHigh<br/>Logo, OG Image, WIF Auto-Deploy, Quality, README"]

    classDef user fill:#1b1b18,stroke:#bdb9af,color:#eeece6
    classDef cc fill:#1d2b45,stroke:#86a7f2,color:#eeece6
    classDef agy fill:#3b2d14,stroke:#e3aa52,color:#eeece6
    classDef cop fill:#173023,stroke:#68c48f,color:#eeece6

    class U user
    class CC cc
    class AGY,AGY_IDE agy
    class COP cop
```

```mermaid
pie showData
    title "Hackathon Judging Rubric Targeted by the Prompts (100 pts)"
    "Creativity" : 20
    "Problem Solving" : 20
    "Output Quality" : 20
    "Prompt Clarity" : 15
    "Accuracy" : 15
    "Presentation (README)" : 10
```

> **Full verbatim archive:** Every single prompt and helper brief is preserved word-for-word in **[`PROMPTS.md`](PROMPTS.md)** (639 lines) and [`prompts/build/`](prompts/build/).

### Prompt engineering playbook used during the build

1. **Contract-first prompting** — Locked [`src/lib/types.ts`](src/lib/types.ts) with Zod schemas first, then forbade every parallel helper agent from modifying it (`Import types only from src/lib/types.ts and do not modify it`).
2. **Strict file-ownership sandboxes** — Each background CLI brief named the exact files that agent could touch (`no git`, `no new dependencies`), eliminating merge conflicts while 3 agents coded simultaneously.
3. **Hybrid verification rules** — Instead of trusting LLMs with arithmetic, prompts separated deterministic rules (`validators.ts`) from judgment calls (`Devil's Advocate`) and forbade the AI reviewer from repeating rule findings.
4. **Design-token guardrail prompts** — When restyling ([`H11`](prompts/build/antigravity-restyle.md), [`H12`](prompts/build/copilot-restyle.md)), prompts banned generic `"AI"` purple/neon gradients and hard-coded Tailwind colors, forcing every agent onto shared CSS variables in [`globals.css`](src/app/globals.css).

### Chronological build prompt log (highlights)

| Phase | Milestone | Prompt given (verbatim excerpt) | What it shipped |
|---|---|---|---|
| **1. Setup & Strategy** | Steps 1–4 | *"i will be using claude code and antigravity cli to vibe code a project for a hackathon… you will be using antigravity cli and copilot cli to make the app in parallel and in the fatest way possible"* | Installed/verified `agy` and `copilot` CLIs, established parallel worker roles and single-branch repo rules. |
| **2. Core Contract** | Step 7 | *"We are building 'The Agent Trio — AI Event Planner'… Create `src/lib/types.ts`: the SINGLE shared contract… THEN START THE HELPERS IN PARALLEL"* | Zod schemas (`EventInput`, `PlanStep`, `Issue`, `FinalResult`), 4 Indian presets, parallel UI + validator/test briefs. |
| **3. Agent Layer** | Step 8 | *"build the agent layer… well-structured system prompts (these are judged)… Role/Input/Rules/Output… validate with zod, retry once with error, per-IP rate limit, `scripts/smoke.ts`"* | [`src/lib/prompts.ts`](src/lib/prompts.ts), schema retry loop in [`agentClient.ts`](src/lib/agentClient.ts), `30 req/min` validated `/api/agent` route, live smoke script. |
| **4. Orchestration Loop** | Step 9 | *"the orchestration loop — the heart of the judging criteria… dependency order (max 2 at a time)… group issues by targetStepId… before → after… up to 3 rounds… final safety net in code"* | Dependency waves, `runTrio` loop, `enforceBudget` safety net, `AbortSignal`, mocked loop tests, [`AgentFeed.tsx`](src/components/AgentFeed.tsx) & [`RoundTracker.tsx`](src/components/RoundTracker.tsx). |
| **5. Product Experience** | Step 10 | *"Hero → EventForm → split layout… 'Risks & Fixes' tab is our differentiator… Copy Markdown, .ics, JSON, Print PDF… What-if sliders… responsive down to 375px"* | Live split war-room workspace, [`RisksFixesView.tsx`](src/components/plan/RisksFixesView.tsx), [`WhatIfPanel.tsx`](src/components/WhatIfPanel.tsx), [`PrintPlan.tsx`](src/components/PrintPlan.tsx), `.ics`/JSON exporters. |
| **6. Hardening & Audit** | Step 11 | *"run lint, typecheck, tests and the build… run each preset 2 times and an edge case (tiny budget ₹2,000 with 100 guests)… grep repo & git history for secrets"* | Feasibility check (`< ₹150/guest`), `scripts/e2e.ts`, secret scan across git history, Netlify mirror deploy, `LINKEDIN_POST.md`. |
| **7. Paper & Ink UI** | Step 13 | *"use anthropic design skill to make the app ui/ux like a million dollar startup website. do not use purple or any ai slop colours. add light theme too. keep detailing for every small interactions"* | Authored [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) + token system in [`globals.css`](src/app/globals.css); ran `H11` (Antigravity) & `H12` (Copilot) restyles in parallel. |
| **8. Scale & Cloud** | Steps 14–19 | *"its using a lot of api request. optimise it"* → *"host it on google cloud"* → *"instead of using groq api use google ai studio api. use this model in that: Gemini 3.5 Flash Lite"* | Request cache, model fallback chain, multi-stage [`Dockerfile`](Dockerfile), Cloud Run deploy (`asia-south1`), Gemini 3.5 Flash-Lite migration. |
| **9. Brand, CI/CD & Polish** | Post-Step 19 | *"add this images as the logo and opengraph image for agent trio"* → *"set up automatic deployment on push"* → *"increase the quality of my code"* | Extracted transparent squircle logo/icons, added OG/Twitter social metadata, configured keyless WIF GitHub Actions → Cloud Run auto-deploy, centralized [`format.ts`](src/lib/format.ts) & cleared all ESLint warnings, added visual charts to `README.md`. |

### Expandable full prompts (click to inspect)

<details>
<summary><strong>Step 7 — Full Build Specification & Parallel Helper Architecture</strong> (Builder → Claude Code)</summary>

```text
We are building "The Agent Trio — AI Event Planner" for a 4-hour hackathon (PromptWars x Syntax Squad).
The user enters event type, date, budget and number of guests; three AI agents (Mastermind, Workhorse,
Devil's Advocate) collaborate to produce a schedule, a budget split and a checklist.

HARD RULES (repo is judged):
- Single git branch (main) only. Repo must stay < 10 MB.
- Never commit secrets. Keep a PROMPTS.md file logging every prompt verbatim.
- Create src/lib/types.ts: the SINGLE shared contract with zod schemas + inferred TS types.
- Start Antigravity CLI (UI components) and Copilot CLI (validators, vitest tests, exporters) in parallel,
  each restricted strictly to non-overlapping files.
```

Full verbatim spec + `H1`–`H12` helper prompts: [`PROMPTS.md`](PROMPTS.md#L59-L110)

</details>

<details>
<summary><strong>Steps 8 & 9 — Agent Layer & Orchestration Loop Prompt</strong> (Builder → Claude Code)</summary>

```text
Step 2: build the agent layer — sectioned system prompts (ROLE / INPUT / TASK / RULES / OUTPUT),
strict JSON parsed by zod with retry-with-error, per-IP rate limiting (30 req/min), safe errors,
and scripts/smoke.ts.

Step 3: runTrio(input, onEvent, signal):
1. Mastermind -> plan steps with dependencies and explicit assumptions.
2. Workhorse executes steps in dependency order (max 2 in parallel).
3. Devil's Advocate runs deterministic validators.ts first, then practical AI review (no duplicates).
4. Group critical/major issues by stepId and send ONLY affected steps back to Workhorse; emit before → after fixes.
5. Repeat up to 3 rounds; Verified = true only when no critical issues remain and all rule checks pass.
6. Code safety net scales non-contingency budget lines if still over; support AbortSignal cancellation.
```

Full verbatim prompts: [`Step 8`](PROMPTS.md#L112-L142) · [`Step 9`](PROMPTS.md#L143-L176)

</details>

<details>
<summary><strong>Parallel Helper Prompts — Antigravity CLI & GitHub Copilot CLI</strong> (13 task files)</summary>

| Agent | Task | Brief File |
|---|---|---|
| Antigravity CLI | Initial Schedule, Budget, Checklist & Issues views | [`prompts/build/antigravity-plan-views.md`](prompts/build/antigravity-plan-views.md) |
| Antigravity CLI | "How the Agent Trio works" landing cards | [`prompts/build/antigravity-how-it-works.md`](prompts/build/antigravity-how-it-works.md) |
| Antigravity CLI | SVG Budget donut, T-minus buckets, flagged schedule slots | [`prompts/build/antigravity-ui-upgrades.md`](prompts/build/antigravity-ui-upgrades.md) |
| Antigravity CLI | Live War Room (`AgentFeed`) & `RoundTracker` stepper | [`prompts/build/antigravity-agent-feed.md`](prompts/build/antigravity-agent-feed.md) |
| Antigravity CLI | Paper & Ink restyle — Plan views | [`prompts/build/antigravity-restyle.md`](prompts/build/antigravity-restyle.md) |
| Copilot CLI | Event form with presets & initial timeline | [`prompts/build/copilot-form-timeline.md`](prompts/build/copilot-form-timeline.md) |
| Copilot CLI | Extra rule checks, Vitest setup & `.ics`/JSON exporters | [`prompts/build/copilot-validators-tests-exports.md`](prompts/build/copilot-validators-tests-exports.md) |
| Copilot CLI | Exporter tests & GitHub Actions CI workflow | [`prompts/build/copilot-exporter-tests-ci.md`](prompts/build/copilot-exporter-tests-ci.md) |
| Copilot CLI | Paper & Ink restyle — War room, Tracker, How It Works, Form | [`prompts/build/copilot-restyle.md`](prompts/build/copilot-restyle.md) |
| Copilot CLI | Documentation & LinkedIn draft | [`copilot-docs.md`](prompts/build/copilot-docs.md) · [`copilot-readme-sections.md`](prompts/build/copilot-readme-sections.md) · [`copilot-linkedin.md`](prompts/build/copilot-linkedin.md) |

</details>

---

## In-app agent system prompts

Every agent prompt lives in [`src/lib/prompts.ts`](src/lib/prompts.ts) and is documented verbatim with JSON schemas and design rationale in **[`prompts/agents.md`](prompts/agents.md)**. All agents share a common rule block enforcing currency consistency, Indian market defaults when no city is specified, zero invented vendor names/phones, and single-object JSON output.

| Role | Purpose | Key Constraints in Prompt |
|---|---|---|
| **Mastermind** | Strategic decomposition | 5–8 steps across `schedule`, `budget`, `checklist` with `dependsOn`, explicit assumptions & hard numbers |
| **Workhorse** | Section execution | 24h `HH:MM` non-overlapping times, `lines + reserve <= budget` (5–10% reserve), realistic local unit costs |
| **Workhorse (Fix Mode)** | Targeted revision | Address **every** `issue id` in `fixNotes`, keep uncriticized items intact, return full valid section |
| **Devil's Advocate** | Practical risk audit | Never duplicate code rule checks; max 6 issues tied to `stepId` across weather, lead times, buffers, crowd & dietary needs |
| **Code Validators** | Deterministic safety net | [`src/lib/validators.ts`](src/lib/validators.ts): overspend, `< 4%` reserve, `< ₹80` or `> 40%` food, time overlaps, overdue tasks, missing essentials |

---

## Tech stack & architecture

- **Framework:** Next.js 16 (App Router, Cache Components & Partial Prefetching) + React 19 + TypeScript + Tailwind CSS v4
- **AI Layer:** Google AI Studio — Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`) via `generateContent` JSON mode with per-role thinking levels (`low` / `minimal`) and optional `FALLBACK_MODELS` (including Groq via `groq-sdk`)
- **Validation & Testing:** Zod v4 request/output schemas + Vitest (**55 tests** across 5 test suites) + `tsx` smoke & E2E runners
- **Hosting & CI/CD:** Google Cloud Run (`asia-south1`, standalone Docker container, scales to zero, max 3 instances) with keyless GitHub Actions auto-deploy via Workload Identity Federation ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)), plus Netlify mirror

<details>
<summary><strong>Project file map</strong> (click to expand)</summary>

```text
├── .github/workflows/ci.yml     # Lint, test, build + WIF auto-deploy to Google Cloud Run on main
├── Dockerfile                   # Multi-stage Next.js standalone production image (port 8080, non-root)
├── PROMPTS.md                   # Complete verbatim build prompt log (Builder → Claude Code → Helpers)
├── docs/
│   ├── DESIGN_SYSTEM.md         # "Paper & Ink" color tokens, typography & motion specification
│   ├── charts/                  # Editorial SVG charts (what-if-audit, presets-scale, hybrid-checks, build-velocity)
│   └── screenshots/             # Live app screenshots (hero, war-room, risks-fixes, budget)
├── prompts/
│   ├── agents.md                # Documented system prompts, JSON schemas & deterministic rule list
│   └── build/                   # Individual helper briefs for Antigravity CLI & GitHub Copilot CLI
├── public/logo.png              # Extracted Agent Trio squircle brand mark
├── scripts/
│   ├── smoke.ts                 # Quick live 3-agent check (npm run smoke)
│   └── e2e.ts                   # Full preset x2 + edge-case verification (npm run e2e)
└── src/
    ├── app/
    │   ├── api/agent/route.ts   # Whitelisted, Zod-validated, rate-limited (30 req/min/IP) agent proxy
    │   ├── layout.tsx           # Root theme initialization, fonts & Open Graph / Twitter metadata
    │   ├── page.tsx             # Split War Room + live results workspace, exports & what-if wiring
    │   ├── icon.png             # 192x192 app icon (+ favicon.ico & 180x180 apple-icon.png)
    │   └── opengraph-image.jpg  # 1024x576 social preview banner (+ twitter-image.jpg)
    ├── components/
    │   ├── AgentFeed.tsx        # Live war room stream with agent cards & before → after diffs
    │   ├── EventForm.tsx        # Brief inputs, 4 Indian presets & Zod validation
    │   ├── HowItWorks.tsx       # 3-step editorial explainer section
    │   ├── PrintPlan.tsx        # Clean A4 print / PDF layout
    │   ├── RoundTracker.tsx     # Draft → Round 1/3..3/3 → Verified ✓ stepper
    │   ├── WhatIfPanel.tsx      # Budget & guest count sliders for incremental re-planning
    │   └── plan/                # ScheduleView, BudgetView (SVG donut), ChecklistView, RisksFixesView
    └── lib/
        ├── agentClient.ts       # Client helper with Zod validation & retry-with-error feedback
        ├── exportPlan.ts        # Markdown, iCalendar (.ics) & JSON exporters
        ├── format.ts            # Shared cached INR currency, count, percent & local date helpers
        ├── llm.ts               # Gemini 3.5 Flash-Lite + optional fallback chain & rate-limit tracking
        ├── orchestrator.ts      # Dependency-wave execution, 3-round review loop & code safety net
        ├── presets.ts           # 4 Indian event presets
        ├── prompts.ts           # Mastermind, Workhorse, Fix Mode & Devil's Advocate system prompts
        ├── types.ts             # Single shared Zod + TypeScript data contract
        └── validators.ts        # Deterministic schedule, budget, food-share & checklist checks
```

</details>

---

## Run locally

```bash
npm install
cp .env.example .env.local   # Add your GEMINI_API_KEY from https://aistudio.google.com/apikey
npm run dev                  # Open http://localhost:3000
```

```bash
npm run lint                 # ESLint (Next + full jsx-a11y recommended + strict TS rules): 0 errors, 0 warnings
npm run typecheck            # tsc --noEmit with strict + noUnused*/noImplicitReturns/noImplicitOverride
npm test                     # 152 Vitest tests (unit, component, accessibility, API, security)
npm run test:coverage        # Same, with coverage thresholds
npm run build                # Production Next.js build
npm run smoke                # Mastermind -> Workhorse -> Devil's Advocate live check (needs dev server)
npm run e2e                  # All presets x2 + edge cases end-to-end (needs dev server)
```

---

## Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `GEMINI_API_KEY` | Google AI Studio API key, server-side only | — *(required)* |
| `GEMINI_MODEL` | Default model for all agent roles | `gemini-3.5-flash-lite` |
| `GEMINI_MODEL_MASTERMIND` / `_WORKHORSE` / `_FIXER` / `_ADVOCATE` | Optional per-role model overrides | `GEMINI_MODEL` |
| `FALLBACK_MODELS` | Comma-separated fallback models on rate limit (`gemini-*` via Gemini, others via Groq) | none |
| `GROQ_API_KEY` | Optional, required only if `FALLBACK_MODELS` includes a Groq model | — |

---

## Deploy to Google Cloud Run

Every push to `main` automatically runs lint, tests, and build in [`.github/workflows/ci.yml`](.github/workflows/ci.yml), then builds [`Dockerfile`](Dockerfile) and deploys to **Google Cloud Run** (`asia-south1`) using keyless **Workload Identity Federation**.

Manual deployment (if deploying from a local machine):

```bash
gcloud run deploy agent-trio --source . --region asia-south1 --allow-unauthenticated --max-instances 3
gcloud run services update agent-trio --region asia-south1 --update-env-vars "GEMINI_API_KEY=$(grep '^GEMINI_API_KEY=' .env.local | cut -d= -f2-)"
```

---

## Accessibility

Built to **WCAG 2.2 AA**, and tested so it stays that way:

- **Keyboard first:** a *Skip to main content* link, visible focus rings, WAI-ARIA tabs with Arrow/Home/End keys, `Esc` to cancel a run and `Ctrl/⌘+Enter` to submit the form.
- **Screen readers:** a polite live region announces "planning" and the outcome ("Plan ready after 2 review rounds. Verified. Survived the drill: It rains."); the readiness parts are `meter`s with values; the budget flow chart and dial have text alternatives; every form error is tied to its field with `aria-describedby` and `aria-invalid`.
- **Contrast:** every text colour passes 4.5:1 on every surface in light and dark themes (checked by a test); the faint `ink-4` tone is used only for decoration.
- **Motion & modes:** animations, the cursor and the confetti switch off under `prefers-reduced-motion`; Windows High Contrast (`forced-colors`) keeps borders visible; `lang="en-IN"`.
- **Checked automatically:** ESLint runs the full `jsx-a11y` recommended set, and component tests run axe-core on every view.

---

## Security

- `GEMINI_API_KEY` (and optional `GROQ_API_KEY`) is read strictly on the server and never bundled or sent to the browser.
- `.env*` files are git-ignored (only placeholder [`.env.example`](.env.example) is tracked), and Cloud Run receives the key at runtime rather than baking it into the Docker image.
- [`POST /api/agent`](src/app/api/agent/route.ts) is not an open LLM proxy: it accepts only the four agent roles, validates request payloads and size with Zod, rate-limits each IP to `30 calls/min`, and strips provider internals from error responses.
- [`POST /api/agent`](src/app/api/agent/route.ts) also refuses cross-site calls (Origin must match the host), rejects bodies over 64 KB before parsing, takes the rate-limit IP from the proxy-appended `X-Forwarded-For` entry so it can't be spoofed, and sends `Retry-After` on 429s.
- Every response carries hardening headers from [`src/lib/security.ts`](src/lib/security.ts): a same-origin Content-Security-Policy (`frame-ancestors 'none'`, `object-src 'none'`, no third-party connects), HSTS, `nosniff`, `X-Frame-Options: DENY`, a strict Referrer-Policy, COOP/CORP, and a Permissions-Policy that allows only the microphone (for *Speak your event*) on this origin. API answers are `no-store`, and `X-Powered-By` is off.
- CI/CD uses short-lived OIDC tokens scoped exclusively to `MdKasif0/agent-trio` (`refs/heads/main`) via Workload Identity Federation — zero long-lived service account keys in GitHub secrets.

---

<div align="center">

Built for **PromptWars × Syntax Squad** by **Hack2skill**.

</div>
