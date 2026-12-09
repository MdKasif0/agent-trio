import type { FinalResult, Issue, RevisionEntry } from "@/lib/types";

const SEVERITY: Record<Issue["severity"], string> = {
  critical: "bg-red-500/15 text-red-300 ring-red-400/30",
  major: "bg-orange-400/15 text-orange-300 ring-orange-400/30",
  minor: "bg-slate-400/15 text-slate-300 ring-slate-400/30",
};

function Pill({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${className}`}>{children}</span>;
}

function ChangeRow({ ch }: { ch: RevisionEntry }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
      {ch.by === "system" && <Pill className="bg-sky-400/15 text-sky-300 ring-sky-400/30">Safety net</Pill>}
      <span className="font-medium text-slate-100">{ch.label}</span>
      <span className="text-rose-300 line-through decoration-rose-400/60">{ch.before}</span>
      <span aria-hidden="true" className="text-slate-500">→</span>
      <span className="sr-only">changed to</span>
      <span className="text-emerald-300">{ch.after}</span>
      {ch.note && <span className="text-xs text-slate-400">({ch.note})</span>}
    </li>
  );
}

/** Every issue the rules or the Devil's Advocate caught, what the Workhorse changed, and in which round. */
export default function RisksFixesView({ result }: { result: FinalResult }) {
  const { reviews, revisionLog, remainingIssues, verified, risks } = result;
  const caught = reviews.reduce((n, r) => n + r.issues.length, 0);
  const fixed = reviews.reduce((n, r) => n + r.issues.filter((i) => i.resolved).length, 0);
  const whatIfChanges = revisionLog.filter((c) => c.round === 0);

  return (
    <div className="space-y-5">
      <div
        role="status"
        className={`rounded-2xl border p-5 ${
          verified ? "border-emerald-400/30 bg-emerald-500/10" : "border-amber-400/30 bg-amber-500/10"
        }`}
      >
        <p className={`text-lg font-semibold ${verified ? "text-emerald-300" : "text-amber-300"}`}>
          {verified ? "Verified ✓" : "Needs attention"}
        </p>
        <p className="mt-1 text-sm text-slate-300">
          {verified
            ? "No critical issues remain and every rule check passes (budget adds up, no time clashes, deadlines are possible)."
            : `${remainingIssues.length} issue(s) are still open after ${result.rounds} review round(s). They are listed below — nothing is hidden.`}
        </p>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
          {[
            ["Issues caught", caught],
            ["Fixed", fixed],
            ["Changes made", revisionLog.length],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-black/20 p-3">
              <dt className="text-xs text-slate-400">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums text-slate-100">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {result.whatIf && whatIfChanges.length > 0 && (
        <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <h3 className="font-semibold text-slate-100">What-if adjustments</h3>
          <p className="mb-3 text-xs text-slate-400">Changes the Workhorse made for the new budget and guest count, before review.</p>
          <ul className="space-y-1.5">
            {whatIfChanges.map((ch, k) => (
              <ChangeRow key={k} ch={ch} />
            ))}
          </ul>
        </section>
      )}

      {reviews.map((r) => {
        const changes = revisionLog.filter((c) => c.round === r.round);
        return (
          <section key={r.round} className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-slate-100">Round {r.round}</h3>
              <Pill
                className={
                  r.verdict === "approve"
                    ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30"
                    : "bg-rose-500/15 text-rose-300 ring-rose-400/30"
                }
              >
                {r.verdict === "approve" ? "Approved" : "Sent back for fixes"}
              </Pill>
              <span className="text-xs text-slate-400">{r.issues.length} issue(s)</span>
            </div>
            {r.summary && <p className="mb-3 text-sm text-slate-400">{r.summary}</p>}

            {r.issues.length === 0 ? (
              <p className="text-sm text-emerald-300">No problems found in this round.</p>
            ) : (
              <ul className="space-y-3">
                {r.issues.map((i) => (
                  <li key={i.id} className="rounded-xl border border-white/10 bg-black/20 p-3">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <Pill className={SEVERITY[i.severity]}>{i.severity}</Pill>
                      <Pill className="bg-white/5 text-slate-300 ring-white/10">{i.source === "rule" ? "Rule check" : "Devil's Advocate"}</Pill>
                      <Pill className="bg-white/5 text-slate-300 ring-white/10">{i.section}</Pill>
                      {i.stepId && <Pill className="bg-white/5 text-slate-400 ring-white/10">step {i.stepId}</Pill>}
                      <span className={`ml-auto text-xs font-medium ${i.resolved ? "text-emerald-300" : "text-amber-300"}`}>
                        {i.resolved ? "✓ Fixed" : "Open"}
                      </span>
                    </div>
                    <p className="text-sm text-slate-100">{i.problem}</p>
                    <p className="mt-1 text-xs text-slate-400">Suggested fix: {i.fix}</p>
                  </li>
                ))}
              </ul>
            )}

            {changes.length > 0 && (
              <div className="mt-4 border-t border-white/10 pt-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-300">What the Workhorse changed</p>
                <ul className="space-y-1.5">
                  {changes.map((ch, k) => (
                    <ChangeRow key={k} ch={ch} />
                  ))}
                </ul>
              </div>
            )}
          </section>
        );
      })}

      {(remainingIssues.length > 0 || risks.length > 0) && (
        <section className="rounded-2xl border border-amber-400/30 bg-amber-400/5 p-5">
          <h3 className="mb-2 font-semibold text-amber-300">Remaining risks</h3>
          <ul className="list-inside list-disc space-y-1 text-sm text-slate-300">
            {remainingIssues.map((i) => (
              <li key={`r-${i.id}`}>
                <span className="font-medium">[{i.severity}]</span> {i.problem}
              </li>
            ))}
            {risks.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
