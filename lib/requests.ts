// Cars people ask their friends for, as the database functions return them (migrations/012_car_requests.sql)
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isGuest } from "@/lib/guest";
import { DEMO_REQUESTS } from "@/lib/demo";
import type { Person, TradeCar } from "@/lib/trades";

type Wanted = { id: string; name: string; series: string | null; year: number | null; note: string | null };

export type OfferedCar = TradeCar & { id: string };
export type RequestOffer = { id: string; from: Person; car: OfferedCar };
export type MyRequest = Wanted & { offers: RequestOffer[] };
export type FriendRequest = Wanted & {
  from: Person;
  matches: string[]; // ids of my cars that look like it
  offered: { carId: string; name: string; passed: boolean } | null; // what I offered
};
export type Requests = { mine: MyRequest[]; friends: FriendRequest[] };

type Row = Record<string, unknown>;
const person = (r: Row): Person => ({
  username: r.username as string,
  avatar: r.avatar as string | null,
  avatarUrl: r.avatar_url as string | null,
});
const wanted = (r: Row): Wanted => ({
  id: r.id as string,
  name: r.name as string,
  series: r.series as string | null,
  year: r.year as number | null,
  note: r.note as string | null,
});

// null when requests can't be loaded, or aren't set up in the database yet (migration 012 not run)
export const getRequests = cache(async (): Promise<Requests | null> => {
  if (await isGuest()) return DEMO_REQUESTS;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_requests");
  if (error || !data) {
    if (error) console.error("my_requests:", error.message);
    return null;
  }
  return {
    mine: (data.mine as Row[]).map((r) => ({
      ...wanted(r),
      offers: (r.offers as Row[]).map((o) => ({ id: o.id as string, from: person(o), car: o.car as OfferedCar })),
    })),
    friends: (data.friends as Row[]).map((r) => {
      const o = r.offered as { car_id: string; name: string; passed: boolean } | null;
      return {
        ...wanted(r),
        from: person(r),
        matches: r.matches as string[],
        offered: o && { carId: o.car_id, name: o.name, passed: o.passed },
      };
    }),
  };
});
