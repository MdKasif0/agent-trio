"use client";

import { useId, useState } from "react";
import type { EventInput } from "@/lib/types";

const inr = (n: number, c: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);

/** Sliders to re-run the Trio on the current plan with a different budget or guest count. */
export default function WhatIfPanel({
  input,
  disabled,
  onRun,
}: {
  input: EventInput;
  disabled: boolean;
  onRun: (change: { budget: number; guests: number }) => void;
}) {
  const [budgetPct, setBudgetPct] = useState(0);
  const [guestPct, setGuestPct] = useState(0);
  const id = useId();
  const budget = Math.round((input.budget * (100 + budgetPct)) / 100 / 100) * 100;
  const guests = Math.max(1, Math.round((input.guests * (100 + guestPct)) / 100));
  const unchanged = budget === input.budget && guests === input.guests;
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);

  return (
    <section aria-labelledby={`${id}-h`} className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <h2 id={`${id}-h`} className="text-lg font-semibold">
        What if…?
      </h2>
      <p className="mb-4 text-sm text-slate-400">
        Change the budget or guest count. Mastermind decides what has to change, Workhorse adjusts the current plan and
        Devil&apos;s Advocate re-checks it — no starting from scratch.
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-b`} className="flex justify-between text-sm font-medium">
            <span>Budget ({sign(budgetPct)}%)</span>
            <span className="tabular-nums text-violet-300">{inr(budget, input.currency)}</span>
          </label>
          <input
            id={`${id}-b`}
            type="range"
            min={-30}
            max={30}
            step={5}
            value={budgetPct}
            onChange={(e) => setBudgetPct(Number(e.target.value))}
            aria-valuetext={`${sign(budgetPct)} percent, ${inr(budget, input.currency)}`}
            className="mt-2 w-full accent-violet-400"
          />
          <div className="flex justify-between text-xs text-slate-500">
            <span>−30%</span>
            <span>+30%</span>
          </div>
        </div>
        <div>
          <label htmlFor={`${id}-g`} className="flex justify-between text-sm font-medium">
            <span>Guests ({sign(guestPct)}%)</span>
            <span className="tabular-nums text-amber-300">{guests.toLocaleString("en-IN")} guests</span>
          </label>
          <input
            id={`${id}-g`}
            type="range"
            min={-30}
            max={50}
            step={5}
            value={guestPct}
            onChange={(e) => setGuestPct(Number(e.target.value))}
            aria-valuetext={`${sign(guestPct)} percent, ${guests} guests`}
            className="mt-2 w-full accent-amber-400"
          />
          <div className="flex justify-between text-xs text-slate-500">
            <span>−30%</span>
            <span>+50%</span>
          </div>
        </div>
      </div>
      <button
        type="button"
        disabled={disabled || unchanged}
        onClick={() => onRun({ budget, guests })}
        className="mt-5 w-full rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
      >
        {unchanged ? "Move a slider to try a what-if" : "Re-run the Trio with these numbers"}
      </button>
    </section>
  );
}
