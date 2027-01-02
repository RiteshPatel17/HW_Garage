// Numbers for the dashboard charts. They count the cars you still own, like "Cars" and "Spent" in Garage stats.
import { CAR_TYPES, TYPE_LABEL, type Car } from "./cars";

export type Bar = { label: string; title?: string; href?: string; cars: number; spent: number };
export type ChartData = { unit: "week" | "month"; times: Bar[]; types: Bar[]; series: Bar[] };

const BARS = 12;
const WEEK = 7 * 86_400_000;
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const sum = (cars: Car[]) => ({
  cars: cars.reduce((n, c) => n + c.quantity, 0),
  spent: cars.reduce((n, c) => n + (Number(c.purchase_price) || 0) * c.quantity, 0),
});

// A new garage is shown by week; once it's older than 12 weeks, by month. Dates are in UTC.
export function chartData(owned: Car[], now = Date.now()): ChartData {
  const unit = owned.every((c) => now - Date.parse(c.created_at) < BARS * WEEK) ? "week" : "month";
  const today = new Date(now);
  const monthsAgo = (d: Date) => (today.getUTCFullYear() - d.getUTCFullYear()) * 12 + today.getUTCMonth() - d.getUTCMonth();
  const ago = (c: Car) => {
    const d = new Date(c.created_at);
    return Math.max(0, unit === "week" ? Math.floor((now - d.getTime()) / WEEK) : monthsAgo(d));
  };

  const times = Array.from({ length: BARS }, (_, i) => {
    const back = BARS - 1 - i;
    const cars = sum(owned.filter((c) => ago(c) === back));
    if (unit === "month") {
      const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - back));
      const label = MONTH_NAMES[d.getUTCMonth()];
      return { label, title: `${label} ${d.getUTCFullYear()}`, ...cars };
    }
    const day = (t: number) => `${MONTH_NAMES[new Date(t).getUTCMonth()]} ${new Date(t).getUTCDate()}`;
    const end = now - back * WEEK;
    return { label: day(end), title: `${day(end - WEEK + 86_400_000)} to ${day(end)}`, ...cars };
  });

  const series = Map.groupBy(owned.filter((c) => c.series), (c) => c.series!);
  return {
    unit,
    times,
    types: CAR_TYPES.map((t) => ({ label: TYPE_LABEL[t], href: `/collection?type=${t}`, ...sum(owned.filter((c) => c.type === t)) })),
    series: [...series].map(([label, cars]) => ({ label, ...sum(cars) })),
  };
}
