/**
 * A small confetti burst in the brand and agent colours, built from plain DOM nodes and CSS
 * (no canvas, no library). Does nothing when the visitor asks for reduced motion.
 */
const COLORS = ["var(--brand)", "var(--brand)", "var(--mm)", "var(--wh)", "var(--da)", "var(--ok)"];

export function confettiBurst(origin?: { x: number; y: number }, count = 70): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 3;
  const layer = document.createElement("div");
  layer.className = "confetti-layer";
  layer.setAttribute("aria-hidden", "true");

  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15; // mostly upward fan
    const speed = 160 + Math.random() * 260;
    const dx = Math.cos(angle) * speed;
    const dy = Math.sin(angle) * speed;
    const shape = i % 3;
    piece.className = `confetti-piece ${shape === 0 ? "is-dot" : shape === 1 ? "is-strip" : ""}`;
    piece.style.left = `${x}px`;
    piece.style.top = `${y}px`;
    piece.style.setProperty("--dx", `${dx.toFixed(0)}px`);
    piece.style.setProperty("--dy", `${dy.toFixed(0)}px`);
    piece.style.setProperty("--fall", `${(260 + Math.random() * 220).toFixed(0)}px`);
    piece.style.setProperty("--rot", `${(Math.random() * 720 - 360).toFixed(0)}deg`);
    piece.style.setProperty("--c", COLORS[i % COLORS.length]);
    piece.style.animationDelay = `${(Math.random() * 90).toFixed(0)}ms`;
    piece.style.animationDuration = `${(1500 + Math.random() * 700).toFixed(0)}ms`;
    layer.appendChild(piece);
  }
  document.body.appendChild(layer);
  window.setTimeout(() => layer.remove(), 2600);
}
