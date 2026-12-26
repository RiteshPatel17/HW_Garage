import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_CURRENCY, isCurrency, type Currency } from "@/lib/cars";
import { isGuest } from "@/lib/guest";
import { resolvePrices, type DefaultPrices } from "@/lib/prices";

export type Settings = { currency: Currency; prices: DefaultPrices };

// The signed-in user's currency and default purchase prices, read once per request.
// Falls back to USD and the store prices if nothing is saved (or migration 002 hasn't been run).
export const getSettings = cache(async (): Promise<Settings> => {
  if (await isGuest()) return { currency: DEFAULT_CURRENCY, prices: resolvePrices(DEFAULT_CURRENCY, null) };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { currency: DEFAULT_CURRENCY, prices: resolvePrices(DEFAULT_CURRENCY, null) };
  const profile = supabase.from("profiles");
  let { data, error } = await profile.select("currency, default_prices").eq("id", auth.user.id).maybeSingle();
  // A database with only the currency column (default_prices not added yet): still use the currency
  if (error) {
    console.error("getSettings:", error.message);
    ({ data, error } = await profile.select("currency").eq("id", auth.user.id).maybeSingle());
  }
  const row = (data ?? {}) as { currency?: unknown; default_prices?: unknown };
  const currency = isCurrency(row.currency) ? row.currency : DEFAULT_CURRENCY;
  return { currency, prices: resolvePrices(currency, row.default_prices) };
});

export const getCurrency = async () => (await getSettings()).currency;
