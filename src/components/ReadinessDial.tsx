"use client";

import { useEffect, useMemo, useState } from "react";
import { readiness } from "@/lib/readiness";
import type { FinalResult } from "@/lib/types";

const R = 52;
const C = 2 * Math.PI * R;
const ARC = 0.75; // 270° dial

function tone(score: number) {
  if (score >= 85) return { text: "text-ok", stroke: "var(--ok)", bar: "bg-ok" };
  if (score >= 70) return { text: "text-brand-accent", stroke: "var(--brand)", bar: "bg-brand" };
  if (score >= 50) return { text: "text-warn", stroke: "var(--warn)", bar: "bg-warn" };
  return { text: "text-bad", stroke: "var(--bad)", bar: "bg-bad" };
}

/** Animated 0-100 readiness dial with a four-part breakdown, computed in code from the plan. */
export default function ReadinessDial({ result }: { result: FinalResult }) {
  const r = useMemo(() => readiness(result), [result]);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      const id = requestAnimationFrame(() => setShown(r.score));
      return () => cancelAnimationFrame(id);
    }
    let raf = 0;
    const start = performance.now();
    const dur = 1100;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(r.score * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [r.score]);

  const t = tone(r.score);
  const filled = (shown / 100) * C * ARC;

  return (
    <section aria-label={`Plan readiness ${r.score} out of 100, ${r.grade}`} className="readiness mt-4 rounded-xl border border-line bg-raised p-4">
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <div className="relative h-[132px] w-[132px] shrink-0">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-[225deg]" aria-hidden="true">
            <circle cx="60" cy="60" r={R} fill="none" stroke="var(--line)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${C * ARC} ${C}`} />
            <circle
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke={t.stroke}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${filled} ${C}`}
              style={{ filter: `drop-shadow(0 0 6px color-mix(in srgb, ${t.stroke} 45%, transparent))` }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`font-mono text-[34px] font-semibold leading-none tabular-nums ${t.text}`}>{shown}</span>
            <span className="mt-1 text-[11px] uppercase tracking-[0.08em] text-ink-3">of 100</span>
          </div>
        </div>

        <div className="w-full min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="eyebrow">Readiness score</p>
            <span className={`chip ${r.score >= 85 ? "chip-ok" : r.score >= 50 ? "chip-warn" : "chip-bad"}`}>{r.grade}</span>
          </div>
          <ul className="mt-3 space-y-2.5">
            {r.parts.map((p, i) => {
              const pt = tone((p.score / p.max) * 100);
              return (
                <li key={p.key}>
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="font-medium text-ink">{p.label}</span>
                    <span className="font-mono tabular-nums text-ink-3">
                      {p.score}/{p.max}
                    </span>
                  </div>
                  <div
                    role="meter"
                    aria-label={p.label}
                    aria-valuemin={0}
                    aria-valuemax={p.max}
                    aria-valuenow={p.score}
                    aria-valuetext={`${p.score} of ${p.max}: ${p.note}`}
                    className="mt-1 h-1.5 overflow-hidden rounded-full bg-sunken"
                  >
                    <div
                      className={`readiness-bar h-full rounded-full ${pt.bar}`}
                      style={{ width: `${(p.score / p.max) * 100}%`, animationDelay: `${120 + i * 90}ms` }}
                    />
                  </div>
                  <p className="mt-0.5 text-[12px] text-ink-3">{p.note}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
