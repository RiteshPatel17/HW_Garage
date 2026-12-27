import type { createClient } from "@/lib/supabase/server";

// Daily limits for the routes that cost money or lean on other sites. Counted in the database
// (supabase/migrations/010_security.sql), where nobody can reset their own count.
// "off" = the count couldn't be made: paid routes must not run then.
export async function takeQuota(
  supabase: Awaited<ReturnType<typeof createClient>>,
  kind: "card_scan" | "lookup" | "ebay",
): Promise<"ok" | "used_up" | "off"> {
  const { data, error } = await supabase.rpc("take_quota", { kind });
  if (error) console.error("take_quota:", error.message);
  return error ? "off" : data ? "ok" : "used_up";
}

export const USED_UP = "You've reached today's limit. It starts again tomorrow.";
