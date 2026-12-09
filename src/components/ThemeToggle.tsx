"use client";

import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";
const KEY = "agent-trio:theme";

function read(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}

/** Segmented light / dark switch. The pre-paint script in layout.tsx sets the initial theme. */
export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);

  const set = (t: Theme) => {
    if (t === theme) return;
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.setAttribute("data-theme", t);
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* private mode: theme still switches for this visit */
    }
    window.setTimeout(() => root.classList.remove("theme-switching"), 260);
  };

  const opt = (t: Theme, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      role="radio"
      aria-checked={theme === t}
      aria-label={label}
      title={label}
      onClick={() => set(t)}
      className={`grid h-7 w-7 place-items-center rounded-[7px] transition-[background-color,color,box-shadow] duration-200 ease-out ${
        theme === t ? "bg-surface text-ink shadow-card" : "text-ink-3 hover:text-ink"
      }`}
    >
      {icon}
    </button>
  );

  return (
    <div role="radiogroup" aria-label="Colour theme" className="inline-flex gap-0.5 rounded-[10px] bg-sunken p-[3px] ring-1 ring-line ring-inset">
      {opt(
        "light",
        "Light theme",
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>,
      )}
      {opt(
        "dark",
        "Dark theme",
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        </svg>,
      )}
    </div>
  );
}
