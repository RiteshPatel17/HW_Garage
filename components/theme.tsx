"use client";

import { useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "./icons";

export type Theme = "dark" | "light";
const KEY = "theme";

/*
  Runs before the page paints (placed in <head> by the root layout) so there is
  no flash of the wrong theme. Dark is the default until the user picks light.
*/
export const themeScript = `(function(){try{var t=localStorage.getItem("${KEY}");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){document.documentElement.dataset.theme="dark"}})()`;

function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}

export function useTheme() {
  const theme = useSyncExternalStore<Theme>(
    subscribe,
    () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"),
    () => "dark"
  );
  // from: the button that was pressed; the new theme grows as a circle out of it
  function setTheme(t: Theme, from?: HTMLElement | null) {
    const apply = () => {
      document.documentElement.dataset.theme = t;
      try {
        localStorage.setItem(KEY, t);
      } catch {}
    };
    if (t === theme) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || reduce) return apply();

    const b = from?.getBoundingClientRect();
    const x = b ? b.left + b.width / 2 : innerWidth / 2;
    const y = b ? b.top + b.height / 2 : innerHeight / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 550, easing: "cubic-bezier(0.7, 0, 0.3, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    });
  }
  return { theme, setTheme };
}

// Sun/moon button for the navbar
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={(e) => setTheme(next, e.currentTarget)}
      className={`icon-btn ${className}`}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      {/* key: the icon spins in each time it changes */}
      <span key={theme} className="anim-spin-in inline-flex">
        {theme === "dark" ? <SunIcon /> : <MoonIcon />}
      </span>
    </button>
  );
}

// Two-option segmented control for the profile page
export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-xl border border-line bg-bg p-1">
      {(["dark", "light"] as const).map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={theme === t}
          onClick={(e) => setTheme(t, e.currentTarget)}
          className={`flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium capitalize transition-colors ${
            theme === t ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg"
          }`}
        >
          {t === "dark" ? <MoonIcon width={16} height={16} /> : <SunIcon width={16} height={16} />}
          {t}
        </button>
      ))}
    </div>
  );
}
