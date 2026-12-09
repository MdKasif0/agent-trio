import type { Issue, ReviewResult } from "@/lib/types";

const VERDICT_STYLES: Record<
  ReviewResult["verdict"],
  { label: string; className: string }
> = {
  approve: {
    label: "Approve",
    className: "border-emerald-400/30 bg-emerald-400/15 text-emerald-300",
  },
  revise: {
    label: "Revise",
    className: "border-rose-400/30 bg-rose-400/15 text-rose-300",
  },
};

const SEVERITY_STYLES: Record<
  Issue["severity"],
  { label: string; className: string }
> = {
  critical: {
    label: "Critical",
    className: "border-red-400/30 bg-red-400/15 text-red-300",
  },
  major: {
    label: "Major",
    className: "border-orange-400/30 bg-orange-400/15 text-orange-300",
  },
  minor: {
    label: "Minor",
    className: "border-slate-400/30 bg-slate-400/15 text-slate-300",
  },
};

const SECTION_LABELS: Record<Issue["section"], string> = {
  schedule: "Schedule",
  budget: "Budget",
  checklist: "Checklist",
};

const SOURCE_STYLES: Record<
  Issue["source"],
  { label: string; className: string }
> = {
  rule: {
    label: "Rule check",
    className: "border-amber-400/25 bg-amber-400/10 text-amber-300",
  },
  ai: {
    label: "AI review",
    className: "border-violet-400/25 bg-violet-400/10 text-violet-300",
  },
};

/** Displays Devil's Advocate review rounds, verdicts, detected issues, and suggested fixes. */
export default function IssuesView({ reviews }: { reviews: ReviewResult[] }) {
  const sortedReviews = [...reviews].sort((a, b) => a.round - b.round);
  const totalIssues = sortedReviews.reduce((sum, r) => sum + r.issues.length, 0);

  return (
    <section aria-labelledby="issues-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 p-5">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" aria-hidden="true" />
          <h2 id="issues-heading" className="text-lg font-semibold text-slate-100">
            {"What the Devil's Advocate caught"}
          </h2>
        </div>

        {sortedReviews.length > 0 ? (
          <span className="font-mono text-xs tabular-nums text-slate-400">
            {`${sortedReviews.length} ${sortedReviews.length === 1 ? "round" : "rounds"} · ${totalIssues} ${totalIssues === 1 ? "issue" : "issues"}`}
          </span>
        ) : null}
      </div>

      {sortedReviews.length === 0 ? (
        <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-5 text-sm font-medium text-emerald-300">
          No issues found — plan approved on first review.
        </div>
      ) : (
        <div className="space-y-4">
          {sortedReviews.map((review, roundIndex) => {
            const verdict = VERDICT_STYLES[review.verdict];
            return (
              <article
                key={`round-${review.round}-${roundIndex}`}
                className="rounded-2xl border border-white/10 bg-white/5 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-100">
                    {`Round ${review.round}`}
                  </h3>
                  <span
                    className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${verdict.className}`}
                  >
                    {verdict.label}
                  </span>
                </div>

                {review.summary ? (
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {review.summary}
                  </p>
                ) : null}

                {review.issues.length === 0 ? (
                  <p className="mt-4 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-sm font-medium text-emerald-300">
                    {review.round === 1 && review.verdict === "approve"
                      ? "No issues found — plan approved on first review."
                      : "No issues found in this round."}
                  </p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {review.issues.map((issue, issueIndex) => {
                      const severity = SEVERITY_STYLES[issue.severity];
                      const source = SOURCE_STYLES[issue.source];
                      const sectionLabel = SECTION_LABELS[issue.section];

                      return (
                        <li
                          key={`${issue.id}-${issueIndex}`}
                          className={`rounded-xl border p-4 ${
                            issue.resolved
                              ? "border-emerald-400/20 bg-emerald-400/[0.03]"
                              : "border-white/10 bg-white/[0.03]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${severity.className}`}
                            >
                              {severity.label}
                            </span>

                            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                              {sectionLabel}
                            </span>

                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${source.className}`}
                            >
                              {source.label}
                            </span>

                            {issue.resolved ? (
                              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                                Fixed
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-3 flex flex-col gap-2 text-sm sm:flex-row sm:items-start sm:gap-3">
                            <p
                              className={`sm:flex-1 ${
                                issue.resolved
                                  ? "text-slate-400 line-through"
                                  : "font-medium text-slate-100"
                              }`}
                            >
                              {issue.problem}
                            </p>

                            <div className="flex items-start gap-2 sm:flex-1 sm:gap-3">
                              <span
                                className="shrink-0 font-mono text-amber-400"
                                aria-hidden="true"
                              >
                                →
                              </span>
                              <p className="text-slate-300">
                                <span className="sr-only">Suggested fix: </span>
                                {issue.fix}
                              </p>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
