// Smoke test: Mastermind -> one Workhorse step -> Devil's Advocate on the "Birthday party" preset.
// Calls the real /api/agent route, so start the app first:  npm run dev   then:  npm run smoke
// Optional: SMOKE_URL=https://your-deploy.example npm run smoke

import { BUDGET_FORMAT, describeEvent } from "../src/lib/prompts";
import { PRESETS } from "../src/lib/presets";
import type { EventInput } from "../src/lib/types";
import { daysUntil, runRuleChecks } from "../src/lib/validators";

const BASE = process.env.SMOKE_URL || "http://localhost:3000";

async function agent(role: string, user: string): Promise<{ data: Record<string, unknown>; model: string; ms: number }> {
  const t0 = Date.now();
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`${BASE}/api/agent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, messages: [{ role: "user", content: user }] }),
    });
    const body = (await res.json()) as { text?: string; model?: string; error?: string; retryAfter?: number };
    if (res.ok && body.text) return { data: JSON.parse(body.text), model: body.model ?? "?", ms: Date.now() - t0 };
    if (res.status === 429) {
      const wait = Math.min(body.retryAfter ?? 5, 30);
      console.log(`  rate limited, waiting ${wait}s…`);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    throw new Error(`${role} failed (${res.status}): ${body.error}`);
  }
  throw new Error(`${role}: still rate limited`);
}

async function main() {
  const preset = PRESETS.find((p) => p.label === "Birthday party")!;
  const d = new Date(Date.now() + preset.daysAhead * 86_400_000);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const input: EventInput = { ...preset.input, date };
  const brief = describeEvent(input, daysUntil(date));
  console.log(`\n== Event\n${brief}\n`);

  // 1. Mastermind
  const mm = await agent("mastermind", `EVENT BRIEF\n${brief}`);
  const steps = mm.data.steps as { id: string; section: string; title: string; instructions: string; dependsOn?: string[] }[];
  console.log(`== Mastermind (${mm.model}, ${mm.ms} ms)\n${mm.data.analysis}`);
  console.log(`Assumptions: ${(mm.data.assumptions as string[]).join(" | ")}`);
  steps.forEach((s) => console.log(`  ${s.id} [${s.section}] ${s.title}  dependsOn=${JSON.stringify(s.dependsOn ?? [])}`));

  // 2. One Workhorse step: the budget
  const budgetSteps = steps.filter((s) => s.section === "budget");
  const wh = await agent(
    "workhorse",
    `EVENT BRIEF\n${brief}\n\nYOUR STEPS FOR THE BUDGET SECTION\n${budgetSteps.map((s) => `${s.id}. ${s.title}: ${s.instructions}`).join("\n")}\n\nReturn JSON exactly in this shape:\n${BUDGET_FORMAT}`,
  );
  const lines = wh.data.lines as { category: string; amount: number; notes?: string }[];
  const reserve = Number(wh.data.reserve);
  const total = lines.reduce((n, l) => n + l.amount, 0) + reserve;
  console.log(`\n== Workhorse budget (${wh.model}, ${wh.ms} ms)`);
  lines.forEach((l) => console.log(`  ${l.category.padEnd(24)} ₹${l.amount}`));
  console.log(`  ${"Reserve".padEnd(24)} ₹${reserve}\n  Total planned ₹${total} of ₹${input.budget}`);

  // 3. Rule checks + Devil's Advocate on the budget-only draft
  const plan = {
    schedule: [],
    checklist: [],
    budget: {
      total: input.budget,
      currency: input.currency,
      reserve,
      lines: lines.map((l, i) => ({ id: `B${i + 1}`, category: l.category, amount: l.amount, notes: l.notes, percent: 0 })),
    },
  };
  const budgetRules = runRuleChecks(input, plan).filter((i) => i.section === "budget");
  console.log(`\n== Rule checks (budget): ${budgetRules.length ? budgetRules.map((i) => `[${i.severity}] ${i.problem}`).join("\n  ") : "passed"}`);

  const da = await agent(
    "devils_advocate",
    `EVENT BRIEF\n${brief}\n\nPLAN STEPS\n${steps.map((s) => `${s.id} [${s.section}] ${s.title}`).join("\n")}\n\nCURRENT PLAN\nSchedule: (not drafted yet)\nBudget (total ${input.budget}): ${JSON.stringify({ lines, reserve })}\nChecklist: (not drafted yet)\n\nRULE-CHECK PROBLEMS ALREADY FOUND (do not repeat)\n${budgetRules.map((i) => `- ${i.problem}`).join("\n") || "none"}\n\nReview round 1. Review ONLY the budget; the schedule and checklist are not drafted yet.`,
  );
  console.log(`\n== Devil's Advocate (${da.model}, ${da.ms} ms): ${da.data.verdict}\n${da.data.summary}`);
  for (const i of da.data.issues as { stepId?: string; severity: string; problem: string; fix: string }[]) {
    console.log(`  [${i.severity}] (${i.stepId ?? "?"}) ${i.problem}\n     fix: ${i.fix}`);
  }
  console.log("\nSmoke test passed.");
}

main().catch((e) => {
  console.error("\nSmoke test FAILED:", e.message);
  process.exit(1);
});
