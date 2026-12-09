import type { RoundInfo } from "@/lib/types";

type StepStatus = "completed" | "current" | "future" | "verified" | "done_with_risks";

interface StepItem {
  key: string;
  label: string;
  sublabel?: string;
  status: StepStatus;
  numberLabel: string;
}

function buildSteps(info: RoundInfo | null): StepItem[] {
  const maxRounds = info ? Math.max(1, Math.floor(info.maxRounds || 3)) : 3;

  if (!info) {
    return [
      { key: "draft", label: "Draft", status: "future", numberLabel: "1" },
      ...Array.from({ length: maxRounds }, (_, idx) => ({
        key: `round-${idx + 1}`,
        label: `Round ${idx + 1}/${maxRounds}`,
        status: "future" as const,
        numberLabel: String(idx + 2),
      })),
      {
        key: "final",
        label: "Verified ✓",
        status: "future",
        numberLabel: String(maxRounds + 2),
      },
    ];
  }

  const currentRound = Math.max(0, Math.min(Math.floor(info.round), maxRounds));
  const isTerminal = info.phase === "verified" || info.phase === "done_with_risks";

  const draftStep: StepItem = {
    key: "draft",
    label: "Draft",
    status: currentRound === 0 && !isTerminal ? "current" : "completed",
    numberLabel: "1",
  };

  const roundSteps: StepItem[] = Array.from({ length: maxRounds }, (_, idx) => {
    const roundNumber = idx + 1;
    let status: StepStatus = "future";
    let sublabel: string | undefined;

    if (isTerminal) {
      status = roundNumber <= currentRound ? "completed" : "future";
    } else if (roundNumber < currentRound) {
      status = "completed";
    } else if (roundNumber === currentRound) {
      status = "current";
      if (info.phase === "fixing") {
        sublabel = "fixing…";
      }
    }

    return {
      key: `round-${roundNumber}`,
      label: `Round ${roundNumber}/${maxRounds}`,
      sublabel,
      status,
      numberLabel: String(roundNumber + 1),
    };
  });

  const finalStep: StepItem = {
    key: "final",
    label: info.phase === "done_with_risks" ? "Done · open risks" : "Verified ✓",
    status: isTerminal ? info.phase : "future",
    numberLabel: String(maxRounds + 2),
  };

  return [draftStep, ...roundSteps, finalStep];
}

function getEdgeClass(left: StepItem, right: StepItem): string {
  if (left.status === "completed") {
    if (right.status === "verified") return "bg-emerald-400/60";
    if (right.status === "done_with_risks") return "bg-amber-400/60";
    if (right.status !== "future") return "bg-violet-400/70";
  }
  return "bg-white/10";
}

const NODE_STYLES: Record<StepStatus, string> = {
  completed: "border-violet-400 bg-violet-500 text-white",
  current:
    "border-2 border-violet-400 bg-violet-500/20 text-violet-200 ring-4 ring-violet-400/20 motion-safe:animate-pulse",
  future: "border-white/20 bg-slate-950/60 text-slate-400",
  verified:
    "border-emerald-400 bg-emerald-500 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.35)]",
  done_with_risks:
    "border-amber-400 bg-amber-500 text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.35)]",
};

const LABEL_STYLES: Record<StepStatus, string> = {
  completed: "text-slate-100",
  current: "text-violet-300",
  future: "text-slate-400",
  verified: "text-emerald-300",
  done_with_risks: "text-amber-300",
};

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-3.5 w-3.5"
    >
      <path d="M3.5 8.5 6.5 11.5 12.5 5" />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-3.5 w-3.5"
    >
      <path d="M8 4.5v4" />
      <path d="M8 11.5h.01" />
    </svg>
  );
}

/** Horizontal review-loop progress stepper for Draft, review rounds, and final status. */
export default function RoundTracker({ info }: { info: RoundInfo | null }) {
  const steps = buildSteps(info);

  return (
    <section
      aria-label="Review progress"
      className="rounded-2xl border border-white/10 bg-white/5 p-5 text-slate-100"
    >
      <ol className="flex items-start overflow-x-auto pb-1">
        {steps.map((step, index) => {
          const prevStep = index > 0 ? steps[index - 1] : null;
          const nextStep = index < steps.length - 1 ? steps[index + 1] : null;
          const isCurrent =
            step.status === "current" ||
            step.status === "verified" ||
            step.status === "done_with_risks";

          const leftLineClass = prevStep ? getEdgeClass(prevStep, step) : "bg-transparent";
          const rightLineClass = nextStep ? getEdgeClass(step, nextStep) : "bg-transparent";

          return (
            <li
              key={step.key}
              aria-current={isCurrent ? "step" : undefined}
              className="flex min-w-[66px] flex-1 flex-col items-center text-center"
            >
              <div className="flex w-full items-center">
                <div className={`h-0.5 flex-1 ${leftLineClass}`} aria-hidden="true" />
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${NODE_STYLES[step.status]}`}
                >
                  {step.status === "completed" || step.status === "verified" ? (
                    <CheckIcon />
                  ) : step.status === "done_with_risks" ? (
                    <WarningIcon />
                  ) : step.status === "current" ? (
                    <span className="h-2 w-2 rounded-full bg-violet-300" />
                  ) : (
                    step.numberLabel
                  )}
                </span>
                <div className={`h-0.5 flex-1 ${rightLineClass}`} aria-hidden="true" />
              </div>

              <div className="mt-2 px-1">
                <span
                  className={`block text-xs font-medium leading-snug ${LABEL_STYLES[step.status]}`}
                >
                  {step.label}
                </span>
                {step.sublabel ? (
                  <span className="mt-0.5 block text-[11px] font-normal text-amber-300">
                    <span className="sr-only"> — </span>
                    {step.sublabel}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
