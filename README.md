# Agent Trio — AI Event Planner

**Live demo (Google Cloud Run): [agent-trio-42869542682.asia-south1.run.app](https://agent-trio-42869542682.asia-south1.run.app)** · Mirror: [agent-trio-planner.netlify.app](https://agent-trio-planner.netlify.app) · Repo: [github.com/MdKasif0/agent-trio](https://github.com/MdKasif0/agent-trio)

> **Three AI agents plan your event — and argue until it's right.**
> Mastermind breaks your event into steps, Workhorse builds the schedule, budget and checklist, and Devil's Advocate hunts for what will go wrong and sends it back.
> Code checks the maths, an AI checks the common sense, and you see every catch and every fix — nothing is hidden.

![Agent Trio landing page (dark theme)](docs/screenshots/hero.jpg)

## The problem

Planning a college fest, workshop, birthday or wedding means juggling a timed schedule, a budget that must add up and dozens of bookings with lead times. Budgets overrun, sessions overlap and essentials (first aid, permissions, a rain plan) get forgotten. A single AI chat makes those same mistakes — and will confidently tell you its plan is fine.

## How the Trio works

```mermaid
flowchart TD
    A[Event brief or preset] --> B[Mastermind: 5-8 steps with dependencies and assumptions]
    B --> C[Workhorse: sections in dependency order, max 2 at once]
    C --> R[Rule checks in code: budget sums, time clashes, deadlines, essentials]
    R --> E[Devil's Advocate: practical AI review targeted at step ids]
    E -->|Blocking issues: only the affected steps| F[Workhorse: fix every issue id, log before → after]
    F --> R
    E -->|Approved, or round 3 of 3 done| S[Code safety net: scale budget if still over]
    S --> G{Verified ✓ or Needs attention with remaining risks}
    G -.->|What-if: budget or guests changed| B
```

- **Mastermind** (`gpt-oss-120b`, temp 0.3) — the project lead. Reads the brief, states its assumptions, and assigns 5–8 concrete steps with `dependsOn` links (budget before vendor bookings, schedule before day-of tasks).
- **Workhorse** (`gpt-oss-20b`, temp 0.6; fixes on `gpt-oss-120b`) — the executor. Drafts each section in dependency order (at most two in parallel). In fix mode it must answer every issue id in `fixNotes`.
- **Devil's Advocate** (`gpt-oss-20b`, temp 0.3) — the skeptic. Runs the deterministic rule checks first, then an AI review for weather/backup venue, vendor lead times, buffers, crowd control, a 5–10% contingency, accessibility and dietary needs. It never repeats a rule finding and returns an empty list when the plan is solid.

Up to **3 review rounds**. Only the affected steps go back to the Workhorse. The plan is **Verified ✓** only when no critical issue remains *and* every rule check passes; otherwise the remaining risks are shown, never hidden.

## Why three agents beat one

A real run from our tests (10th birthday party, Mumbai — a **what-if** from ₹15,000 / 30 guests to **₹10,500 / 36 guests**):

| Round | What the Devil's Advocate caught | How the Workhorse fixed it |
|---|---|---|
| 1 | **Critical (rule):** categories ₹13,000 + reserve ₹2,000 = ₹15,000, over the ₹10,500 budget | Catering ₹5,400 → ₹4,000, décor ₹2,600 → ₹2,000, games ₹2,000 → ₹1,500, reserve ₹2,000 → ₹1,000 — *budget now within the limit* |
| 1 | **Major (rule):** food takes 51% of the budget, above the 40% cap | Catering brought down to 38% |
| 1 | **Major (AI):** no plan for bad weather at an outdoor party | New task: "Secure an indoor backup venue or a tent", due T-4 |
| 1 | **Minor (AI):** 5-minute buffers too short for 36 guests | Arrival, games and cake-cutting slots shifted to add buffer |
| 2 | Approved — no critical issues, every rule check passes | **Verified ✓** after 2 rounds: 6 issues caught, 6 fixed |

Ask one model to "plan a birthday for ₹10,500" and it can happily return ₹15,000 of line items. Here the arithmetic is checked by code, the common-sense gaps by a second agent whose only job is to find faults, and the fixes by a third that must answer each issue by id.

Impossible briefs are handled honestly: **₹2,000 for 100 guests** is flagged up front as a critical, unfixable problem ("only ₹20 per guest… raise the budget to ₹15,000, cut the list to about 13, or make it a potluck") and the plan is marked *Needs attention* instead of pretending.

## Features

- **Live war room** — agent cards, an animated feed of every step, issue (with severity) and fix (before → after), and a round tracker: Draft → Round 1/3 → 2/3 → Verified ✓.
- **Results fill in live** — Schedule, Budget (donut + table) and Checklist (T-30+ / T-7 / T-1 / event-day buckets) appear as each section is drafted, with flagged slots and budget lines highlighted.
- **Risks & Fixes tab** — every issue by round, who caught it (rule or AI), whether it was fixed, and exactly what the Workhorse changed.
- **What-if sliders** — budget −30…+30 %, guests −30…+50 %. Mastermind decides what must change, Workhorse adjusts the *current* plan, Devil's Advocate re-checks.
- **Exports** — Copy as Markdown, Download `.ics` (schedule into your calendar), Download JSON, Print / Save PDF as a clean one-page A4 plan.
- **Indian context by default** — ₹ with Indian grouping (₹1,25,000), four Indian presets (college fest, workshop, birthday, wedding reception), no invented vendor names or phone numbers.
- **Paper & Ink design** — a warm, editorial design system with light and dark themes (follows your system setting, no flash on load), agent colours instead of generic "AI" gradients, and small, purposeful micro-interactions that respect reduced-motion. Spec in [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md).
- **Light on the API** — identical agent requests are answered from a server cache (re-running a preset costs nothing), a rate-limited model can fall back to another model with its own quota, plain overspend is fixed in code instead of by another model call, an unchanged plan is not re-reviewed, and fix prompts carry short summaries instead of full JSON. When the free daily quota is gone the app says so once instead of retrying.
- **Robust** — Cancel any time, retry on errors, rate-limit back-off, last plan saved locally, responsive down to 375 px, keyboard-accessible controls.

## Screenshots

| Live war room (light) | Risks & Fixes (light) | Budget (dark) |
|---|---|---|
| ![War room](docs/screenshots/war-room.jpg) | ![Risks and fixes](docs/screenshots/risks-fixes.jpg) | ![Budget](docs/screenshots/budget.jpg) |

## Tech stack

- **Next.js 16** (App Router) + **React 19**, TypeScript, **Tailwind CSS v4** (CSS-variable design tokens, light + dark)
- **Google AI Studio — Gemini 3.5 Flash-Lite** (`gemini-3.5-flash-lite`) for all three agents, via the Gemini API's `generateContent` in JSON mode; planner and critic think at `low`, the builder at `minimal`; 25 s timeout. Optional Groq fallback via `groq-sdk` (earlier versions of the app ran on Groq)
- **Zod** for request validation and agent-output validation (with an automatic retry that feeds the error back)
- **Vitest** (42 tests: rule checks, exporters, the review loop with a mocked API), `tsx` smoke + end-to-end scripts
- **Google Cloud Run** (asia-south1, Mumbai) from the repo's `Dockerfile` — Next.js standalone server built by Cloud Build, scales to zero, max 3 instances; the Gemini key is a runtime env var, never in the image
- **GitHub Actions** CI (lint, test, build) · **Netlify** mirror

The orchestrator runs in the browser; each agent call is one short, whitelisted `POST /api/agent` request, so no serverless function runs longer than a single model call.

## Run locally

```bash
npm install
cp .env.example .env.local   # then put your Gemini key (aistudio.google.com/apikey) in .env.local
npm run dev                   # http://localhost:3000
```

```bash
npm test          # unit tests
npm run smoke     # Mastermind -> one Workhorse step -> Devil's Advocate (needs npm run dev)
npm run e2e       # every preset x2 + edge cases through the real loop (needs npm run dev)
```


## Deploy to Google Cloud Run

```bash
gcloud run deploy agent-trio --source . --region asia-south1 --allow-unauthenticated --max-instances 3
gcloud run services update agent-trio --region asia-south1 --update-env-vars "GEMINI_API_KEY=$(grep '^GEMINI_API_KEY=' .env.local | cut -d= -f2-)"
```

Cloud Build builds the `Dockerfile` (Next.js `output: "standalone"`, enabled by `NEXT_STANDALONE=1` inside the image only), and the key is added to the service afterwards so it never enters the image or the repo.

## Environment variables

| Variable | Purpose | Default |
|---|---|---|
| `GEMINI_API_KEY` | Google AI Studio key, server-side only (never sent to the browser) | — (required) |
| `GEMINI_MODEL` | Model for every agent | `gemini-3.5-flash-lite` |
| `GEMINI_MODEL_MASTERMIND` / `_WORKHORSE` / `_FIXER` / `_ADVOCATE` | Per-agent override | `GEMINI_MODEL` |
| `FALLBACK_MODELS` | Models tried in order when the main one is rate-limited (`gemini-*` via Gemini, others via Groq) | none (Gemini only) |
| `GROQ_API_KEY` | Optional, only if `FALLBACK_MODELS` names a Groq model | — |

## How it was built

Built in one hackathon morning by **Claude Code** as the lead engineer, orchestrating two helper AIs **in parallel** from the terminal. Each helper got a strict brief listing the only files it may touch (no git, no new dependencies, shared types read-only), and Claude Code reviewed every change before committing it.

| Who | Built |
|---|---|
| **Claude Code** (lead) | Architecture, shared types, model layer (Gemini, with optional Groq fallback) and API route, agent prompts, the orchestration loop (dependency waves, review rounds, revision log, safety net, what-if), rule checks, page wiring, reviews of all helper work, deployment |
| **Antigravity CLI** (Gemini) | Plan views (schedule, budget donut, T-minus checklist, issues), How-it-works section, live `AgentFeed` war room, `RoundTracker` |
| **GitHub Copilot CLI** | Event form + presets UI, first agent timeline, extra rule checks, ICS/JSON exporters, Vitest suites, CI workflow, README drafts |

Every prompt — the ones given to Claude Code and every brief Claude Code sent to Antigravity and Copilot — is in **[PROMPTS.md](PROMPTS.md)**, verbatim.

## Key prompts

The three agent system prompts live in [`src/lib/prompts.ts`](src/lib/prompts.ts) (documented in [prompts/agents.md](prompts/agents.md)). All share one rule block: use the given currency, assume India when no city is given, never invent vendor names, brands or phone numbers, and reply with one JSON object only.

- **Mastermind** — the project lead of an event-planning team. ROLE / INPUT / TASK / RULES / OUTPUT sections; returns `{ analysis, assumptions[], steps[{ id, section, title, instructions, dependsOn[] }] }` with 5–8 steps, hard numbers in every instruction and explicit assumptions.
- **Workhorse** — the executor. Returns only the artifact for its section (schedule items, budget lines + reserve, or checklist tasks) plus a short note. In fix mode it must address **every issue id** and say how in `fixNotes`, returning the full corrected section.
- **Devil's Advocate** — a skeptical reviewer whose job is to find what will go wrong. Gets the brief, the steps, the full draft and the rule findings; returns at most 6 new issues, each tied to a `stepId` with a concrete fix, covering weather/backup, lead times, buffers, crowd management, contingency (5–10%), accessibility and dietary options — or an empty list if the plan is solid.

## Security

`GEMINI_API_KEY` (and the optional `GROQ_API_KEY`) is read only on the server and never sent to the browser. `.env*` is git-ignored (only `.env.example` with placeholders is committed). The API route accepts only the four agent roles (not an open LLM proxy), validates body shape and size with Zod, rate-limits each IP to 30 calls/minute, and returns safe error messages — never the key, raw provider errors or stack traces.

---

Built for **PromptWars × Syntax Squad** by **Hack2skill**.
