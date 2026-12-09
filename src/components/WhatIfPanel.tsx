"use client";

import { useId, useState } from "react";
import { formatCount, formatMoney } from "@/lib/format";
import type { EventInput } from "@/lib/types";

const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "±0");

function Slider({
  id,
  label,
  min,
  max,
  value,
  onChange,
  display,
  textTone,
  bgTone,
  valueText,
}: {
  id: string;
  label: string;
  min: number;
  max: number;
  value: number;
  onChange: (v: number) => void;
  display: string;
  textTone: string;
  bgTone: string;
  valueText: string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  const zero = ((0 - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="label">
          {label}
        </label>
        <span className={`font-mono text-[12px] tabular-nums transition-colors ${value === 0 ? "text-ink-4" : textTone}`}>{sign(value)}%</span>
      </div>
      <p className="mt-1 font-mono text-[22px] font-medium tabular-nums tracking-[-0.01em] text-ink">{display}</p>
      <div className="relative mt-3 h-6">
        {/* track + fill from the zero point */}
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-sunken ring-1 ring-line ring-inset" />
        <div
          className={`absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full transition-[left,width] duration-150 ${bgTone}`}
          style={{ left: `${Math.min(pct, zero)}%`, width: `${Math.abs(pct - zero)}%` }}
        />
        <div className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-line-strong" style={{ left: `${zero}%` }} aria-hidden="true" />
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={5}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          onDoubleClick={() => onChange(0)}
          aria-valuetext={valueText}
          className="peer absolute inset-0 w-full cursor-pointer appearance-none bg-transparent [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-ink [&::-moz-range-thumb]:bg-surface [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-ink [&::-webkit-slider-thumb]:bg-surface [&::-webkit-slider-thumb]:shadow-card [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-150 hover:[&::-webkit-slider-thumb]:scale-110 active:[&::-webkit-slider-thumb]:scale-95"
        />
      </div>
      <div className="mt-1 flex justify-between font-mono text-[11px] tabular-nums text-ink-4">
        <span>{sign(min)}%</span>
        <span>{sign(max)}%</span>
      </div>
    </div>
  );
}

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
  const perGuest = budget / guests;

  return (
    <section aria-labelledby={`${id}-h`} className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Explore</p>
          <h2 id={`${id}-h`} className="h2 mt-1">
            What if…?
          </h2>
          <p className="mt-1 max-w-lg text-[13.5px] text-ink-3">
            Change the numbers. Mastermind decides what has to change, Workhorse adjusts this plan and the Devil&apos;s Advocate
            re-checks it — no starting from scratch.
          </p>
        </div>
        {!unchanged && (
          <button
            type="button"
            onClick={() => {
              setBudgetPct(0);
              setGuestPct(0);
            }}
            className="btn btn-ghost btn-sm animate-pop"
          >
            Reset
          </button>
        )}
      </div>

      <div className="mt-5 grid gap-6 sm:grid-cols-2">
        <Slider
          id={`${id}-b`}
          label="Budget"
          min={-30}
          max={30}
          value={budgetPct}
          onChange={setBudgetPct}
          display={formatMoney(budget, input.currency)}
          textTone="text-mm"
          bgTone="bg-mm"
          valueText={`${sign(budgetPct)} percent, ${formatMoney(budget, input.currency)}`}
        />
        <Slider
          id={`${id}-g`}
          label="Guests"
          min={-30}
          max={50}
          value={guestPct}
          onChange={setGuestPct}
          display={`${formatCount(guests)} guests`}
          textTone="text-wh"
          bgTone="bg-wh"
          valueText={`${sign(guestPct)} percent, ${guests} guests`}
        />
      </div>

      <div className="mt-6 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-ink-3">
          <span className="font-mono tabular-nums text-ink-2">{formatMoney(perGuest, input.currency)}</span> per guest
          {!unchanged && (
            <span className="animate-enter">
              {" "}
              (was <span className="font-mono tabular-nums">{formatMoney(input.budget / input.guests, input.currency)}</span>)
            </span>
          )}
        </p>
        <button type="button" disabled={disabled || unchanged} onClick={() => onRun({ budget, guests })} className="btn btn-primary">
          {disabled ? <span className="spinner" aria-hidden="true" /> : null}
          {unchanged ? "Move a slider to try a what-if" : "Re-run the Trio with these numbers"}
        </button>
      </div>
    </section>
  );
}
