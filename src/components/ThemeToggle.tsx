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

  const set = (t: Theme, event: React.MouseEvent<HTMLButtonElement>) => {
    if (t === theme) return;
    if (document.querySelector(".theme-ink-wipe")) return;
    const root = document.documentElement;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.setAttribute("data-theme", t);
      try {
        localStorage.setItem(KEY, t);
      } catch {
        /* private mode: theme still switches for this visit */
      }
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const cornerDistance = Math.max(
      Math.hypot(x, y),
      Math.hypot(window.innerWidth - x, y),
      Math.hypot(x, window.innerHeight - y),
      Math.hypot(window.innerWidth - x, window.innerHeight - y),
    );
    const duration = 760;

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "theme-ink-wipe");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    svg.setAttribute("viewBox", `0 0 ${window.innerWidth} ${window.innerHeight}`);

    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    const filter = document.createElementNS("http://www.w3.org/2000/svg", "filter");
    filter.setAttribute("id", "theme-ink-distortion");
    filter.setAttribute("x", "-20%");
    filter.setAttribute("y", "-20%");
    filter.setAttribute("width", "140%");
    filter.setAttribute("height", "140%");
    const turbulence = document.createElementNS("http://www.w3.org/2000/svg", "feTurbulence");
    turbulence.setAttribute("type", "fractalNoise");
    turbulence.setAttribute("baseFrequency", "0.012 0.018");
    turbulence.setAttribute("numOctaves", "2");
    turbulence.setAttribute("seed", t === "dark" ? "13" : "29");
    const displacement = document.createElementNS("http://www.w3.org/2000/svg", "feDisplacementMap");
    displacement.setAttribute("in", "SourceGraphic");
    displacement.setAttribute("scale", "38");
    filter.append(turbulence, displacement);

    const mask = document.createElementNS("http://www.w3.org/2000/svg", "mask");
    mask.setAttribute("id", "theme-ink-mask");
    mask.setAttribute("maskUnits", "userSpaceOnUse");
    mask.setAttribute("x", "0");
    mask.setAttribute("y", "0");
    mask.setAttribute("width", String(window.innerWidth));
    mask.setAttribute("height", String(window.innerHeight));
    const maskBase = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    maskBase.setAttribute("width", "100%");
    maskBase.setAttribute("height", "100%");
    maskBase.setAttribute("fill", "black");

    const ink = document.createElementNS("http://www.w3.org/2000/svg", "g");
    ink.setAttribute("filter", "url(#theme-ink-distortion)");
    const main = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    main.setAttribute("cx", String(x));
    main.setAttribute("cy", String(y));
    main.setAttribute("r", "0");
    main.setAttribute("fill", "white");
    ink.append(main);

    const directions = [
      [0.34, -0.72, 14],
      [0.74, -0.28, 11],
      [0.58, 0.66, 9],
      [-0.62, -0.38, 12],
      [-0.78, 0.48, 8],
      [0.06, 0.82, 7],
      [-0.28, 0.78, 10],
    ];
    const satellites: SVGCircleElement[] = [];
    for (const [dx, dy, size] of directions) {
      const satellite = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      satellite.setAttribute("cx", String(x + dx * cornerDistance * 0.14));
      satellite.setAttribute("cy", String(y + dy * cornerDistance * 0.14));
      satellite.setAttribute("r", "0");
      satellite.setAttribute("fill", "white");
      satellite.dataset.size = String(size);
      satellites.push(satellite);
      ink.append(satellite);
    }
    mask.append(maskBase, ink);
    defs.append(filter, mask);

    const wash = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    wash.setAttribute("width", "100%");
    wash.setAttribute("height", "100%");
    wash.setAttribute("fill", t === "dark" ? "#0d0d0b" : "#f7f5f0");
    wash.setAttribute("mask", "url(#theme-ink-mask)");
    svg.append(defs, wash);
    document.body.append(svg);

    const ease = (p: number) => 1 - Math.pow(1 - p, 4);
    let started: number | null = null;
    let complete = false;

    const frame = (now: number) => {
      if (started === null) started = now;
      const elapsed = Math.min((now - started) / duration, 1);
      const p = ease(elapsed);
      main.setAttribute("r", String(cornerDistance * p));
      satellites.forEach((satellite, index) => {
        const satelliteStart = index % 3 === 0 ? 0.1 : 0.18 + (index % 4) * 0.035;
        const satelliteP = elapsed <= satelliteStart ? 0 : ease((elapsed - satelliteStart) / (1 - satelliteStart));
        satellite.setAttribute("r", String(Number(satellite.dataset.size) * 1.8 * satelliteP));
      });

      if (elapsed < 1) {
        requestAnimationFrame(frame);
      } else if (!complete) {
        complete = true;
        root.setAttribute("data-theme", t);
        try {
          localStorage.setItem(KEY, t);
        } catch {
          /* private mode: theme still switches for this visit */
        }
        svg.remove();
      }
    };
    requestAnimationFrame(frame);

    root.classList.add("theme-switching");
    window.setTimeout(() => root.classList.remove("theme-switching"), duration);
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
