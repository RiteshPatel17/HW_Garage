// Friends: who you're connected to, as the database functions return it (migrations/006_friends.sql)
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isGuest } from "@/lib/guest";
import { getUnread } from "@/lib/chat";

export type Relation = "friend" | "incoming" | "sent";

export type Friend = {
  friendshipId: string;
  relation: Relation;
  since: string;
  userId: string;
  username: string;
  name: string | null; // only for friends
  avatar: string | null;
  avatarUrl: string | null;
};

export type FoundUser = {
  id: string;
  username: string;
  avatar: string | null;
  avatarUrl: string | null;
  relation: Relation | "none" | "self" | "blocked";
};

export type BlockedUser = { id: string; username: string; avatar: string | null };

// null when friends aren't set up in the database yet (migration 006 not run)
export const getFriends = cache(async (): Promise<Friend[] | null> => {
  if (await isGuest()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_friends");
  if (error) {
    console.error("my_friends:", error.message);
    return null;
  }
  return (data as Record<string, string | null>[]).map((r) => ({
    friendshipId: r.friendship_id!,
    relation: r.relation as Relation,
    since: r.since!,
    userId: r.user_id!,
    username: r.username!,
    name: r.display_name,
    avatar: r.avatar,
    avatarUrl: r.avatar_url,
  }));
});

// People you blocked (none until migration 011 is run)
export async function getBlocked(): Promise<BlockedUser[]> {
  if (await isGuest()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_blocks");
  if (error) {
    console.error("my_blocks:", error.message);
    return [];
  }
  return (data as Record<string, string | null>[]).map((r) => ({ id: r.user_id!, username: r.username!, avatar: r.avatar }));
}

// Requests waiting for you, for the menu badge (0 if anything goes wrong)
export async function getFriendRequestCount(): Promise<number> {
  if (await isGuest()) return 0;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("friend_request_count");
  return error ? 0 : Number(data) || 0;
}

// Requests and unread messages together: the number next to Friends in the menu
export async function getFriendsBadge(): Promise<number> {
  const [requests, unread] = await Promise.all([getFriendRequestCount(), getUnread()]);
  return requests + Object.values(unread ?? {}).reduce((a, b) => a + b, 0);
}
