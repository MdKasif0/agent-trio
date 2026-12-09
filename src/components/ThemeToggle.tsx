"use client";

import { useSyncExternalStore } from "react";
import { INK_DURATION_MS, inkField, inkMaskSvg } from "@/lib/inkMask";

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

function applyTheme(t: Theme) {
  document.documentElement.setAttribute("data-theme", t);
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* private mode: theme still switches for this visit */
  }
}

type ViewTransitionDoc = Document & { startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> } };
let switching = false;

/** The reveal-time map as a PNG (alpha only), sized to the viewport's shape. Null where canvas is unavailable. */
function inkFieldPng(originX: number, originY: number): string | null {
  const w = 400;
  const h = Math.max(120, Math.round((w * window.innerHeight) / window.innerWidth));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const alpha = inkField({ width: w, height: h, originX, originY, aspect: window.innerWidth / window.innerHeight, seed: 1 + Math.floor(Math.random() * 9999) });
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < alpha.length; i++) img.data[i * 4 + 3] = alpha[i];
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

/**
 * Switches the theme with an ink splash: the new theme bleeds out of the button that was pressed
 * (View Transition + animated ink mask, see lib/inkMask.ts). Instant under reduced motion or in
 * browsers without View Transitions.
 */
function switchTheme(t: Theme, from: HTMLElement) {
  const doc = document as ViewTransitionDoc;
  const root = document.documentElement;
  if (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    typeof doc.startViewTransition !== "function" ||
    document.visibilityState !== "visible"
  ) {
    applyTheme(t);
    return;
  }
  const rect = from.getBoundingClientRect();
  const png = inkFieldPng((rect.left + rect.width / 2) / window.innerWidth, (rect.top + rect.height / 2) / window.innerHeight);
  if (!png) {
    applyTheme(t);
    return;
  }
  // A unique nonce makes each mask a fresh image, so its animation starts from the beginning.
  const svg = inkMaskSvg(png, window.innerWidth, window.innerHeight, INK_DURATION_MS, `${Date.now()}`);
  root.style.setProperty("--theme-ink-mask", `url("data:image/svg+xml;base64,${btoa(svg)}")`);
  root.classList.add("theme-ink");
  switching = true;
  const done = () => {
    root.classList.remove("theme-ink");
    root.style.removeProperty("--theme-ink-mask");
    switching = false;
  };
  try {
    const transition = doc.startViewTransition(() => applyTheme(t));
    // A skipped transition (tab hidden, another transition started) rejects `ready`; the theme still
    // switches in the update callback, so there is nothing to recover.
    transition.ready.catch(() => {});
    transition.finished.then(done, done);
  } catch {
    applyTheme(t);
    done();
  }
}

/** Segmented light / dark switch. The pre-paint script in layout.tsx sets the initial theme. */
export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);

  const set = (t: Theme, event: React.MouseEvent<HTMLButtonElement>) => {
    if (t === theme || switching) return;
    switchTheme(t, event.currentTarget);
  };

  const opt = (t: Theme, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      role="radio"
      aria-checked={theme === t}
      aria-label={label}
      title={label}
      onClick={(event) => set(t, event)}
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
