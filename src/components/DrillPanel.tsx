"use client";

import { useState } from "react";
import Icon from "@/components/Icons";
import { DRILLS, type Drill } from "@/lib/drills";
import type { EventInput } from "@/lib/types";

/** One-click disaster drills: something goes wrong, and the Trio re-plans the current plan live. */
export default function DrillPanel({
  input,
  disabled,
  onRun,
}: {
  input: EventInput;
  disabled: boolean;
  onRun: (drill: Drill) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <section aria-labelledby="drill-h" className="card drill-panel p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Stress test</p>
          <h2 id="drill-h" className="h2 mt-1">
            Disaster drills
          </h2>
          <p className="mt-1 max-w-lg text-[13.5px] text-ink-3">
            Throw a real-world problem at the plan. The Trio re-plans live in the war room and shows exactly what changed.
          </p>
        </div>
        <span className="chip chip-da">6 scenarios</span>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {DRILLS.map((d, i) => {
          const change = d.apply?.(input);
          const detail = change?.guests ? `${input.guests} → ${change.guests} guests` : change?.budget ? "−20% budget" : "Plan B needed";
          const running = picked === d.id && disabled;
          return (
            <button
              key={d.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                setPicked(d.id);
                onRun(d);
              }}
              data-cursor-tone="da"
              aria-label={`Run disaster drill: ${d.title}`}
              className={`drill-card group animate-enter ${running ? "is-running" : ""}`}
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <span className="drill-icon">
                <Icon name={d.icon} className="h-[18px] w-[18px]" />
              </span>
              <span className="mt-1 text-[14px] font-semibold leading-snug text-ink">{d.title}</span>
              <span className="font-mono text-[11px] tabular-nums text-ink-3">{running ? "Re-planning…" : detail}</span>
              <span className="drill-go" aria-hidden="true">
                Run →
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
