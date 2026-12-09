"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type KeyboardEvent } from "react";
import ThemeToggle from "@/components/ThemeToggle";
import ChecklistView from "@/components/plan/ChecklistView";
import ScheduleView from "@/components/plan/ScheduleView";
import { formatCount } from "@/lib/format";
import { nextTabIndex } from "@/lib/planState";
import { countdown, countdownLabel, decodeShare, sharedChecklist, sharedSchedule, type SharedPlan } from "@/lib/share";

const SHARED_TABS = [
  { id: "schedule", label: "Day-of schedule" },
  { id: "checklist", label: "Checklist" },
] as const;

type State = { status: "loading" } | { status: "missing" } | { status: "ok"; plan: SharedPlan };

/** Read-only, phone-friendly view of a plan packed into the link (#p=…). Nothing is fetched or stored. */
export default function SharedPlanView() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [tab, setTab] = useState<"schedule" | "checklist">("schedule");

  useEffect(() => {
    const read = () => {
      const code = new URLSearchParams(window.location.hash.slice(1)).get("p") ?? "";
      void decodeShare(code).then((plan) => setState(plan ? { status: "ok", plan } : { status: "missing" }));
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  return (
    <div className="relative min-h-screen">
      <div className="paper-grain" aria-hidden="true" />
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5 rounded-md">
            <span className="relative h-7 w-7 overflow-hidden rounded-[7px] shadow-card ring-1 ring-line">
              <Image src="/logo.png" alt="" width={28} height={28} className="h-full w-full object-cover" />
            </span>
            <span className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Agent Trio</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 pb-16 pt-6 outline-none">
        {state.status === "loading" && <div className="skeleton h-40" role="status" aria-label="Opening the shared plan" />}

        {state.status === "missing" && (
          <div className="card p-6 text-center">
            <p className="eyebrow">Shared plan</p>
            <h1 className="h2 mt-1">This link has no plan in it</h1>
            <p className="mt-2 text-[14px] text-ink-3">It may have been cut off when it was copied. Ask for the link again, or plan your own event.</p>
            <Link href="/" className="btn btn-primary mt-5 inline-flex">
              Plan an event with Agent Trio
            </Link>
          </div>
        )}

        {state.status === "ok" && <SharedPlanBody plan={state.plan} tab={tab} setTab={setTab} />}
      </main>
    </div>
  );
}

function SharedPlanBody({
  plan,
  tab,
  setTab,
}: {
  plan: SharedPlan;
  tab: "schedule" | "checklist";
  setTab: (t: "schedule" | "checklist") => void;
}) {
  // Arrow/Home/End move between the two tabs (WAI-ARIA tabs pattern).
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = nextTabIndex(e.key, SHARED_TABS.findIndex((t) => t.id === tab), SHARED_TABS.length);
    if (i < 0) return;
    e.preventDefault();
    setTab(SHARED_TABS[i].id);
    document.getElementById(`shared-tab-${SHARED_TABS[i].id}`)?.focus();
  };
  const items = sharedChecklist(plan);
  const c = countdown(plan.d, items);
  const big = c.daysLeft > 1 ? `${c.daysLeft}` : c.daysLeft === 1 ? "1" : c.daysLeft === 0 ? "Today" : "Done";
  return (
    <>
      <section className="card war-room animate-enter p-5 sm:p-6">
        <p className="eyebrow">Shared plan</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-[34px] leading-[1.05] tracking-[-0.01em] text-ink sm:text-[42px]">{plan.t}</h1>
            <p className="mt-2 font-mono text-[13px] tabular-nums text-ink-3">
              {plan.d}
              {plan.s ? ` · ${plan.s}–${plan.e}` : ""} · {formatCount(plan.g)} guests{plan.c ? ` · ${plan.c}` : ""}
            </p>
          </div>
          <div className="countdown-badge" role="img" aria-label={countdownLabel(c)}>
            <span className="countdown-num">{big}</span>
            <span className="countdown-unit">{c.daysLeft > 1 ? "days to go" : c.daysLeft === 1 ? "day to go" : c.daysLeft === 0 ? "event day" : "event over"}</span>
          </div>
        </div>
        <p className="mt-4 text-[13.5px] text-ink-2">{countdownLabel(c)}</p>
      </section>

      <div
        className="mt-5 tabs"
        role="tablist"
        aria-label="Plan sections"
      >
        {SHARED_TABS.map((t) => (
          <button
            key={t.id}
            id={`shared-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls="shared-panel"
            tabIndex={tab === t.id ? 0 : -1}
            className="tab"
            onClick={() => setTab(t.id)}
            onKeyDown={onTabKey}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id="shared-panel" role="tabpanel" aria-labelledby={`shared-tab-${tab}`} tabIndex={0} className="mt-4 rounded-xl">
        {tab === "schedule" ? <ScheduleView items={sharedSchedule(plan)} /> : <ChecklistView items={items} />}
      </div>

      <p className="mt-8 text-center text-[13px] text-ink-3">
        Planned by three AI agents that argue until it&apos;s right.{" "}
        <Link href="/" className="font-medium text-brand-accent underline-offset-4 hover:underline">
          Plan your own event →
        </Link>
      </p>
    </>
  );
}
