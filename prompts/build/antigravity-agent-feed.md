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
