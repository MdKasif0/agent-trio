You are working on "Agent Trio", an AI event planner (Next.js 16, TypeScript). Read `src/lib/types.ts`, `src/lib/validators.ts`, `src/lib/exportPlan.ts` and `src/lib/orchestrator.ts` first.

Only create/edit the files listed. Do not run git. Do not install new dependencies unless listed. Import types only from src/lib/types.ts and do not modify it.

Files you may create/edit: `src/lib/validators.ts`, `src/lib/validators.test.ts`, `src/lib/exportPlan.ts`, `src/lib/exportPlan.test.ts`, `vitest.config.ts`, `package.json` (ONLY to add the devDependency and the "test" script below). Allowed new dependency: `vitest` (dev). Install it with `npm install -D vitest`.

1. `src/lib/validators.ts` — keep `runRuleChecks(input, plan)` and every existing check and its exported helpers (`toMinutes`, `daysUntil`). Keep the Issue shape from types.ts (severity "critical" | "major" | "minor", source "rule"). ADD these rule checks:
   - Missing essentials in the checklist (match task + category text, case-insensitive, with sensible synonyms): venue, food/catering, invitations/registration/promotion, first aid/medical. For event types containing "college", "fest" or "university" also require permission/approval from college authorities. Severity "major", section "checklist", fix tells the Workhorse exactly which tasks to add.
   - Food share too high: food/catering lines (use the existing FOOD regex) above 40% of the total budget → "major", section "budget". Keep the existing too-low per-guest food check.
   Keep the code readable with one small function per rule group.

2. `src/lib/validators.test.ts` — vitest tests for EVERY rule in validators.ts with at least one passing case (no issue raised) and one failing case (issue raised with the right section and severity). Build small fixture plans with a helper. Use a date far in the future for `input.date` so deadline tests are stable, except the overdue-deadline test, which should use a date a few days from now computed at test time.

3. `src/lib/exportPlan.ts` — keep `planToMarkdown`. ADD `planToICS(result: FinalResult): string` producing a valid iCalendar file (VCALENDAR with PRODID "-//Agent Trio//EN", VERSION 2.0, CRLF line endings) with one VEVENT per schedule item on the event date (DTSTART/DTEND as local floating time `YYYYMMDDTHHMMSS`, SUMMARY = title, DESCRIPTION = description + owner, UID unique per item, DTSTAMP now in UTC), escaping commas, semicolons and newlines. ADD `planToJSON(result: FinalResult): string` (pretty-printed, 2 spaces).

4. `src/lib/exportPlan.test.ts` — tests that the ICS has one VEVENT per schedule item, correct DTSTART for a known item, CRLF endings and escaping; JSON round-trips.

5. `vitest.config.ts` with node environment and the `@/` alias resolving to `./src`. Add `"test": "vitest run"` to package.json scripts.

Finally run `npx vitest run` and `npx tsc --noEmit` (ignore any pre-existing error about `LayoutProps` in src/app/layout.tsx) and fix failures in YOUR files only.
