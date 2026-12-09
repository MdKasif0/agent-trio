# Agent Trio — AI Event Planner

Three specialised AI agents plan an event, build its schedule, budget and checklist, then audit and revise the work.

**Live demo:** LIVE_URL_PLACEHOLDER

## The problem

Organising an event by hand means coordinating timings, costs, bookings and small but important details. A budget can quietly run over, schedule items can clash, and essentials can be forgotten. A single AI can make those mistakes too—and may not catch its own errors. Agent Trio gives planning, execution and review distinct roles, then backs the review with deterministic checks.

## How it works

```mermaid
flowchart TD
    A[Event form] --> B[Mastermind]
    B --> C1[Workhorse: budget]
    B --> C2[Workhorse: schedule]
    C1 --> D[Workhorse: checklist]
    C2 --> D
    D --> E[Devil's Advocate: rule checks + AI review]
    E -->|Revise: up to 2 rounds| F[Workhorse: revise flagged sections]
    F --> E
    E -->|Approve or revision limit reached| G[Final plan]
```

- **Mastermind** turns the event brief into concrete, event-specific instructions for the schedule, budget and checklist.
- **Workhorse** completes the budget and schedule in parallel, then uses both to make a consistent preparation checklist.
- **Devil's Advocate** runs code-based checks and an independent practical AI review. Blocking findings go back to Workhorse, which returns complete corrected sections. The loop allows at most two revisions; the final plan can still carry warnings if issues remain.

## What makes it different

- **Live agent timeline:** follow the agents' steps, progress, findings and revisions as they happen.
- **Hybrid audit:** deterministic code checks arithmetic, timings and deadlines; the AI reviewer looks for practical risks the rules cannot see.
- **“What the Devil's Advocate caught” report:** review rounds show each issue, its source, suggested fix and whether a later round resolved it.
- **Useful exports:** copy the plan as Markdown, add the whole schedule to your calendar (.ics), download JSON, or print / save as PDF.
- **Whitelisted agent API:** the server route accepts only the four defined agent roles; it is not an open LLM proxy.
- **Serverless-friendly requests:** each agent call is a short, bounded JSON request rather than one long-running model session.

## Features

| Area | Included |
|---|---|
| Inputs | Event type, date, budget in INR, guest count, optional city and notes, and start/end times |
| Outputs | Timed schedule with owners and logistics; category budget with reserve; preparation checklist with deadlines, owners and priorities |
| Presets | College fest, workshop, birthday party and wedding reception (realistic ₹ budgets); each fills the form with an editable example |
| Review | Rule and AI findings grouped by round, severity and plan section, with fixes and resolved status |
| Plan tools | Live activity timeline, budget donut chart, T-minus checklist buckets with filters and completion state, flagged schedule items, Markdown copy, calendar (.ics) and JSON download, print-to-PDF |

## Tech stack

- Next.js 16 App Router and React 19
- TypeScript and Tailwind CSS v4
- Groq API (`openai/gpt-oss-120b` by default; configurable with `GROQ_MODEL`)
- Zod schemas for agent-output validation
- Netlify deployment target

## Project structure

```text
src/
├── app/
│   ├── api/agent/route.ts       # Whitelisted server-side Groq agent endpoint
│   ├── globals.css              # Global Tailwind styles and print styles
│   ├── layout.tsx               # Root layout, fonts and page metadata
│   └── page.tsx                 # Event planner interface and result views
├── components/
│   ├── AgentTimeline.tsx        # Live feed and agent status cards
│   ├── EventForm.tsx            # Event details, presets and input validation
│   └── plan/
│       ├── BudgetView.tsx       # Budget breakdown and allocation overview
│       ├── ChecklistView.tsx    # Grouped, filterable interactive checklist
│       ├── IssuesView.tsx       # Devil's Advocate findings and resolution report
│       └── ScheduleView.tsx     # Timed event schedule
└── lib/
    ├── agentClient.ts           # Agent requests, JSON parsing and validation retry
    ├── exportPlan.ts            # Final-plan Markdown formatter
    ├── llm.ts                   # Server-only Groq client and JSON completion
    ├── orchestrator.ts          # Agent sequence, parallel work and revision loop
    ├── prompts.ts               # Agent system prompts and output formats
    ├── types.ts                 # Shared event, plan and agent-event contracts
    └── validators.ts            # Deterministic plan checks and date/time helpers
```

## Run locally

1. Install dependencies:

   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set your `GROQ_API_KEY`.
3. Start the development server:

   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## Deploy

Deploy the project on Netlify and set `GROQ_API_KEY` in the site's environment variables. `GROQ_MODEL` is optional; when omitted, the app uses `openai/gpt-oss-120b`.

## Key prompts

The full system prompts, required JSON shapes, prompt-engineering notes and deterministic audit rules are documented in [Agent prompts](prompts/agents.md).

| Agent | Prompt intent |
|---|---|
| Mastermind | Break the event brief into specific, numbered work steps, note assumptions and call out constraints. |
| Workhorse | Turn assigned steps into structured schedule, budget and checklist sections while respecting hard constraints. |
| Workhorse in fix mode | Apply review findings to a section while preserving everything else, returning the complete corrected section. |
| Devil's Advocate | Find practical risks beyond the supplied rule-check findings and give actionable fixes or approval. |

**Build prompts:** every prompt given to the lead AI and every brief it sent to the helper AIs is logged verbatim, step by step, in [PROMPTS.md](PROMPTS.md).

## How it was built

Vibe-coded during the PromptWars build window with three AI coding tools working in parallel:

- **Claude Code (lead):** architecture, agent orchestration, rule checks, API, integration and deploy.
- **Antigravity CLI on Gemini:** plan-view components; its brief is [`prompts/build/antigravity-plan-views.md`](prompts/build/antigravity-plan-views.md).
- **GitHub Copilot CLI:** event form, agent timeline and these docs; briefs are in [`prompts/build/copilot-form-timeline.md`](prompts/build/copilot-form-timeline.md) and [`prompts/build/copilot-docs.md`](prompts/build/copilot-docs.md).

Each tool received a strict file-ownership brief, so work could happen in parallel without conflicting edits.

## Security

No secrets belong in the repository. The Groq API key is read and used on the server, not sent to the browser. `.env*` files are ignored; `.env.example` is the documented placeholder template.

Built for PromptWars × Syntax Squad by Hack2skill.
