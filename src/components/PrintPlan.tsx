import type { FinalResult } from "@/lib/types";

const money = (n: number, c: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);

/** A plain, compact version of the plan that only appears when printing / saving as PDF. */
export default function PrintPlan({ result }: { result: FinalResult }) {
  const { input, plan } = result;
  const c = input.currency;
  return (
    <article className="print-plan hidden print:block">
      <h1>{input.eventType}</h1>
      <p className="meta">
        {input.date}
        {input.startTime ? ` · ${input.startTime}–${input.endTime}` : ""} · {input.guests} guests
        {input.city ? ` · ${input.city}` : ""} · Budget {money(input.budget, c)} ·{" "}
        {result.verified ? "Verified ✓" : `${result.remainingIssues.length} open risk(s)`}
      </p>

      <div className="cols">
        <section>
          <h2>Schedule</h2>
          <table>
            <tbody>
              {plan.schedule.map((s) => (
                <tr key={s.id}>
                  <td className="nowrap">
                    {s.start}–{s.end}
                  </td>
                  <td>
                    {s.title}
                    {s.owner ? <span className="muted"> · {s.owner}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2>Budget</h2>
          <table>
            <tbody>
              {plan.budget.lines.map((l) => (
                <tr key={l.id}>
                  <td>{l.category}</td>
                  <td className="num">{money(l.amount, c)}</td>
                </tr>
              ))}
              <tr>
                <td>Reserve / contingency</td>
                <td className="num">{money(plan.budget.reserve, c)}</td>
              </tr>
              <tr className="total">
                <td>Total planned</td>
                <td className="num">{money(plan.budget.lines.reduce((n, l) => n + l.amount, 0) + plan.budget.reserve, c)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section>
          <h2>Checklist</h2>
          <ul className="checks">
            {plan.checklist.map((t) => (
              <li key={t.id}>
                ☐ <b>{t.dueDaysBefore === 0 ? "Day" : `T-${t.dueDaysBefore}`}</b> {t.task}
              </li>
            ))}
          </ul>
          {(result.remainingIssues.length > 0 || result.risks.length > 0) && (
            <>
              <h2>Risks to watch</h2>
              <ul>
                {result.remainingIssues.map((i) => (
                  <li key={i.id}>{i.problem}</li>
                ))}
                {result.risks.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
      <p className="muted foot">Planned by Agent Trio — Mastermind, Workhorse and Devil&apos;s Advocate.</p>
    </article>
  );
}
