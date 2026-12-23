import { createClient } from "@/lib/supabase/server";
import { getCars, getWishlist } from "@/lib/data";
import type { Sharing } from "@/lib/sharing";
import { isCurrency, DEFAULT_CURRENCY, type Car, type Currency, type WishlistItem } from "@/lib/cars";

// null when the columns aren't in the database yet (migration 007 not run)
export async function getSharing(): Promise<Sharing | null> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("share_listed, share_wishlist, share_collection")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (error) console.error("getSharing:", error.message);
  return data;
}

export type SharedCar = Pick<
  Car,
  "id" | "name" | "series" | "year" | "case_letter" | "type" | "condition" | "quantity" | "photo_url" | "status" | "asking_price"
> & { wanted: boolean }; // on the viewer's wishlist
export type SharedWish = Pick<WishlistItem, "id" | "name" | "series" | "year" | "type" | "priority"> & { have: boolean }; // viewer owns one

export type Garage = {
  self: boolean;
  username: string;
  name: string | null;
  avatar: string | null;
  avatarUrl: string | null;
  currency: Currency;
  sharing: Sharing;
  carTotal: number;
  cars: SharedCar[];
  wishlist: SharedWish[];
};

const key = (name: string) => name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
type Named = { name: string; year: number | null };

// Same car name, and the same year when both sides say one
function matcher(list: Named[]) {
  const years = new Map<string, (number | null)[]>();
  for (const c of list) years.set(key(c.name), [...(years.get(key(c.name)) ?? []), c.year]);
  return (c: Named) => (years.get(key(c.name)) ?? []).some((y) => y == null || c.year == null || y === c.year);
}

// A friend's garage: only what they share. "none" = not a friend (or no such user), "setup" = migration 007 not run
export async function getGarage(username: string): Promise<Garage | "none" | "setup" | "error"> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("friend_garage", { name: username });
  if (error) {
    console.error("friend_garage:", error.message);
    return error.code === "PGRST202" ? "setup" : "error";
  }
  if (!data) return "none";

  // Point out matches both ways, unless you're previewing your own page
  const [mine, myWishes] = data.self ? [[], []] : await Promise.all([getCars(), getWishlist()]);
  const wanted = matcher(myWishes.filter((w) => !w.found));
  const have = matcher(mine.filter((c) => c.status !== "sold" && c.quantity > 0));
  return {
    self: data.self,
    username: data.username,
    name: data.display_name,
    avatar: data.avatar,
    avatarUrl: data.avatar_url,
    currency: isCurrency(data.currency) ? data.currency : DEFAULT_CURRENCY,
    sharing: { share_listed: data.share_listed, share_wishlist: data.share_wishlist, share_collection: data.share_collection },
    carTotal: data.car_total,
    cars: (data.cars as Omit<SharedCar, "wanted">[]).map((c) => ({ ...c, wanted: wanted(c) })),
    wishlist: (data.wishlist as Omit<SharedWish, "have">[]).map((w) => ({ ...w, have: have(w) })),
  };
}
