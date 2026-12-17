"use client";

import { useEffect, useState } from "react";

// Full-screen accent circle for moving between the landing page and the app.
// "open" grows it from (x, y) to cover the screen; "close" shrinks it away to reveal the page.
export function Portal({ mode, x, y }: { mode: "open" | "close"; x?: number; y?: number }) {
  const full = "150vmax";
  const [r, setR] = useState(mode === "open" ? "0px" : full);

  useEffect(() => {
    // Next frame, so the transition runs from the starting radius
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setR(mode === "open" ? full : "0px")));
    return () => cancelAnimationFrame(id);
  }, [mode]);

  return (
    <div aria-hidden="true" className="portal" style={{ "--r": r, "--x": x == null ? "50%" : `${x}px`, "--y": y == null ? "50%" : `${y}px` } as React.CSSProperties}>
      <span className={`flex size-16 items-center justify-center rounded-2xl bg-accent-fg text-xl font-bold text-accent ${mode === "open" ? "anim-spin-in" : ""}`}>
        HW
      </span>
    </div>
  );
}

const KEY = "hw-enter";
export const markEntering = () => {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {}
};

// After signing in: the circle that covered the landing page shrinks away over the app
export function EnterReveal() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let entering = false;
    try {
      entering = sessionStorage.getItem(KEY) === "1";
      sessionStorage.removeItem(KEY);
    } catch {}
    if (!entering || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads sessionStorage, only available after mount
    setShow(true);
    const t = setTimeout(() => setShow(false), 900);
    return () => clearTimeout(t);
  }, []);
  return show ? <Portal mode="close" /> : null;
}
