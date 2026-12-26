import { isCurrency, formatMoney, type Currency } from "@/lib/cars";
import { searchName, type Listing } from "@/lib/ebay-links";

// Live eBay listings through the official Browse API (server only). Listings are shown, never saved.
// Needs EBAY_CLIENT_ID and EBAY_CLIENT_SECRET; without them the app only links to eBay.
// EBAY_API_BASE: set to https://api.sandbox.ebay.com to try it with sandbox keys.
const BASE = process.env.EBAY_API_BASE || "https://api.ebay.com";

export const ebayReady = () => Boolean(process.env.EBAY_CLIENT_ID && process.env.EBAY_CLIENT_SECRET);

const MARKETS: Partial<Record<Currency, string>> = { CAD: "EBAY_CA", GBP: "EBAY_GB", EUR: "EBAY_DE", AUD: "EBAY_AU" };

let token: { value: string; until: number } | null = null;

async function getToken() {
  if (token && token.until > Date.now()) return token.value;
  const basic = Buffer.from(`${process.env.EBAY_CLIENT_ID}:${process.env.EBAY_CLIENT_SECRET}`).toString("base64");
  const res = await fetch(`${BASE}/identity/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", scope: "https://api.ebay.com/oauth/api_scope" }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`eBay sign-in failed (${res.status})`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  // Renew a minute early
  token = { value: body.access_token, until: Date.now() + (body.expires_in - 60) * 1000 };
  return token.value;
}

type Item = {
  itemId?: string;
  title?: string;
  itemWebUrl?: string;
  condition?: string;
  image?: { imageUrl?: string };
  price?: { value?: string; currency?: string };
};

const words = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").split(/[^a-z0-9]+/).filter(Boolean);

const https = (u: string | undefined, host: RegExp) => {
  try {
    const url = new URL(u ?? "");
    return url.protocol === "https:" && host.test(url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
};

// Drop results for other cars (the title must have the name, or all its words) and multi-car lots
export function toListings(items: Item[], name: string): Listing[] {
  const wanted = words(name);
  const joined = wanted.join(""); // "RX-7" is also written "RX7"
  return items
    .flatMap((i) => {
      const title = i.title ?? "";
      const has = new Set(words(title));
      const value = Number(i.price?.value);
      const url = https(i.itemWebUrl, /(^|\.)ebay\.[a-z.]+$/);
      if (!url || !Number.isFinite(value) || !i.price?.currency) return [];
      if (!(wanted.every((w) => has.has(w)) || words(title).join("").includes(joined)) || /\b(lots?|bundle|set of|you pick|choose)\b/i.test(title)) return [];
      const c = i.price.currency;
      return [
        {
          id: i.itemId ?? url,
          title,
          url,
          condition: i.condition ?? null,
          image: https(i.image?.imageUrl, /(^|\.)ebayimg\.com$/),
          amount: value,
          price: isCurrency(c) ? formatMoney(value, c) : `${value.toFixed(2)} ${c}`,
        },
      ];
    })
    .sort((a, b) => a.amount - b.amount)
    .slice(0, 6);
}

async function search(q: string, currency: Currency) {
  const params = new URLSearchParams({ q, limit: "50", filter: "buyingOptions:{FIXED_PRICE}" });
  const res = await fetch(`${BASE}/buy/browse/v1/item_summary/search?${params}`, {
    headers: { Authorization: `Bearer ${await getToken()}`, "X-EBAY-C-MARKETPLACE-ID": MARKETS[currency] ?? "EBAY_US" },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`eBay search failed (${res.status})`);
  return ((await res.json()) as { itemSummaries?: Item[] }).itemSummaries ?? [];
}

export async function findListings(car: { name: string; year: number | null; toy_number: string | null }, currency: Currency) {
  const name = searchName(car.name);
  // The toy number finds the exact release; sellers often leave it out, so fall back to name and year
  if (car.toy_number) {
    const exact = toListings(await search(`Hot Wheels ${name} ${car.toy_number}`, currency), name);
    if (exact.length) return { listings: exact, exact: true };
  }
  const q = ["Hot Wheels", name, car.year].filter(Boolean).join(" ");
  return { listings: toListings(await search(q, currency), name), exact: false };
}
