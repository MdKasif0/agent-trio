# Agent Trio — AI Event Planner

Three specialised AI agents turn an event brief into a schedule, budget and checklist, then review and refine the plan.

**Live demo:** LIVE_URL_PLACEHOLDER

## Overview

Agent Trio helps organisers prepare an event using a collaborative AI workflow. Mastermind breaks the brief into concrete work steps, Workhorse drafts the plan, and Devil's Advocate checks it with deterministic rules and a practical AI review. When a review finds blocking issues, only the affected sections return to Workhorse for revision. The app keeps the review history and shows remaining warnings rather than presenting an unresolved plan as error-free.

## The problem

Event planning means coordinating schedules, costs, bookings and many small but important details. Budgets can run over, timings can clash, and essentials can be forgotten. A single AI can make those mistakes too—and may not catch its own errors. Agent Trio separates planning, execution and review, with code-based checks to catch measurable problems.

## How the Trio works

```mermaid
flowchart TD
    A[Event form] --> B[Mastermind: plans steps and dependencies]
    B --> C[Workhorse: budget + schedule, max 2 in parallel]
    C --> D[Workhorse: remaining sections, in dependency order]
    D --> R[Deterministic code rule checks]
    R --> E[Devil's Advocate: practical AI review]
    E -->|Blocking issues: affected steps only| F[Workhorse: revise, log before → after]
    F --> R
    E -->|Approved, or round 3 of 3 done| S[Code safety net: scale budget if still over]
    S --> G{Verified ✓ or remaining risks shown}
```

- **Mastermind** reads the event brief and creates section-specific Workhorse steps with dependency information, assumptions and event constraints.
- **Workhorse** drafts the budget and schedule in parallel (at most two sections at once), then uses both to prepare the checklist. When review finds blocking issues, it revises only the affected sections; section revisions run sequentially to limit provider rate pressure.
- **Devil's Advocate** runs deterministic schedule, budget and checklist rules before asking the AI reviewer to find practical risks those rules cannot judge. The workflow can run up to three review rounds—an initial review and up to two revisions. Every fix is recorded as a before → after entry (for example "Decor: ₹3,000 → ₹2,000, budget now ₹0 under") in a revision log. If the budget is still over after the last round, a code safety net scales the non-reserve lines down proportionally and logs that as a system fix. The plan is marked **Verified ✓** only when no critical issue remains and every rule check passes; otherwise the remaining issues are listed as risks, never hidden.

## What makes it different

- **Live agent timeline:** follow agent steps, progress, findings and revisions.
- **Hybrid audit:** code checks arithmetic, timings and deadlines; the AI reviewer looks for practical risks the rules cannot see.
- **Review history:** see findings by round, their source, suggested fixes and whether an earlier issue was resolved.
- **Useful exports:** copy the plan as Markdown, add the schedule to a calendar (`.ics`), download JSON, or print/save as PDF.
- **Whitelisted agent API:** the server route accepts only the four defined agent roles; it is not an open LLM proxy.
- **Serverless-friendly requests:** each agent call is a bounded JSON request rather than one long-running model session.

## Features

| Area | Included |
|---|---|
| Inputs | Event type, date, budget in INR, guest count, optional city and notes, and start/end times |
| Outputs | Timed schedule with owners and logistics; category budget with reserve; preparation checklist with deadlines, owners and priorities |
| Presets | College fest, workshop, birthday party and wedding reception, with editable example details and budgets |
| Review | Rule and AI findings grouped by round, severity and plan section, with fixes and resolved status |
| Plan tools | Live activity timeline, budget donut chart, T-minus checklist buckets with filters and completion state, flagged schedule items, Markdown copy, calendar (`.ics`) and JSON download, print-to-PDF |

## Tech stack

- Next.js 16 App Router and React 19
- TypeScript and Tailwind CSS v4
- Groq API via `groq-sdk`; model configurable per agent (defaults: `openai/gpt-oss-120b` for Mastermind and Workhorse fixes, `openai/gpt-oss-20b` for Workhorse and Devil's Advocate)
- Zod for request and agent-output validation
- Vitest for tests and `tsx` for the smoke-test script
- Netlify deployment target

## Project structure

```text
src/
├── app/
│   ├── api/agent/route.ts       # Validated, rate-limited, whitelisted Groq agent endpoint
│   ├── globals.css              # Global Tailwind styles and print styles
│   ├── layout.tsx               # Root layout, fonts and page metadata
│   └── page.tsx                 # Event planner interface and result views
├── components/
│   ├── AgentTimeline.tsx        # Live feed and agent status cards
│   ├── EventForm.tsx            # Event details, presets and input validation
│   ├── HowItWorks.tsx           # Static explanation of the agent workflow
│   └── plan/
│       ├── BudgetView.tsx       # Budget breakdown and allocation chart
│       ├── ChecklistView.tsx    # Grouped, filterable interactive checklist
│       ├── IssuesView.tsx       # Devil's Advocate findings and resolution report
│       └── ScheduleView.tsx     # Timed event schedule and flagged items
└── lib/
    ├── agentClient.ts           # Agent requests, JSON parsing and validation retry
    ├── exportPlan.ts            # Markdown, calendar and JSON exports
    ├── llm.ts                   # Server-only Groq client, model selection and JSON completion
    ├── orchestrator.ts          # Agent sequence, parallel work and review/revision loop
    ├── presets.ts               # Example event inputs
    ├── prompts.ts               # Agent system prompts and output formats
    ├── types.ts                 # Shared event, plan and agent-event contracts
    └── validators.ts            # Deterministic plan checks and date/time helpers
scripts/
└── smoke.ts                     # Smoke test against the running agent API
```

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and add your Groq API key.
3. Start the development server:

   ```bash
   npm run dev
   ```
4. Run the tests:

   ```bash
   npm test
   ```
5. With the development server still running, run the API smoke test in another terminal:

   ```bash
   npm run smoke
   ```

Open [http://localhost:3000](http://localhost:3000) to use the planner.

## Environment variables

| Variable | Purpose | Default in `.env.example` |
|---|---|---|
| `GROQ_API_KEY` | Server-side key used to call the Groq API; replace the placeholder with your key. | `your_groq_api_key_here` (placeholder) |
| `GROQ_MODEL_MASTERMIND` | Groq chat model for Mastermind. | `openai/gpt-oss-120b` |
| `GROQ_MODEL_WORKHORSE` | Groq chat model for Workhorse. | `openai/gpt-oss-20b` |
| `GROQ_MODEL_FIXER` | Groq chat model for Workhorse revisions. | `openai/gpt-oss-120b` |
| `GROQ_MODEL_ADVOCATE` | Groq chat model for Devil's Advocate. | `openai/gpt-oss-20b` |

Model variables are optional overrides; when unset, the application uses the defaults in `src/lib/llm.ts`.

## Prompts used

Every builder prompt given to the lead AI and every helper-AI brief is recorded verbatim in [PROMPTS.md](PROMPTS.md). The app's system prompts, output shapes and rule-check documentation are in [prompts/agents.md](prompts/agents.md).

| Agent | Prompt intent |
|---|---|
| Mastermind | Break the event brief into focused steps with assumptions, constraints and dependencies. |
| Workhorse | Produce the requested schedule, budget or checklist section as validated JSON. |
| Workhorse in fix mode | Apply review fixes to one section and return the full corrected section. |
| Devil's Advocate | Review practical risks not already caught by rule checks, then approve or request revisions. |

## How it was built

Claude Code (lead), Antigravity CLI (Gemini) and GitHub Copilot CLI worked in parallel during the PromptWars build window. Claude Code led architecture, orchestration, rule checks, API integration and deployment; Antigravity CLI built plan-view components; Copilot CLI built the event form, agent timeline, utilities, tests and documentation. Each helper received a strict file-ownership brief to avoid conflicting edits.

## Screenshots

_TODO: add screenshots_

## Security

No secrets belong in the repository. `GROQ_API_KEY` is read and used on the server, not sent to the browser. `.env*` files are ignored; `.env.example` contains only a placeholder. The agent API validates request size and role, applies an in-memory per-IP rate limit, and returns safe provider error messages.

Built for PromptWars × Syntax Squad by Hack2skill.
