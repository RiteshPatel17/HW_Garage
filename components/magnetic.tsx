"use client";

import { useEffect, useRef, type ReactNode } from "react";

// "Gravity pull": as the mouse comes near, the button leans toward it, and its label a little further,
// then springs back when the mouse leaves. Mouse/trackpad only, and off with reduced motion.
export function Magnetic({
  children,
  reach = 70, // how far around the button (px) the pull is felt
  strength = 0.35, // how far the button follows the pointer (0–1)
  className = "",
}: {
  children: ReactNode;
  reach?: number;
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fine = window.matchMedia("(pointer: fine)");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let pulled = false;

    const set = (x: number, y: number) => {
      el.style.setProperty("--mx", `${x}px`);
      el.style.setProperty("--my", `${y}px`);
    };

    function onMove(e: PointerEvent) {
      if (!fine.matches || calm.matches || !el) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        // Distance from the button's edge, not its centre
        const out = Math.hypot(Math.max(0, Math.abs(dx) - r.width / 2), Math.max(0, Math.abs(dy) - r.height / 2));
        if (out < reach) {
          // Stronger the closer the pointer gets
          const pull = strength * (1 - out / reach);
          set(dx * pull, dy * pull);
          if (!pulled) el.dataset.pulled = "";
          pulled = true;
        } else if (pulled) {
          set(0, 0);
          delete el.dataset.pulled;
          pulled = false;
        }
      });
    }

    function release() {
      cancelAnimationFrame(frame);
      set(0, 0);
      delete el?.dataset.pulled;
      pulled = false;
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", release);
    window.addEventListener("blur", release);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", release);
      window.removeEventListener("blur", release);
    };
  }, [reach, strength]);

  return (
    <span ref={ref} className={`magnetic ${className || "inline-flex"}`}>
      {children}
    </span>
  );
}
