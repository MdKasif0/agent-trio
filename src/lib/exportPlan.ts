import type { FinalResult } from "./types";

const money = (n: number, c: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);

/** Plain Markdown version of the final plan, for copy/paste into docs or WhatsApp. */
export function planToMarkdown(r: FinalResult): string {
  const { input, plan } = r;
  const c = plan.budget.currency;
  const allocated = plan.budget.lines.reduce((s, l) => s + l.amount, 0);
  const lines: string[] = [
    `# ${input.eventType} — ${input.date}`,
    `${input.guests} guests · Budget ${money(input.budget, c)}${input.city ? ` · ${input.city}` : ""}`,
    `Status: ${r.status === "approved" ? "Checked & approved" : "Approved with warnings"} by the Devil's Advocate after ${r.rounds} review round(s)`,
    "",
    "## Schedule",
    ...plan.schedule.map((s) => `- **${s.start}–${s.end}** ${s.title}${s.owner ? ` _(${s.owner})_` : ""}${s.description ? ` — ${s.description}` : ""}`),
    "",
    "## Budget",
    "| Category | Amount | % |",
    "|---|---:|---:|",
    ...plan.budget.lines.map((l) => `| ${l.category} | ${money(l.amount, c)} | ${l.percent}% |`),
    `| Reserve | ${money(plan.budget.reserve, c)} | ${((plan.budget.reserve / input.budget) * 100).toFixed(1)}% |`,
    `| **Total planned** | **${money(allocated + plan.budget.reserve, c)}** | of ${money(input.budget, c)} |`,
    "",
    "## Checklist",
    ...plan.checklist.map(
      (t) => `- [ ] ${t.task} — ${t.dueDaysBefore === 0 ? "event day" : `${t.dueDaysBefore} days before (${t.dueDate})`} · ${t.priority}${t.owner ? ` · ${t.owner}` : ""}`,
    ),
  ];
  if (r.risks.length) lines.push("", "## Risks to watch", ...r.risks.map((x) => `- ${x}`));
  return lines.join("\n");
}
