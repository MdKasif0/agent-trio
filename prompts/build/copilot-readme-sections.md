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
