import type { Currency } from "@/lib/cars";

export type Listing = {
  id: string;
  title: string;
  url: string;
  condition: string | null;
  image: string | null;
  amount: number;
  price: string; // formatted in the listing's own currency
};

const SITES: Partial<Record<Currency, string>> = { CAD: "www.ebay.ca", GBP: "www.ebay.co.uk", EUR: "www.ebay.de", AUD: "www.ebay.com.au" };

// 2-packs: "2× Porsche 962" and "Ferrari GTO & Ferrari 250 GTO" as plain search words
export const searchName = (name: string) => name.replace(/^2× /, "").replace(/ & /g, " ");

// eBay's own search page for a car. sold: what it really sold for, not what sellers ask.
export function ebaySearchUrl(car: { name: string; year: number | null }, currency: Currency, sold = false) {
  const p = new URLSearchParams({ _nkw: ["Hot Wheels", searchName(car.name), car.year].filter(Boolean).join(" ") });
  if (sold) {
    p.set("LH_Sold", "1");
    p.set("LH_Complete", "1");
  }
  return `https://${SITES[currency] ?? "www.ebay.com"}/sch/i.html?${p}`;
}
