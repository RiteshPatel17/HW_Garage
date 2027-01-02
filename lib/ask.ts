// Reads something from a database function that takes nothing. null for visitors, and when it fails
import { createClient } from "@/lib/supabase/server";
import { isGuest } from "@/lib/guest";

export async function ask<T>(fn: string): Promise<T | null> {
  if (await isGuest()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn);
  if (error) console.error(`${fn}:`, error.message);
  return error ? null : (data as T | null);
}
