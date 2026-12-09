"use client";

import { useState } from "react";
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
      <p className="eyebrow">Stress test</p>
      <h2 id="drill-h" className="h2 mt-1">
        Disaster drills
      </h2>
      <p className="mt-1 max-w-lg text-[13.5px] text-ink-3">
        Throw a real-world problem at the plan. The Trio re-plans live in the war room and shows exactly what changed.
      </p>
      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {DRILLS.map((d) => {
          const change = d.apply?.(input);
          const detail = change?.guests ? `${input.guests} → ${change.guests} guests` : change?.budget ? "−20% budget" : null;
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
              className={`drill-card group ${picked === d.id && disabled ? "is-running" : ""}`}
            >
              <span className="drill-emoji" aria-hidden="true">
                {d.emoji}
              </span>
              <span className="text-[14px] font-semibold text-ink">{d.title}</span>
              {detail ? <span className="font-mono text-[11px] tabular-nums text-ink-3">{detail}</span> : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}
