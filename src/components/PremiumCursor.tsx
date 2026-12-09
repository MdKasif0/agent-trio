"use client";

import { useEffect, useRef } from "react";

type CursorState = "hidden" | "idle" | "interactive" | "pressed";
type CursorTone = "default" | "mm" | "wh" | "da" | "ok";

const INTERACTIVE_SELECTOR =
  'a, button, summary, [role="tab"], [role="radio"], [role="button"], input[type="range"], label:has(input[type="checkbox"])';
const TEXT_INPUT_SELECTOR =
  'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]';

function resolveTone(target: Element): CursorTone {
  const match = target.closest(".chip-mm, .chip-wh, .chip-da, .chip-ok, [data-cursor-tone]");
  if (!match) return "default";
  const explicit = match.getAttribute("data-cursor-tone");
  if (explicit === "mm" || explicit === "wh" || explicit === "da" || explicit === "ok") return explicit;
  if (match.classList.contains("chip-mm")) return "mm";
  if (match.classList.contains("chip-wh")) return "wh";
  if (match.classList.contains("chip-da")) return "da";
  if (match.classList.contains("chip-ok")) return "ok";
  return "default";
}

/**
 * Ambient Paper & Ink pointer ring that trails fine-pointer movement on the GPU compositor.
 * Leaves the native OS cursor intact, sleeps when idle, hides over text inputs, and disables
 * automatically on touch devices or when `prefers-reduced-motion: reduce` is active.
 */
export default function PremiumCursor() {
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ring = ringRef.current;
    if (!ring || typeof window === "undefined" || typeof window.matchMedia !== "function") return;

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let active = false;
    let rafId = 0;
    let lastTime = 0;
    let hasMoved = false;
    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let currentState: CursorState = "hidden";
    let currentTone: CursorTone = "default";
    let isPressed = false;
    let activeCard: HTMLElement | null = null;

    const setRingState = (next: CursorState) => {
      if (currentState !== next) {
        currentState = next;
        ring.dataset.state = next;
      }
    };

    const setRingTone = (next: CursorTone) => {
      if (currentTone !== next) {
        currentTone = next;
        ring.dataset.tone = next;
      }
    };

    const clearCardSheen = () => {
      if (activeCard) {
        activeCard.style.removeProperty("--pointer-x");
        activeCard.style.removeProperty("--pointer-y");
        activeCard = null;
      }
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTime = 0;
    };

    const tick = (now: number) => {
      const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 1 / 60;
      lastTime = now;

      // Frame-rate-independent exponential smoothing (~20 rad/s feels responsive yet fluid).
      const alpha = 1 - Math.exp(-20 * dt);
      currentX += (targetX - currentX) * alpha;
      currentY += (targetY - currentY) * alpha;

      ring.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;

      const dx = targetX - currentX;
      const dy = targetY - currentY;
      if (Math.hypot(dx, dy) > 0.15) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentX = targetX;
        currentY = targetY;
        ring.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
        stopLoop();
      }
    };

    const scheduleTick = () => {
      if (!rafId && active) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const updateTargetMeta = (target: EventTarget | null) => {
      if (!(target instanceof Element)) {
        clearCardSheen();
        setRingTone("default");
        setRingState(isPressed ? "pressed" : "idle");
        return;
      }

      if (target.closest(TEXT_INPUT_SELECTOR)) {
        clearCardSheen();
        setRingState("hidden");
        return;
      }

      const card = target.closest(".card-interactive");
      if (card instanceof HTMLElement) {
        if (activeCard && activeCard !== card) clearCardSheen();
        activeCard = card;
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--pointer-x", `${(targetX - rect.left).toFixed(1)}px`);
        card.style.setProperty("--pointer-y", `${(targetY - rect.top).toFixed(1)}px`);
      } else {
        clearCardSheen();
      }

      setRingTone(resolveTone(target));
      if (isPressed) {
        setRingState("pressed");
      } else {
        setRingState(target.closest(INTERACTIVE_SELECTOR) ? "interactive" : "idle");
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") {
        hide();
        return;
      }
      targetX = e.clientX;
      targetY = e.clientY;
      if (!hasMoved) {
        hasMoved = true;
        currentX = targetX;
        currentY = targetY;
        ring.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
      }
      updateTargetMeta(e.target);
      scheduleTick();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      isPressed = true;
      updateTargetMeta(e.target);
    };

    const onPointerUp = (e: PointerEvent) => {
      isPressed = false;
      updateTargetMeta(e.target);
    };

    const hide = () => {
      isPressed = false;
      hasMoved = false;
      clearCardSheen();
      setRingState("hidden");
      setRingTone("default");
      stopLoop();
    };

    const enable = () => {
      if (active) return;
      active = true;
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerdown", onPointerDown, { passive: true });
      window.addEventListener("pointerup", onPointerUp, { passive: true });
      document.addEventListener("mouseleave", hide);
      window.addEventListener("blur", hide);
    };

    const disable = () => {
      if (!active) return;
      active = false;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("mouseleave", hide);
      window.removeEventListener("blur", hide);
      hide();
    };

    const syncCapabilities = () => {
      if (finePointer.matches && !reducedMotion.matches) enable();
      else disable();
    };

    syncCapabilities();
    finePointer.addEventListener("change", syncCapabilities);
    reducedMotion.addEventListener("change", syncCapabilities);

    return () => {
      finePointer.removeEventListener("change", syncCapabilities);
      reducedMotion.removeEventListener("change", syncCapabilities);
      disable();
    };
  }, []);

  return <div ref={ringRef} data-state="hidden" data-tone="default" aria-hidden="true" className="premium-cursor no-print" />;
}
