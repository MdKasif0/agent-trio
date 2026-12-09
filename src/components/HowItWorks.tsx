import { Fragment, type ReactNode } from "react";

type SvgIconProps = {
  className?: string;
  children: ReactNode;
};

type AgentCard = {
  id: "mastermind" | "workhorse" | "devils_advocate";
  step: string;
  role: string;
  initials: string;
  name: string;
  description: string;
  accentTextClass: string;
  badgeClass: string;
  icon: ReactNode;
};

function SvgIcon({ className, children }: SvgIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

const AGENTS: readonly AgentCard[] = [
  {
    id: "mastermind",
    step: "01",
    role: "Lead planner",
    initials: "MM",
    name: "Mastermind",
    description:
      "Breaks your event into 6-9 concrete steps across schedule, budget and checklist, with hard numbers and constraints.",
    accentTextClass: "text-violet-400",
    badgeClass: "border-violet-400/30 bg-violet-400/10 text-violet-400",
    icon: (
      <>
        <path d="M9 6h11" />
        <path d="M9 12h11" />
        <path d="M9 18h11" />
        <circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" />
        <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
        <circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none" />
      </>
    ),
  },
  {
    id: "workhorse",
    step: "02",
    role: "Executor",
    initials: "WH",
    name: "Workhorse",
    description:
      "Builds the budget and schedule in parallel, then a checklist that prepares everything they rely on.",
    accentTextClass: "text-amber-400",
    badgeClass: "border-amber-400/30 bg-amber-400/10 text-amber-400",
    icon: <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z" />,
  },
  {
    id: "devils_advocate",
    step: "03",
    role: "Auditor",
    initials: "DA",
    name: "Devil's Advocate",
    description:
      "Runs code checks (overspend, time clashes, impossible deadlines, food per guest) plus a practical AI review, and sends work back until it passes.",
    accentTextClass: "text-rose-400",
    badgeClass: "border-rose-400/30 bg-rose-400/10 text-rose-400",
    icon: (
      <>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </>
    ),
  },
];

/** Static overview of the three-agent planning and revision workflow shown on the home page. */
export default function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works-heading" className="no-print mt-10">
      <div className="mb-6">
        <h2
          id="how-it-works-heading"
          className="text-xl font-semibold tracking-tight text-slate-100"
        >
          How the Agent Trio works
        </h2>
        <p className="mt-1.5 text-sm text-slate-400">
          A single AI drafts fast but misses its own mistakes. Three agents with different jobs catch them.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-stretch lg:gap-3">
        {AGENTS.map((agent, index) => (
          <Fragment key={agent.id}>
            <article className="flex flex-col rounded-2xl border border-white/10 bg-white/5 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-xs font-bold tracking-wide ${agent.badgeClass}`}
                  >
                    {agent.initials}
                  </span>
                  <div>
                    <p
                      className={`font-mono text-[11px] font-medium uppercase tracking-wider ${agent.accentTextClass}`}
                    >
                      {`${agent.step} · ${agent.role}`}
                    </p>
                    <h3 className="text-base font-semibold text-slate-100">{agent.name}</h3>
                  </div>
                </div>
                <SvgIcon className={`mt-0.5 h-5 w-5 shrink-0 opacity-80 ${agent.accentTextClass}`}>
                  {agent.icon}
                </SvgIcon>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-400">{agent.description}</p>
            </article>

            {index < AGENTS.length - 1 ? (
              <div
                aria-hidden="true"
                className="hidden lg:flex lg:items-center lg:justify-center"
              >
                <SvgIcon className="h-5 w-5 text-slate-400">
                  <path d="M5 12h14" />
                  <path d="m13 6 6 6-6 6" />
                </SvgIcon>
              </div>
            ) : null}
          </Fragment>
        ))}
      </div>

      <div className="mt-4 flex items-start gap-3 rounded-xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 sm:items-center">
        <SvgIcon className="mt-0.5 h-4 w-4 shrink-0 text-rose-400 sm:mt-0">
          <path d="M4 11V9a4 4 0 0 1 4-4h12" />
          <path d="m17 2 3 3-3 3" />
          <path d="M20 13v2a4 4 0 0 1-4 4H4" />
          <path d="m7 22-3-3 3-3" />
        </SvgIcon>
        <p className="text-sm text-slate-100">
          <span className="font-medium text-rose-300">Up to 2 revision rounds.</span>{" "}
          <span className="text-slate-300">
            Every issue it finds is shown in the final report, with what was fixed.
          </span>
        </p>
      </div>
    </section>
  );
}
