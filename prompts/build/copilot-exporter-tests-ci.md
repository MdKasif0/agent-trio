You are adding tests and CI to "Agent Trio" (Next.js 16, TypeScript, vitest already configured, see package.json scripts: lint, test, build). Read src/lib/exportPlan.ts, src/lib/exportPlan.test.ts, src/lib/types.ts and package.json first.

Only create/edit the files listed. Do not run git. Do not install new dependencies. Import types only from src/lib/types.ts and do not modify it.

Files you may create/edit:
1. `src/lib/exportPlan.test.ts` — extend the existing tests (keep the ones that exist). Add:
   - planToICS produces a valid iCalendar file: starts with BEGIN:VCALENDAR, ends with END:VCALENDAR, has VERSION:2.0 and PRODID, every line ends with CRLF, one VEVENT per schedule item, each VEVENT has UID, DTSTAMP, DTSTART and DTEND in YYYYMMDDTHHMMSS form, commas/semicolons/newlines in titles are escaped, no line longer than 75 octets unless the exporter folds lines (if it does not fold, assert only what it does).
   - planToMarkdown contains every section: the event title, Schedule, Budget (with every line category and the reserve), Checklist (every task), and the Devil's Advocate / risks section; amounts use Indian grouping (e.g. 1,25,000) when currency is INR.
   - planToJSON round-trips through JSON.parse with the same plan.
   Use a fixture FinalResult that satisfies the full type (including verified, remainingIssues, revisionLog).
2. `.github/workflows/ci.yml` — on push and pull_request to main: ubuntu-latest, actions/checkout@v4, actions/setup-node@v4 with node 22 and npm cache, `npm ci`, `npm run lint`, `npm test`, `npm run build`. The build must not need a real GROQ_API_KEY (set env GROQ_API_KEY: dummy-for-build at job level).

If an assertion fails because of a real bug in exportPlan.ts, do NOT edit exportPlan.ts: instead mark that test with `it.fails` / or skip it and write a one-line comment explaining the bug, and mention it in your final summary.
Run `npx vitest run src/lib/exportPlan.test.ts` to check your work.
