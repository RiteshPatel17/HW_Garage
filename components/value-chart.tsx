"use client";

import { useState } from "react";
import { formatMoney, type Currency } from "@/lib/cars";
import type { CarValue } from "@/lib/data";

const time = (d: string) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`);
export const day = (d: string) =>
  new Date(time(d)).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });

// Round axis steps (1, 2, 5, 10…) that cover every value
function axis(numbers: number[]) {
  const min = Math.min(...numbers);
  const max = Math.max(...numbers);
  const rough = (max - min || max || 1) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(0.01, power * ([1, 2, 5, 10].find((m) => m * power >= rough) ?? 10));
  const lo = Math.max(0, Math.floor(min / step - (min === max ? 1 : 0)) * step);
  const hi = Math.ceil(max / step + (min === max ? 1 : 0)) * step;
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => Math.round((lo + i * step) * 100) / 100);
  return { lo, hi, ticks };
}

// A car's saved values over time. The dated list under it is the same data as text.
export function ValueChart({ values, paid, currency }: { values: CarValue[]; paid: number | null; currency: Currency }) {
  const [active, setActive] = useState<number | null>(null);
  const points = [...values].reverse(); // oldest first
  const { lo, hi, ticks } = axis([...points.map((p) => p.value), ...(paid == null ? [] : [paid])]);
  const first = time(points[0].noted_on);
  const span = time(points[points.length - 1].noted_on) - first;
  // Positions in % of the plot
  const x = (i: number) => (span ? ((time(points[i].noted_on) - first) / span) * 100 : 50);
  const y = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100;
  const last = points.length - 1;
  const shown = active == null ? null : Math.min(active, last);

  function nearest(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * 100;
    setActive(points.reduce((best, _, i) => (Math.abs(x(i) - at) < Math.abs(x(best) - at) ? i : best), 0));
  }
  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") return setActive(null);
    const move = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!move) return;
    e.preventDefault();
    setActive(Math.max(0, Math.min(last, (shown ?? last) + move)));
  }

  return (
    <div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 text-xs tabular-nums text-subtle">
        <div className="relative h-44" aria-hidden="true">
          {ticks.map((t) => (
            // Invisible copies size the column to the widest label
            <span key={t} className="block h-0 overflow-hidden">
              {formatMoney(t, currency)}
            </span>
          ))}
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${y(t)}%` }}>
              {formatMoney(t, currency)}
            </span>
          ))}
        </div>

        <div
          role="img"
          tabIndex={0}
          aria-label={`Value from ${day(points[0].noted_on)} to ${day(points[last].noted_on)}: ${formatMoney(points[0].value, currency)} to ${formatMoney(points[last].value, currency)}. Use the arrow keys to read each date.`}
          onPointerMove={nearest}
          onPointerDown={nearest}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKey}
          className="relative mr-2 h-44 touch-pan-y rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            {ticks.map((t) => (
              <line key={t} x1="0" x2="100" y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
            {paid != null && (
              <line x1="0" x2="100" y1={y(paid)} y2={y(paid)} className="stroke-subtle" strokeWidth="1.5" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
            )}
            {shown != null && (
              <line x1={x(shown)} x2={x(shown)} y1="0" y2="100" className="stroke-subtle" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            )}
            <polyline
              points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")}
              fill="none"
              className="stroke-accent"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {/* Dots: every value when there are few, otherwise just the latest and the one being read */}
          {points.map((p, i) =>
            points.length <= 12 || i === last || i === shown ? (
              <span
                key={p.noted_on}
                aria-hidden="true"
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-surface ${i === shown ? "size-3" : "size-2"}`}
                style={{ left: `${x(i)}%`, top: `${y(p.value)}%` }}
              />
            ) : null,
          )}
          {shown != null && (
            <div
              role="status"
              className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-line bg-raised px-2.5 py-1.5 shadow-lg"
              style={{
                left: `${x(shown)}%`,
                // Above the dot, or below it near the top; pulled inwards at the sides
                top: `${y(points[shown].value)}%`,
                transform: `translate(${-x(shown)}%, ${y(points[shown].value) < 40 ? "12px" : "calc(-100% - 12px)"})`,
              }}
            >
              <span className="block text-sm font-semibold text-fg">{formatMoney(points[shown].value, currency)}</span>
              <span className="block text-muted">{day(points[shown].noted_on)}</span>
            </div>
          )}
        </div>

        <span />
        <div className="mr-2 mt-3 flex justify-between" aria-hidden="true">
          {span ? (
            <>
              <span>{day(points[0].noted_on)}</span>
              <span>{day(points[last].noted_on)}</span>
            </>
          ) : (
            <span className="mx-auto">{day(points[0].noted_on)}</span>
          )}
        </div>
      </div>
      {paid != null && (
        <p className="mt-3 flex items-center gap-2 text-xs text-muted">
          <span aria-hidden="true" className="w-5 border-t-2 border-dashed border-subtle" />
          What you paid: {formatMoney(paid, currency)}
        </p>
      )}
    </div>
  );
}
