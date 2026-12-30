// Private chat between friends, as the database functions return it (migrations/013_chat.sql)
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isGuest } from "@/lib/guest";
import type { ChatPage } from "@/lib/chat-types";

// closed: not friends (any more), or nobody by that name. setup: migration 013 not run yet
export async function getChat(username: string, before: string | null = null): Promise<ChatPage | "closed" | "setup" | "error"> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_with", { name: username, before });
  if (error) {
    console.error("chat_with:", error.message);
    return error.code === "PGRST202" ? "setup" : "error";
  }
  return (data as ChatPage | null) ?? "closed";
}

// {username: unread messages}. null when chat isn't set up yet or can't be loaded: the app hides it
export const getUnread = cache(async (): Promise<Record<string, number> | null> => {
  if (await isGuest()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("chat_unread");
  if (error) console.error("chat_unread:", error.message);
  return error ? null : (data as Record<string, number>);
});
