import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isGuest } from "@/lib/guest";
import type { NavUser } from "@/components/ui";

// Signed-in user + profile, read once per request
export const getNavUser = cache(async (): Promise<NavUser | null> => {
  if (await isGuest()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const meta = data.user.user_metadata ?? {};
  type Profile = {
    display_name: string | null;
    avatar_url: string | null;
    username?: string | null;
    avatar?: string | null;
    username_changed_at?: string | null;
  };
  const full = await supabase
    .from("profiles")
    .select("display_name, avatar_url, username, avatar, username_changed_at")
    .eq("id", data.user.id)
    .maybeSingle();
  // Usernames not set up in the database yet (migration 005): carry on without them
  const ready = !full.error;
  const profile: Profile | null = ready
    ? full.data
    : (await supabase.from("profiles").select("display_name, avatar_url").eq("id", data.user.id).maybeSingle()).data;
  const email = data.user.email ?? "";
  // Never show the email as a name: other users will see names
  const named = (v: unknown) => (typeof v === "string" && v && v !== email ? v : null);
  return {
    name: named(profile?.display_name) ?? named(meta.full_name) ?? named(meta.name) ?? "",
    email,
    avatarUrl: profile?.avatar_url ?? meta.avatar_url ?? null,
    username: profile?.username ?? null,
    avatar: profile?.avatar ?? null,
    usernameChangedAt: profile?.username_changed_at ?? null,
    isNew: Date.now() - Date.parse(data.user.created_at) < 14 * 86_400_000,
    needsUsername: ready && !profile?.username,
  };
});
