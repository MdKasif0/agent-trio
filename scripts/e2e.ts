// End-to-end hardening run: the real orchestrator (runTrio) against the running app's /api/agent.
// Runs every preset N times plus edge cases and prints a pass/fail table.
//   npm run dev   then   npm run e2e            (RUNS=1 npm run e2e for a quicker pass)

import { AGENT_URL } from "../src/lib/agentClient";
import { runTrio } from "../src/lib/orchestrator";
import { PRESETS } from "../src/lib/presets";
import type { EventInput, FinalResult } from "../src/lib/types";

AGENT_URL.value = `${process.env.SMOKE_URL || "http://localhost:3000"}/api/agent`;
const RUNS = Number(process.env.RUNS || 2);

const iso = (daysAhead: number) => {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const cases: { name: string; input: EventInput; expect?: (r: FinalResult) => string | null }[] = [];
for (const p of PRESETS) for (let k = 1; k <= RUNS; k++) cases.push({ name: `${p.label} #${k}`, input: { ...p.input, date: iso(p.daysAhead) } });
cases.push(
  {
    name: "Edge: ₹2,000 for 100 guests",
    input: { eventType: "Community dinner", date: iso(20), budget: 2000, guests: 100, currency: "INR", city: "Delhi", startTime: "19:00", endTime: "22:00" },
    expect: (r) =>
      !r.verified && r.remainingIssues.some((i) => i.unfixable && /not realistic/.test(i.problem)) ? null : "impossible budget was not flagged clearly",
  },
  {
    name: "Edge: same-day event",
    input: { eventType: "Team lunch", date: iso(0), budget: 10000, guests: 15, currency: "INR", city: "Chennai", startTime: "13:00", endTime: "15:00" },
    expect: (r) => (r.plan.checklist.every((t) => t.dueDaysBefore === 0) ? null : "checklist has tasks due before today"),
  },
  {
    name: "Edge: 1 guest",
    input: { eventType: "Proposal dinner", date: iso(10), budget: 8000, guests: 1, currency: "INR", city: "Jaipur", startTime: "19:30", endTime: "22:00" },
  },
);

async function main() {
  // ONLY=Workshop npm run e2e  -> run just the matching cases
  if (process.env.ONLY) cases.splice(0, cases.length, ...cases.filter((c) => c.name.includes(process.env.ONLY!)));
  const rows: string[] = [];
  let failures = 0;
  for (const c of cases) {
    const t0 = Date.now();
    try {
      const r = await runTrio(c.input, () => {});
      const planned = r.plan.budget.lines.reduce((n, l) => n + l.amount, 0) + r.plan.budget.reserve;
      const problems = [
        planned > c.input.budget ? `over budget (${planned})` : "",
        r.plan.schedule.length === 0 ? "empty schedule" : "",
        r.plan.checklist.length === 0 ? "empty checklist" : "",
        c.expect?.(r) ?? "",
      ].filter(Boolean);
      if (problems.length) failures++;
      rows.push(
        `${problems.length ? "FAIL" : "pass"} | ${c.name.padEnd(30)} | ${((Date.now() - t0) / 1000).toFixed(0).padStart(3)}s | rounds ${r.rounds} | ${r.verified ? "Verified" : `Needs attention (${r.remainingIssues.length})`} | fixes ${r.revisionLog.length} | ₹${planned}/${c.input.budget}${problems.length ? ` | ${problems.join("; ")}` : ""}`,
      );
    } catch (e) {
      failures++;
      rows.push(`FAIL | ${c.name.padEnd(30)} | error: ${(e as Error).message}`);
    }
    console.log(rows.at(-1));
  }
  console.log(`\n${cases.length - failures}/${cases.length} passed`);
  process.exit(failures ? 1 : 0);
}

main();
