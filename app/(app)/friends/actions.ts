"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/cars";
import { normalizeUsername } from "@/lib/username";
import type { FoundUser } from "@/lib/friends";

const NOT_SET_UP = "Friends aren't set up in the database yet. Run supabase/migrations/006_friends.sql in Supabase.";
const missingSetup = (code?: string) => code === "PGRST202" || code === "42883" || code === "42P01";

async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/");
  return supabase;
}

function done() {
  revalidatePath("/friends");
  revalidatePath("/", "layout"); // the request badge in the menu
}

// Look someone up by their exact username
export async function findUser(raw: string): Promise<{ user?: FoundUser; error?: string }> {
  const name = normalizeUsername(raw);
  if (name.length < 3) return { error: "Type their full username." };
  const supabase = await requireUser();
  const { data, error } = await supabase.rpc("find_user", { name });
  if (error) {
    console.error("find_user:", error.message);
    return { error: missingSetup(error.code) ? NOT_SET_UP : "Couldn't search right now. Try again." };
  }
  const row = (data as Record<string, string | null>[])[0];
  if (!row) return { error: `No one is called @${name}. Check the spelling with them.` };
  return {
    user: {
      id: row.id!,
      username: row.username!,
      avatar: row.avatar,
      avatarUrl: row.avatar_url,
      relation: row.relation as FoundUser["relation"],
    },
  };
}

const SENT_MESSAGES: Record<string, string> = {
  sent: "Request sent.",
  accepted: "You're now friends.",
  friends: "You're already friends.",
  pending: "Request already sent.",
  self: "That's you!",
  not_found: "No one has that username.",
  no_username: "Pick your own username first.",
  limit: "You have 50 requests waiting. Wait for some answers first.",
};

export async function sendFriendRequest(raw: string): Promise<{ ok: boolean; message: string; result?: string }> {
  const name = normalizeUsername(raw);
  const supabase = await requireUser();
  const { data, error } = await supabase.rpc("send_friend_request", { name });
  if (error) {
    console.error("send_friend_request:", error.message);
    return { ok: false, message: missingSetup(error.code) ? NOT_SET_UP : "Couldn't send the request. Try again." };
  }
  const result = String(data);
  done();
  return { ok: result === "sent" || result === "accepted", message: SENT_MESSAGES[result] ?? "Done.", result };
}

export async function acceptFriendRequest(id: string): Promise<{ ok: boolean; error?: string }> {
  if (!isUuid(id)) return { ok: false, error: "That request isn't valid." };
  const supabase = await requireUser();
  const { data, error } = await supabase.rpc("accept_friend_request", { request: id });
  if (error) console.error("accept_friend_request:", error.message);
  done();
  return data ? { ok: true } : { ok: false, error: "That request is no longer waiting." };
}

// Decline a request, cancel one you sent, or unfriend: all remove the connection
export async function removeFriendship(id: string): Promise<{ ok: boolean; error?: string }> {
  if (!isUuid(id)) return { ok: false, error: "That isn't valid." };
  const supabase = await requireUser();
  const { error } = await supabase.from("friendships").delete().eq("id", id);
  if (error) {
    console.error("removeFriendship:", error.message);
    return { ok: false, error: "Couldn't do that right now. Try again." };
  }
  done();
  return { ok: true };
}
