// Trade offers between friends, as the database functions return them (migrations/009_trades.sql)
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isGuest } from "@/lib/guest";
import { ask } from "@/lib/ask";
import { DEMO_TRADES, DEMO_WISH_MATCHES } from "@/lib/demo";
import type { Car } from "@/lib/cars";

export const MAX_TRADE_CARS = 10; // each side; also enforced in the database
export const MAX_TRADE_MESSAGE = 300;

export type TradeCar = Pick<Car, "name" | "series" | "year" | "case_letter" | "type" | "condition" | "photo_url"> & {
  id: string | null; // null once the car has left its owner's garage
};

export type Person = { username: string; avatar: string | null; avatarUrl: string | null };

export type Trade = {
  id: string;
  mine: boolean; // I sent this offer
  status: "pending" | "accepted" | "declined" | "cancelled" | "done";
  message: string | null;
  isCounter: boolean;
  updatedAt: string;
  iDone: boolean;
  theyDone: boolean;
  other: Person;
  give: TradeCar[]; // what I give
  get: TradeCar[]; // what I get
};

export type TradeMatch = { other: Person; theyHave: { id: string; name: string }[]; theyWant: { id: string; name: string }[] };

type Row = Record<string, unknown>;
const person = (r: Row): Person => ({
  username: r.username as string,
  avatar: r.avatar as string | null,
  avatarUrl: r.avatar_url as string | null,
});

// null when trades aren't set up in the database yet (migration 009 not run)
export async function getTrades(): Promise<Trade[] | null | "error"> {
  if (await isGuest()) return DEMO_TRADES;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_trades");
  if (error) {
    console.error("my_trades:", error.message);
    return error.code === "PGRST202" ? null : "error";
  }
  return (data as Row[]).map((r) => {
    const items = r.items as (Omit<TradeCar, "id"> & { car_id: string | null; give: boolean })[];
    const side = (give: boolean) => items.filter((i) => i.give === give).map((i) => ({ ...i, id: i.car_id }));
    return {
      id: r.id as string,
      mine: r.mine as boolean,
      status: r.status as Trade["status"],
      message: r.message as string | null,
      isCounter: r.is_counter as boolean,
      updatedAt: r.updated_at as string,
      iDone: r.i_done as boolean,
      theyDone: r.they_done as boolean,
      other: person(r),
      give: side(true),
      get: side(false),
    };
  });
}

// Friends who have a car you want, or want one you have
export async function getTradeMatches(): Promise<TradeMatch[]> {
  if (await isGuest()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("trade_matches");
  if (error) {
    console.error("trade_matches:", error.message);
    return [];
  }
  return (data as Row[]).map((r) => ({
    other: person(r),
    theyHave: r.they_have as TradeMatch["theyHave"],
    theyWant: r.they_want as TradeMatch["theyWant"],
  }));
}

// Friends who have a car you're hunting for, by wish (none until migration 015 is run)
export type WishMatch = { car: string; other: Person };
export type WishMatches = Record<string, WishMatch[] | undefined>;
export async function getWishMatches(): Promise<WishMatches> {
  if (await isGuest()) return DEMO_WISH_MATCHES;
  const rows = (await ask<Row[]>("wish_matches")) ?? [];
  const matches: WishMatches = {};
  for (const r of rows) (matches[r.wish as string] ??= []).push({ car: r.car as string, other: person(r) });
  return matches;
}

// Offers and news waiting for you, for the menu badge (0 if anything goes wrong)
export const getTradeBadge = cache(async (): Promise<number> => {
  if (await isGuest()) return 0;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("trade_badge");
  return error ? 0 : Number(data) || 0;
});
