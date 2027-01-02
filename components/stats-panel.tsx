"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ChevronIcon, EyeIcon, EyeOffIcon } from "./icons";

export type Stat = { label: string; value: string; hint: string; href?: string; money?: boolean };

// Remembered choices (this browser only): stats open/closed, money shown/hidden, Get started closed
const KEYS = { closed: "hw-stats-closed", hideMoney: "hw-hide-money", startClosed: "hw-start-closed" } as const;
type Key = keyof typeof KEYS;
const listeners = new Set<() => void>();
const read = (k: Key) => {
  try {
    return localStorage.getItem(KEYS[k]) === "1";
  } catch {
    return false;
  }
};
function write(k: Key, on: boolean) {
  try {
    if (on) localStorage.setItem(KEYS[k], "1");
    else localStorage.removeItem(KEYS[k]);
  } catch {}
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}
// Server render: open with money shown; the browser's saved choice applies right after
const usePref = (k: Key) => useSyncExternalStore(subscribe, () => read(k), () => false);

// Hidden prices stay hidden on the quick card too
export const useHideMoney = () => [usePref("hideMoney"), (on: boolean) => write("hideMoney", on)] as const;
export const useStartClosed = () => [usePref("startClosed"), (on: boolean) => write("startClosed", on)] as const;

// Dashboard stats: a header that folds the cards away, and an eye that hides the money figures
export function StatsPanel({ stats }: { stats: Stat[] }) {
  const closed = usePref("closed");
  const hideMoney = usePref("hideMoney");
  const summary = stats
    .filter((s) => !s.money)
    .map((s) => `${s.value} ${s.label.toLowerCase()}`)
    .join(" · ");

  return (
    <section aria-label="Garage stats">
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => write("closed", !closed)}
          aria-expanded={!closed}
          aria-controls="garage-stats"
          className="-ml-2 flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 text-left hover:bg-raised"
        >
          <ChevronIcon
            width={18}
            height={18}
            className={`shrink-0 text-subtle transition-transform duration-300 ${closed ? "" : "rotate-90"}`}
          />
          <span className="font-semibold">Garage stats</span>
          {closed && <span className="anim-rise truncate text-sm text-subtle">{summary}</span>}
        </button>
        <button
          type="button"
          onClick={() => write("hideMoney", !hideMoney)}
          aria-pressed={hideMoney}
          title={hideMoney ? "Show prices" : "Hide prices"}
          className="icon-btn shrink-0"
        >
          {hideMoney ? <EyeOffIcon width={18} height={18} /> : <EyeIcon width={18} height={18} />}
          <span className="sr-only">{hideMoney ? "Show spent and sold amounts" : "Hide spent and sold amounts"}</span>
        </button>
      </div>

      {/* Animated fold: the grid row grows from 0 to its full height */}
      <div
        id="garage-stats"
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          closed ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"
        }`}
        inert={closed}
      >
        <div className="min-h-0 overflow-hidden">
          <ul className="stagger grid grid-cols-2 gap-3 p-px lg:grid-cols-4">
            {stats.map((s) => {
              const hidden = s.money && hideMoney;
              const body = (
                <>
                  <p className="text-sm text-muted">{s.label}</p>
                  {/* Hidden = the amount isn't on the page at all (not just blurred), so it can't be read over a shoulder */}
                  <p key={hidden ? "hidden" : "shown"} className="anim-rise mt-2 truncate font-display text-3xl font-bold leading-tight tabular-nums sm:text-4xl">
                    {hidden ? (
                      <span aria-label="Hidden" className="tracking-widest text-subtle">
                        ••••
                      </span>
                    ) : (
                      s.value
                    )}
                  </p>
                  <p className="mt-1 text-xs text-subtle">{s.hint}</p>
                </>
              );
              return (
                <li key={s.label}>
                  {s.href ? (
                    <Link href={s.href} className="card card-hover block h-full p-4 sm:p-5">
                      {body}
                    </Link>
                  ) : (
                    <div className="card h-full p-4 sm:p-5">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
