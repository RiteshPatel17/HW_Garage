// Runs a database function for a server action and turns its answer into {ok, error}
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Result = { ok: boolean; error?: string };
const GENERIC = "Couldn't do that right now. Try again.";
export const INVALID: Result = { ok: false, error: GENERIC }; // for input the app itself never sends
const FINE = ["sent", "asked", "offered"];

// errors: what to say for the function's other answers. script: the migration it's in
export async function call(fn: string, args: Record<string, unknown>, script: string, errors: Record<string, string> = {}): Promise<Result> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/");
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    console.error(`${fn}:`, error.message);
    return { ok: false, error: error.code === "PGRST202" ? `This isn't set up in the database yet. Run supabase/migrations/${script} in Supabase.` : GENERIC };
  }
  if (data === false || (typeof data === "string" && !FINE.includes(data))) return { ok: false, error: errors[data as string] ?? GENERIC };
  return { ok: true };
}
