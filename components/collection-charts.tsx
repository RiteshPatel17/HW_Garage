"use client";

// Dashboard charts: what you added over time, by type and by series, counted in cars or money.
import Link from "next/link";
import { useState } from "react";
import { formatMoney, type Currency } from "@/lib/cars";
import type { Bar, ChartData } from "@/lib/charts";
import { useHideMoney } from "./stats-panel";

type Metric = "cars" | "spent";
type Format = (n: number) => string;

// The next round number up (1, 2, 5, 10, 20, 50…), for the top line of the chart
function roundUp(n: number) {
  const ten = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 5, 10].map((x) => x * ten).find((x) => x >= n)!;
}

export function CollectionCharts({ data, currency }: { data: ChartData; currency: Currency }) {
  const [picked, setPicked] = useState<Metric>("cars");
  const [hideMoney] = useHideMoney();
  const canSpend = !hideMoney && data.types.some((t) => t.spent > 0);
  const metric = canSpend ? picked : "cars";
  const format: Format = (n) =>
    metric === "spent" ? formatMoney(n, currency) : `${n.toLocaleString("en-US")} ${n === 1 ? "car" : "cars"}`;
  const money = metric === "spent";

  return (
    <section aria-labelledby="charts-title" className="mt-10">
      <div className="mb-3 flex min-h-10 items-center justify-between gap-3">
        <h2 id="charts-title" className="font-display text-3xl font-bold leading-none">
          Your collection
        </h2>
        {canSpend && (
          <div className="flex shrink-0 rounded-xl border border-line p-0.5" role="group" aria-label="Count by">
            {(["cars", "spent"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={metric === m}
                onClick={() => setPicked(m)}
                className={`h-9 rounded-lg px-4 text-sm font-medium ${metric === m ? "bg-raised text-fg" : "text-subtle hover:text-fg"}`}
              >
                {m === "cars" ? "Cars" : "Spent"}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <TimeChart title={`${money ? "Spent" : "Added"} each ${data.unit}`} unit={data.unit} bars={data.times} metric={metric} format={format} />
        <BarList title="By type" bars={data.types} metric={metric} format={format} />
        <BarList title="Top series" bars={data.series} metric={metric} format={format} />
      </div>
    </section>
  );
}

// Columns over time. Point at, tab to or tap a column to read it; the latest one with cars is read out first.
function TimeChart({ title, unit, bars, metric, format }: { title: string; unit: string; bars: Bar[]; metric: Metric; format: Format }) {
  const [at, setAt] = useState<number | null>(null);
  const most = Math.max(...bars.map((b) => b[metric]));
  const top = most && roundUp(most);
  const last = bars.findLastIndex((b) => b[metric] > 0);
  const on = at ?? (last < 0 ? bars.length - 1 : last);
  return (
    <div className="card p-4 sm:p-5 md:col-span-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <p className="text-right text-sm text-muted">
          <b className="font-semibold text-fg">{format(bars[on][metric])}</b> · {bars[on].title}
        </p>
      </div>
      <p className="mt-4 text-xs text-subtle">{top > 0 && format(top).replace(/\.00$/, "")}</p>
      <ul className="chart-cols" onPointerLeave={(e) => e.pointerType === "mouse" && setAt(null)}>
        {bars.map((b, i) => (
          <li key={i}>
            <button
              type="button"
              aria-label={`${b.title}: ${format(b[metric])}`}
              data-on={i === on || undefined}
              onPointerEnter={() => setAt(i)}
              onFocus={() => setAt(i)}
              onClick={() => setAt(i)}
            >
              <span style={{ height: top ? `${(b[metric] / top) * 100}%` : 0 }} />
            </button>
            {/* week labels are wide, so only every third one */}
            <span aria-hidden="true" className={unit === "week" && i % 3 !== 2 ? "invisible" : ""}>
              {b.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The six biggest, longest first. Nothing to compare with one bar, so it stays away.
function BarList({ title, bars, metric, format }: { title: string; bars: Bar[]; metric: Metric; format: Format }) {
  const shown = bars
    .filter((b) => b[metric] > 0)
    .sort((a, b) => b[metric] - a[metric])
    .slice(0, 6);
  if (shown.length < 2) return null;
  return (
    <div className="card p-4 sm:p-5">
      <h3 className="mb-2 font-semibold">{title}</h3>
      <ul>
        {shown.map((b) => {
          const body = (
            <>
              <span className="flex justify-between gap-3 text-sm">
                <span className="truncate text-muted">{b.label}</span>
                <span className="shrink-0 font-medium tabular-nums">{format(b[metric])}</span>
              </span>
              <span className="chart-bar" style={{ width: `${(b[metric] / shown[0][metric]) * 100}%` }} />
            </>
          );
          return (
            <li key={b.label}>
              {b.href ? (
                <Link href={b.href} className="-mx-2 block rounded-lg px-2 py-2 hover:bg-raised">
                  {body}
                </Link>
              ) : (
                <div className="py-2">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
