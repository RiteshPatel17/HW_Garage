"use client";

import { useState } from "react";

// A number whose changed digits roll over, like an odometer. Styles: "Small motions" in globals.css.
export function Roll({ value }: { value: number }) {
  const [s, setS] = useState({ now: value, was: value });
  if (s.now !== value) setS({ now: value, was: s.now });
  const now = String(s.now);
  const was = String(s.was).padStart(now.length).slice(-now.length);
  return (
    <span className="tabular-nums">
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">
        {[...now].map((d, i) =>
          d === was[i] ? (
            <span key={i}>{d}</span>
          ) : (
            <span key={`${i}-${now}`} className="roll">
              <span className="roll-old">{was[i]}</span>
              <span className="roll-new">{d}</span>
            </span>
          ),
        )}
      </span>
    </span>
  );
}
