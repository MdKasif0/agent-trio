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
