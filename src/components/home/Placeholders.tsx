import type { ReactNode } from "react";

/** Shimmering stand-in while the Workhorse drafts a section. */
export function SectionSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={`${label} is being drafted`} className="card space-y-3 p-5 sm:p-6">
      <div className="flex items-center gap-2 text-[13px] text-ink-3">
        <span className="live-dot bg-wh" aria-hidden="true" /> Workhorse is drafting the {label.toLowerCase()}…
      </div>
      {[0, 1, 2, 3].map((k) => (
        <div key={k} className="skeleton h-14" style={{ animationDelay: `${k * 120}ms` }} aria-hidden="true" />
      ))}
    </div>
  );
}

/** Quiet message for a tab with nothing to show. */
export function EmptyPanel({ children }: { children: ReactNode }) {
  return <div className="card p-6 text-center text-[14px] text-ink-3">{children}</div>;
}
