import { createClient } from "@/lib/supabase/server";
import { CAR_TYPES, STATUSES, isUuid, type Car, type WishlistItem } from "@/lib/cars";

export type CarFilters = { q?: string; status?: string; type?: string };

// RLS already limits every query to the signed-in user's rows
export async function getCars(filters: CarFilters = {}) {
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
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wishlist")
    .select("*")
    .order("found", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) console.error("getWishlist:", error.message);
  return (data ?? []) as WishlistItem[];
}
