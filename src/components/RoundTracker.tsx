import type { RoundInfo } from "@/lib/types";

type StepStatus = "completed" | "current" | "future" | "verified" | "done_with_risks";

interface StepItem {
  key: string;
  label: string;
  sublabel?: string;
  status: StepStatus;
}

function buildSteps(info: RoundInfo | null): StepItem[] {
  const maxRounds = info ? Math.max(1, Math.floor(info.maxRounds || 3)) : 3;

  if (!info) {
    return [
      { key: "draft", label: "Draft", status: "future" },
      ...Array.from({ length: maxRounds }, (_, idx) => ({
        key: `round-${idx + 1}`,
        label: `Round ${idx + 1}/${maxRounds}`,
        status: "future" as const,
      })),
      { key: "final", label: "Verified ✓", status: "future" },
    ];
  }

  const currentRound = Math.max(0, Math.min(Math.floor(info.round), maxRounds));
  const isTerminal = info.phase === "verified" || info.phase === "done_with_risks";
  const draftStep: StepItem = {
    key: "draft",
    label: "Draft",
    status: currentRound === 0 && !isTerminal ? "current" : "completed",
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
      if (info.phase === "fixing") sublabel = "fixing…";
    }

    return {
      key: `round-${roundNumber}`,
      label: `Round ${roundNumber}/${maxRounds}`,
      sublabel,
      status,
    };
  });

  const finalStep: StepItem = {
    key: "final",
    label: info.phase === "done_with_risks" ? "Done · open risks" : "Verified ✓",
    status: info.phase === "verified" || info.phase === "done_with_risks" ? info.phase : "future",
  };

  return [draftStep, ...roundSteps, finalStep];
}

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
      className="h-3 w-3"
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
      className="h-3 w-3"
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
    <section aria-label="Review progress">
      <ol className="flex items-start">
        {steps.map((step, index) => {
          const previousStep = index > 0 ? steps[index - 1] : null;
          const nextStep = index < steps.length - 1 ? steps[index + 1] : null;
          const isCurrent =
            step.status === "current" ||
            step.status === "verified" ||
            step.status === "done_with_risks";
          const leftFillClass =
            step.status === "verified" || previousStep?.status === "verified"
              ? "bg-ok"
              : step.status === "done_with_risks" || previousStep?.status === "done_with_risks"
                ? "bg-warn"
                : "bg-inverse";
          const rightFillClass =
            nextStep?.status === "verified" || step.status === "verified"
              ? "bg-ok"
              : nextStep?.status === "done_with_risks" || step.status === "done_with_risks"
                ? "bg-warn"
                : "bg-inverse";
          const leftConnectorFilled =
            previousStep?.status === "completed" ||
            previousStep?.status === "verified" ||
            previousStep?.status === "done_with_risks";
          const rightConnectorFilled =
            step.status === "completed" ||
            step.status === "verified" ||
            step.status === "done_with_risks";

          return (
            <li
              key={step.key}
              aria-current={isCurrent ? "step" : undefined}
              className="flex min-w-0 flex-1 flex-col items-center text-center"
            >
              <div className="flex w-full items-center">
                <div
                  className={`h-0.5 flex-1 ${index === 0 ? "bg-transparent" : "bg-sunken"}`}
                  aria-hidden="true"
                >
                  {index > 0 ? (
                    <span
                      className={`block h-full transition-[width] duration-700 ease-out ${
                        leftConnectorFilled ? `w-full ${leftFillClass}` : "w-0 bg-sunken"
                      }`}
                    />
                  ) : null}
                </div>
                <span
                  aria-hidden="true"
                  className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full ${
                    step.status === "completed"
                      ? "bg-inverse text-on-inverse"
                      : step.status === "current"
                        ? "border-2 border-ink bg-surface ring-2 ring-ink"
                        : step.status === "verified"
                          ? "bg-ok text-on-inverse"
                          : step.status === "done_with_risks"
                            ? "bg-warn text-on-inverse"
                            : "border-2 border-line-strong bg-surface text-ink-3"
                  }`}
                >
                  {step.status === "completed" || step.status === "verified" ? (
                    <CheckIcon />
                  ) : step.status === "done_with_risks" ? (
                    <WarningIcon />
                  ) : step.status === "current" ? (
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink" />
                  ) : null}
                </span>
                <div
                  className={`h-0.5 flex-1 ${
                    index === steps.length - 1 ? "bg-transparent" : "bg-sunken"
                  }`}
                  aria-hidden="true"
                >
                  {index < steps.length - 1 ? (
                    <span
                      className={`block h-full transition-[width] duration-700 ease-out ${
                        rightConnectorFilled ? `w-full ${rightFillClass}` : "w-0 bg-sunken"
                      }`}
                    />
                  ) : null}
                </div>
              </div>
              <div className="mt-2 px-0.5">
                <span
                  className={`block text-[12px] leading-snug ${
                    isCurrent ? "font-medium text-ink" : "text-ink-3"
                  }`}
                >
                  {step.label}
                </span>
                {step.sublabel ? (
                  <span className="mt-0.5 block text-[11px] text-ink-3">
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
