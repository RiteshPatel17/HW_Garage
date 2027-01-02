"use server";

// Private chat between friends (supabase/migrations/013_chat.sql)
import { call, INVALID, type Result } from "@/lib/call";
import { isUuid } from "@/lib/cars";
import { MAX_MESSAGE } from "@/lib/chat-types";

const SCRIPT = "013_chat.sql";
const ERRORS: Record<string, string> = {
  not_friends: "You can only message friends.",
  invalid: `Write something first, up to ${MAX_MESSAGE.toLocaleString("en-US")} characters.`,
  unavailable: "That car isn't in your garage any more.",
  limit: "You're sending a lot of messages. Wait a bit, then try again.",
};

export async function sendMessage(username: string, body: string, car: string | null = null): Promise<Result> {
  if (car !== null && !isUuid(String(car))) return { ok: false, error: ERRORS.unavailable };
  return call("send_message", { name: String(username), body: String(body ?? ""), car }, SCRIPT, ERRORS);
}

// upto: the time of the newest message on screen
export const readChat = async (username: string, upto: string) =>
  Number.isNaN(Date.parse(String(upto))) ? INVALID : call("read_chat", { name: String(username), upto }, SCRIPT);

export const deleteMessage = async (id: string) => (isUuid(String(id)) ? call("delete_message", { message: id }, SCRIPT) : INVALID);

// Private and community messages
export const deleteMyMessages = async () => call("delete_my_messages", {}, SCRIPT);
