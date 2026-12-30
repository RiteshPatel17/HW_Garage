"use server";

// Private chat between friends (supabase/migrations/013_chat.sql)
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/cars";
import { MAX_MESSAGE } from "@/lib/chat-types";

type Result = { ok: boolean; error?: string };
const GENERIC = "Couldn't do that right now. Try again.";
const ERRORS: Record<string, string> = {
  not_friends: "You can only message friends.",
  invalid: `Write something first, up to ${MAX_MESSAGE.toLocaleString("en-US")} characters.`,
  unavailable: "That car isn't in your garage any more.",
  limit: "You're sending a lot of messages. Wait a bit, then try again.",
};

async function call(fn: string, args?: Record<string, unknown>): Promise<Result> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/");
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    console.error(`${fn}:`, error.message);
    return { ok: false, error: error.code === "PGRST202" ? "Chat isn't set up in the database yet. Run supabase/migrations/013_chat.sql in Supabase." : GENERIC };
  }
  return typeof data === "string" && data !== "sent" ? { ok: false, error: ERRORS[data] ?? GENERIC } : { ok: true };
}

export async function sendMessage(username: string, body: string, car: string | null = null): Promise<Result> {
  if (car !== null && !isUuid(String(car))) return { ok: false, error: ERRORS.unavailable };
  return call("send_message", { name: String(username), body: String(body ?? ""), car });
}

// upto: the time of the newest message on screen
export async function readChat(username: string, upto: string): Promise<Result> {
  if (Number.isNaN(Date.parse(String(upto)))) return { ok: false, error: GENERIC };
  return call("read_chat", { name: String(username), upto });
}

export async function deleteMessage(id: string): Promise<Result> {
  if (!isUuid(String(id))) return { ok: false, error: GENERIC };
  return call("delete_message", { message: id });
}

export async function deleteMyMessages(): Promise<Result> {
  return call("delete_my_messages");
}
