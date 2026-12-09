# Agent Trio — Design System ("Paper & Ink")

An editorial, calm, high-trust look: warm paper and ink neutrals, one strong ink accent for actions, and three agent colours that carry meaning. **No purple, violet, indigo, fuchsia, neon or rainbow gradients.** Colour is used for meaning (who did it, how severe), never for decoration.

## Audit (before)

| Category | Defined tokens | Hard-coded uses found |
|---|---|---|
| Colours | 0 | ~70 violet/purple classes, ~210 `slate-*`, ~150 `white/x` overlays |
| Typography | 2 font vars | ad-hoc sizes per component |
| Spacing / radii | 0 | mixed `rounded-xl` / `rounded-2xl`, `p-4`…`p-5` |
| Themes | dark only | — |

Score ≈ 35/100. Priority: tokens → shared primitives → light theme → interaction rules.

## 1. Tokens

All tokens are CSS variables in `src/app/globals.css`, switched by `<html data-theme="light|dark">` (default follows the OS, toggle saved in `localStorage`). Tailwind v4 exposes them as utilities (`bg-surface`, `text-ink-2`, `border-line`, `bg-mm-soft`…). **Components must use only these utilities — never `slate-*`, `white/x`, `black/x`, `violet-*`, raw hex or `dark:` variants.**

### Neutrals

| Token | Utility | Light | Dark | Use |
|---|---|---|---|---|
| canvas | `bg-canvas` | `#F7F5F0` | `#0D0D0B` | page background |
| surface | `bg-surface` | `#FFFFFF` | `#151513` | cards, panels |
| raised | `bg-raised` | `#FBFAF7` | `#1B1B18` | nested blocks inside cards, table headers |
| sunken | `bg-sunken` | `#EFECE5` | `#0A0A09` | inputs' track, progress tracks, skeletons |
| line | `border-line` | `#E5E0D6` | `#2A2924` | default borders/dividers |
| line-strong | `border-line-strong` | `#CFC8BA` | `#3A3832` | hover borders, input borders |
| ink | `text-ink` | `#16140F` | `#EEECE6` | primary text |
| ink-2 | `text-ink-2` | `#4A463D` | `#B9B5AB` | secondary text |
| ink-3 | `text-ink-3` | `#7A7468` | `#8A867C` | muted labels, meta |
| ink-4 | `text-ink-4` | `#A69F91` | `#5E5B54` | placeholders, disabled |
| inverse | `bg-inverse` | `#16140F` | `#EEECE6` | primary buttons, selected tab |
| on-inverse | `text-on-inverse` | `#F7F5F0` | `#0D0D0B` | text on inverse |

### Agent identity (each has a solid and a `-soft` tint for backgrounds)

| Agent | Token | Light | Dark | Meaning |
|---|---|---|---|---|
| Mastermind | `mm` / `mm-soft` | `#2450B8` cobalt | `#7FA2F0` | plans, strategy |
| Workhorse | `wh` / `wh-soft` | `#A86A12` ochre | `#E0A64B` | building, changes made |
| Devil's Advocate | `da` / `da-soft` | `#C23F2B` vermilion | `#F07A63` | critique, issues |
| System | `ink-3` | — | — | safety net, round dividers |

### Status

| Token | Light | Dark | Use |
|---|---|---|---|
| `ok` / `ok-soft` | `#2D7A4E` | `#62C08B` | Verified, fixed, within budget |
| `warn` / `warn-soft` | `#B4610A` | `#F2A64A` | Needs attention, major |
| `bad` / `bad-soft` | `#B8321F` | `#F2735E` | critical, over budget, errors |

Severity mapping: critical → `bad`, major → `warn`, minor → `ink-3` on `raised`.

## 2. Typography

| Role | Font | Size / line | Weight | Class |
|---|---|---|---|---|
| Display (hero) | Instrument Serif | 44→72 px / 1.02 | 400, italic for emphasis | `font-display` |
| H1 section | Geist | 28 px / 1.15, tracking −0.02em | 600 | `text-[28px]` → use `.h1` |
| H2 card title | Geist | 17 px / 1.3, tracking −0.01em | 600 | `.h2` |
| Body | Geist | 15 px / 1.55 | 400 | default |
| Small / meta | Geist | 13 px / 1.45 | 400–500 | `text-[13px]` |
| Eyebrow | Geist | 11 px, uppercase, tracking 0.08em | 600 | `.eyebrow` |
| Numbers, times, money | Geist Mono | inherit | 500, `tabular-nums` | `font-mono tabular-nums` |

## 3. Space, radius, elevation

- Spacing on a 4 px grid; card padding `p-5 sm:p-6`; gaps `gap-3` (inside), `gap-6` (between cards).
- Radius: chips `rounded-md` (6), buttons/inputs `rounded-[10px]`, cards `rounded-2xl` (16), hero `rounded-3xl`.
- Elevation (`shadow-card`, `shadow-pop`): light theme uses soft, warm, layered shadows; dark theme relies on borders + a 1 px inner highlight.

## 4. Primitives (classes in `globals.css`)

| Class | Variants / notes |
|---|---|
| `.card` | surface + line border + `shadow-card`; `.card-interactive` adds hover lift |
| `.btn` | base: 36 px tall, `rounded-[10px]`, 14 px/500, icon gap 8 |
| `.btn-primary` | inverse bg; hover: slight lift + shadow; press: scale .98 |
| `.btn-secondary` | surface + line-strong border; hover: raised bg + ink border |
| `.btn-ghost` | transparent; hover: raised bg |
| `.btn-lg` | 48 px tall, 15 px |
| `.chip` | 22 px pill/rounded-md, 12 px/500; tone via `chip-mm`, `chip-wh`, `chip-da`, `chip-ok`, `chip-warn`, `chip-bad`, `chip-neutral` |
| `.input` | surface, line-strong border, 40 px, hover border ink-3, focus ring |
| `.label`, `.hint` | form label 13 px/500 ink-2; hint 12 px ink-3 |
| `.eyebrow` | uppercase micro label |
| `.skeleton` | sunken bg + shimmer sweep |
| `.kbd` | keyboard hint |
| `.tab`, `.tab[aria-selected=true]` | segmented control: raised track, selected = surface + shadow |

## 5. Motion & micro-interactions

Tokens: `--ease-out: cubic-bezier(.22,1,.36,1)`, `--ease-in-out: cubic-bezier(.65,0,.35,1)`, durations 120 ms (colour/press), 200 ms (state), 320 ms (enter), 700 ms (progress/count).

| Interaction | Rule |
|---|---|
| Hover (buttons, interactive cards) | colour/border change 120 ms; interactive cards lift `translateY(-1px)` + `shadow-pop` 200 ms |
| Press | `scale(.98)` 120 ms; never on text links |
| Focus | `:focus-visible` only — 2 px `--ring` outline, 2 px offset; never removed |
| Enter (feed rows, cards, tab panels) | fade + 6 px rise, 320 ms ease-out; lists stagger 30–40 ms, max 8 items |
| Loading | skeleton shimmer (1.4 s); live "working" dot pulses; buttons show inline spinner + keep width |
| Value changes | money/count numbers tick up (700 ms); budget bars animate width; changed rows flash agent tint once |
| Status change | Verified badge pops in (scale .9→1 + fade 240 ms); round tracker steps fill left→right |
| Theme switch | 200 ms colour cross-fade on canvas/surface/ink (not on every element) |
| Reduced motion | `prefers-reduced-motion: reduce` → no transforms, no shimmer, no stagger; opacity ≤ 120 ms |

## 6. Accessibility

- Text contrast ≥ 4.5:1 on its background in both themes (ink-3 is for ≥ 13 px meta only; ink-4 never for required info).
- Every control has a visible label or `aria-label`; tabs use `role=tablist/tab/tabpanel`; live regions are `aria-live="polite"`.
- Hit targets ≥ 36 px (≥ 40 px on touch).

## 7. Do / Don't

| Do | Don't |
|---|---|
| Use agent colour only to say *which agent* or *how severe* | Decorate with gradients or glows |
| Ink buttons for the one primary action per area | Coloured primary buttons |
| Mono + tabular numbers for money and times | Proportional digits in tables |
| Serif display only in the hero and empty states | Serif in body or tables |
