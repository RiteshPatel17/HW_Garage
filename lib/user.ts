import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { NavUser } from "@/components/ui";

// Signed-in user + profile, read once per request
export const getNavUser = cache(async (): Promise<NavUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", data.user.id)
    .maybeSingle();
  const meta = data.user.user_metadata ?? {};
  return {
    name: profile?.display_name ?? meta.full_name ?? meta.name ?? data.user.email ?? "",
    email: data.user.email ?? "",
    avatarUrl: profile?.avatar_url ?? meta.avatar_url ?? null,
  };
});
