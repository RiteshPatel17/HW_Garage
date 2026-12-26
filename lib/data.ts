import { createClient } from "@/lib/supabase/server";
import { CAR_TYPES, STATUSES, isUuid, toCaseLetter, type Car, type WishlistItem } from "@/lib/cars";
import { FIRST_YEAR, caseLettersFor, latestYear } from "@/lib/catalog";
import { isGuest } from "@/lib/guest";
import { DEMO_WISHLIST, demoCars } from "@/lib/demo";
import { ownedKey, wishKey, type OwnedCounts, type WishIds } from "@/lib/catalog-lines";

export type CarFilters = { q?: string; status?: string; type?: string; year?: string; case?: string };

// RLS already limits every query to the signed-in user's rows. Visitors get the sample garage.
export async function getCars(filters: CarFilters = {}) {
  if (await isGuest()) return demoCars(filters);
  const supabase = await createClient();
  let query = supabase.from("cars").select("*").order("created_at", { ascending: false });

  // Whitelist search characters: the text goes into a PostgREST filter string,
  // so anything that could change the filter's meaning (commas, dots, brackets…) is dropped.
  const q = filters.q?.replace(/[^\p{L}\p{N}\s'#&/-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (q) {
    query = query.or(`name.ilike.%${q}%,series.ilike.%${q}%,toy_number.ilike.%${q}%`);
  }
  if (filters.status && (STATUSES as readonly string[]).includes(filters.status)) {
    query = query.eq("status", filters.status);
  }
  if (filters.type && (CAR_TYPES as readonly string[]).includes(filters.type)) {
    query = query.eq("type", filters.type);
  }
  const year = Number(filters.year);
  if (Number.isInteger(year) && year >= FIRST_YEAR && year <= 2100) {
    query = query.eq("year", year);
  }
  const caseLetter = toCaseLetter(filters.case);
  if (caseLetter) {
    query = query.eq("case_letter", caseLetter);
  }

  const { data, error } = await query;
  if (error) console.error("getCars:", error.message);
  return (data ?? []) as Car[];
}

export async function getCar(id: string) {
  if (!isUuid(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("cars").select("*").eq("id", id).maybeSingle();
  if (error) console.error("getCar:", error.message);
  return data as Car | null;
}

export async function getWishlist() {
  if (await isGuest()) return DEMO_WISHLIST;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wishlist")
    .select("*")
    .order("found", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) console.error("getWishlist:", error.message);
  return (data ?? []) as WishlistItem[];
}

// Cars still being hunted, for the hearts in the car search
export async function getWishIds(): Promise<WishIds> {
  return Object.fromEntries((await getWishlist()).filter((w) => !w.found).map((w) => [wishKey(w), w.id]));
}

export type CarValue = { value: number; noted_on: string };

// What the owner thought a car was worth over time, newest first. null = migration 008 not run
export async function getCarValues(carId: string): Promise<CarValue[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("car_values")
    .select("value, noted_on")
    .eq("car_id", carId)
    .order("noted_on", { ascending: false })
    .limit(100);
  if (error) {
    console.error("getCarValues:", error.message);
    return error.code === "PGRST205" || error.code === "42P01" ? null : [];
  }
  return data.map((v) => ({ value: Number(v.value), noted_on: v.noted_on }));
}

export type CarFacets = { years: number[]; cases: string[] };

// The years and cases the user's own cars have, for the collection's filter menus
export async function getCarFacets(): Promise<CarFacets> {
  if (await isGuest()) return { years: [2026], cases: [] };
  const supabase = await createClient();
  let { data, error } = await supabase.from("cars").select("year, case_letter");
  if (error) {
    // No case_letter column yet (migration 004 not run): years only
    ({ data, error } = await supabase.from("cars").select("year"));
    if (error) console.error("getCarFacets:", error.message);
  }
  const rows = (data ?? []) as { year: number | null; case_letter?: string | null }[];
  const years = [...new Set(rows.map((r) => r.year).filter((y): y is number => y != null))].sort((a, b) => b - a);
  const cases = [...new Set(rows.map((r) => r.case_letter).filter((c): c is string => !!c))].sort();
  return { years, cases };
}

const MAINLINE_TYPES = ["mainline", "treasure_hunt", "super_treasure_hunt"];

// Fill in case letters for mainline cars saved before cases were remembered, from the wiki catalog.
// Best effort and runs after the page is sent; a few years per visit so it stays light.
// Takes the client because cookies can't be read any more once the page is sent.
export async function fillMissingCaseLetters(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data, error } = await supabase
    .from("cars")
    .select("id, name, year, toy_number")
    .is("case_letter", null)
    .in("type", MAINLINE_TYPES)
    .gte("year", 1995)
    .lte("year", latestYear())
    .limit(200);
  if (error || !data?.length) return; // also: column not added yet

  const years = [...new Set(data.map((c) => c.year as number))].slice(0, 3);
  for (const year of years) {
    const { byToy, byName, key } = await caseLettersFor(year).catch(() => ({ byToy: new Map(), byName: new Map(), key: (s: string) => s }));
    for (const car of data.filter((c) => c.year === year)) {
      const letter = (car.toy_number && byToy.get(key(car.toy_number))) || byName.get(String(car.name).toLowerCase());
      if (letter) await supabase.from("cars").update({ case_letter: letter }).eq("id", car.id).is("case_letter", null);
    }
  }
}

// Cars still in the garage (not sold), counted per release for the catalog's "you have N" bubbles
export async function getOwnedCounts(): Promise<OwnedCounts> {
  let data: Pick<Car, "name" | "year" | "toy_number" | "quantity">[] | null;
  if (await isGuest()) data = demoCars();
  else {
    const supabase = await createClient();
    const res = await supabase.from("cars").select("name, year, toy_number, quantity").neq("status", "sold");
    if (res.error) console.error("getOwnedCounts:", res.error.message);
    data = res.data;
  }
  const counts: OwnedCounts = {};
  for (const c of data ?? []) {
    const k = ownedKey({ name: c.name, year: c.year, toyNumber: c.toy_number });
    counts[k] = (counts[k] ?? 0) + (c.quantity ?? 0);
  }
  return counts;
}
