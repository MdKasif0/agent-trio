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
