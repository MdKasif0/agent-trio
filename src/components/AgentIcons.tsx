import type { AgentName } from "@/lib/types";

/**
 * Task-based line icons for the three agents (24×24, 1.75 stroke, currentColor).
 * Mastermind: a plan graph (steps with dependencies) · Workhorse: building blocks ·
 * Devil's Advocate: a magnifier that finds the problem · System: a gear.
 */
export default function AgentIcon({ agent, className = "h-4 w-4" }: { agent: AgentName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {agent === "mastermind" ? (
        <>
          <circle cx="5.5" cy="5.5" r="2.5" />
          <circle cx="5.5" cy="18.5" r="2.5" />
          <circle cx="18.5" cy="12" r="2.5" />
          <path d="M8 5.5h2.5a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5H8" />
          <path d="M13 12h3" />
        </>
      ) : agent === "workhorse" ? (
        <>
          <rect x="3" y="13" width="8" height="7.5" rx="1.5" />
          <rect x="13" y="13" width="8" height="7.5" rx="1.5" />
          <rect x="8" y="3.5" width="8" height="7.5" rx="1.5" />
        </>
      ) : agent === "devils_advocate" ? (
        <>
          <circle cx="10.5" cy="10.5" r="6.75" />
          <path d="m15.5 15.5 5 5" />
          <path d="M10.5 7.25v3.75" />
          <path d="M10.5 13.9v.01" strokeWidth={2.4} />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2.75v2.5M12 18.75v2.5M2.75 12h2.5M18.75 12h2.5M5.46 5.46l1.77 1.77M16.77 16.77l1.77 1.77M5.46 18.54l1.77-1.77M16.77 7.23l1.77-1.77" />
        </>
      )}
    </svg>
  );
}
