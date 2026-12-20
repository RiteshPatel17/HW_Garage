// Default purchase prices, one per product line (Mainline, Car Culture, Boulevard…).
// Pre-filled as the purchase price when a car is added (form and Quick add); users change them
// on the Profile page. Treasure Hunts and Super THs hide among mainlines, so they cost the same.
import { LINES } from "./catalog-lines";
import type { CarType, Currency } from "./cars";

// Every catalog line, plus fallbacks for cars typed in by hand without a line
export const PRICE_GROUPS = [
  ...LINES.map((l) => ({ id: l.id as string, name: l.name as string })),
  { id: "premium-other", name: "Other premium" },
  { id: "other", name: "Anything else" },
] as const;

export type DefaultPrices = Record<string, number | null>;

// Walmart shelf prices rounded to whole dollars: mainline about $2, premium lines about $7.98.
// Only for dollar currencies; the rest start blank until the user sets them.
const STORE_PRICES: Record<string, number> = {
  mainline: 2,
  "car-culture": 8,
  boulevard: 8,
  "pop-culture": 8,
  "fast-furious": 8,
  "silver-series": 5,
  "color-shifters": 6,
  "premium-other": 8,
};
const DOLLAR_CURRENCIES: readonly Currency[] = ["USD", "CAD"];

export const MAX_PRICE = 1_000_000;
export const isPrice = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MAX_PRICE;
export const isPriceGroup = (id: unknown): id is string => PRICE_GROUPS.some((g) => g.id === id);

// The user's saved prices (profiles.default_prices) on top of the store prices.
// A saved null means "no default" for that line.
export function resolvePrices(currency: Currency, saved: unknown): DefaultPrices {
  const own = saved && typeof saved === "object" && !Array.isArray(saved) ? (saved as Record<string, unknown>) : {};
  const out: DefaultPrices = {};
  for (const { id } of PRICE_GROUPS) {
    if (id in own) out[id] = isPrice(own[id]) ? own[id] : null;
    else out[id] = DOLLAR_CURRENCIES.includes(currency) ? (STORE_PRICES[id] ?? null) : null;
  }
  return out;
}

// Which price group a car belongs to: its catalog line when known ("Car Culture"), else its type
export function priceGroup({ line, type }: { line?: string | null; type: CarType }): string {
  const fromLine = line ? LINES.find((l) => l.name === line || l.id === line) : undefined;
  if (fromLine) return fromLine.id;
  if (type === "mainline" || type === "treasure_hunt" || type === "super_treasure_hunt") return "mainline";
  if (type === "rlc") return "rlc";
  if (type === "premium") return "premium-other";
  return "other";
}

export const priceFor = (prices: DefaultPrices | undefined, car: { line?: string | null; type: CarType }) =>
  prices?.[priceGroup(car)] ?? null;
