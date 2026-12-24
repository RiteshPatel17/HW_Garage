"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/cars";
import { normalizeUsername } from "@/lib/username";

const GENERIC = "Couldn't do that right now. Try again.";
const NOT_SET_UP = "Trades aren't set up in the database yet. Run supabase/migrations/009_trades.sql in Supabase.";
const UNAVAILABLE = "One of these cars isn't available any more, or is already promised in another trade.";
type Result = { ok: boolean; error?: string };

async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/");
  return supabase;
}

const message = (code?: string) => (code === "PGRST202" ? NOT_SET_UP : GENERIC);

const OFFER_ERRORS: Record<string, string> = {
  not_friends: "You can only trade with friends.",
  invalid: "Pick 1 to 10 cars on each side.",
  unavailable: "One of these cars isn't available any more. Go back and pick again.",
  gone: "That offer was already answered or taken back.",
  limit: "You have 10 offers waiting with this friend. Wait for some answers first.",
};

export async function proposeTrade(input: {
  username: string;
  give: string[];
  get: string[];
  message: string;
  counterTo: string | null;
}): Promise<Result> {
  const supabase = await requireUser();
  const ids = (v: unknown): v is string[] => Array.isArray(v) && v.every((id) => typeof id === "string" && isUuid(id));
  if (!ids(input?.give) || !ids(input?.get) || !input.give.length || !input.get.length) return { ok: false, error: OFFER_ERRORS.invalid };
  if (input.counterTo != null && !isUuid(String(input.counterTo))) return { ok: false, error: GENERIC };
  const { data, error } = await supabase.rpc("propose_trade", {
    name: normalizeUsername(String(input.username)),
    gives: input.give,
    wants: input.get,
    note: String(input.message ?? ""),
    counter_to: input.counterTo,
  });
  if (error) {
    console.error("propose_trade:", error.message);
    return { ok: false, error: message(error.code) };
  }
  if (data !== "sent") return { ok: false, error: OFFER_ERRORS[data] ?? GENERIC };
  revalidatePath("/", "layout");
  return { ok: true };
}

const ANSWERS = ["accept", "decline", "cancel", "done"] as const;
export type Answer = (typeof ANSWERS)[number];

export async function answerTrade(id: string, answer: Answer): Promise<Result> {
  if (!isUuid(id) || !ANSWERS.includes(answer)) return { ok: false, error: GENERIC };
  const supabase = await requireUser();
  const { data, error } = await supabase.rpc("answer_trade", { trade: id, answer });
  if (error) {
    console.error("answer_trade:", error.message);
    return { ok: false, error: message(error.code) };
  }
  if (data === "unavailable") return { ok: false, error: UNAVAILABLE };
  if (data === "not_friends") return { ok: false, error: OFFER_ERRORS.not_friends };
  revalidatePath("/", "layout"); // cars, lists and the badge may all have changed
  return data === "gone" ? { ok: false, error: "This trade has already changed." } : { ok: true };
}

// Clears the "news" part of the badge once the trades page has been opened
export async function markTradesSeen() {
  const supabase = await requireUser();
  const { error } = await supabase.rpc("mark_trades_seen");
  if (error) console.error("mark_trades_seen:", error.message);
  else revalidatePath("/", "layout");
}
