// Friends: who you're connected to, as the database functions return it (migrations/006_friends.sql)
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isGuest } from "@/lib/guest";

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
  relation: Relation | "none" | "self";
};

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

// Requests waiting for you, for the menu badge (0 if anything goes wrong)
export async function getFriendRequestCount(): Promise<number> {
  if (await isGuest()) return 0;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("friend_request_count");
  return error ? 0 : Number(data) || 0;
}
