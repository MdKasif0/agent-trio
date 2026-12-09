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
