"use server";

// Asking friends for a car, and offering yours (supabase/migrations/012_car_requests.sql)
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/cars";
import { MAX_REQUESTS } from "@/lib/request-limits";

const GENERIC = "Couldn't do that right now. Try again.";
const NOT_SET_UP = "Car requests aren't set up in the database yet. Run supabase/migrations/012_car_requests.sql in Supabase.";
type Result = { ok: boolean; error?: string };

const ERRORS: Record<string, string> = {
  already: "You're already asking for that car.",
  limit: `You can ask for ${MAX_REQUESTS} cars at a time. Remove one first.`,
  invalid: "Check the car's name and year.",
  no_username: "Pick a username first.",
  gone: "They aren't looking for this car any more.",
  unavailable: "That car isn't in your garage any more.",
  passed: "They said no thanks to your offer.",
};

async function call(fn: string, args: Record<string, unknown>): Promise<Result> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/");
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    console.error(`${fn}:`, error.message);
    return { ok: false, error: error.code === "PGRST202" ? NOT_SET_UP : GENERIC };
  }
  if (typeof data === "string" && data !== "asked" && data !== "offered") return { ok: false, error: ERRORS[data] ?? GENERIC };
  revalidatePath("/", "layout"); // the lists and the badge
  return { ok: true };
}

const optional = (v: unknown) => String(v ?? "").trim() || null;

export async function askForCar(input: { name: string; series?: string | null; year?: string | number | null; note?: string }): Promise<Result> {
  const name = String(input?.name ?? "").trim();
  const year = optional(input?.year);
  if (!name || (year && !/^\d{4}$/.test(year))) return { ok: false, error: ERRORS.invalid };
  return call("ask_for_car", { name, series: optional(input.series), year: year && Number(year), note: optional(input.note) });
}

export async function offerCar(request: string, car: string): Promise<Result> {
  if (!isUuid(String(request)) || !isUuid(String(car))) return { ok: false, error: GENERIC };
  return call("offer_car", { request, car });
}

// remove: stop asking · take_back: my offer · pass: no thanks to theirs
const SIMPLE = { remove: ["remove_request", "request"], take_back: ["take_back_offer", "request"], pass: ["pass_offer", "offer"] } as const;

export async function changeRequest(action: keyof typeof SIMPLE, id: string): Promise<Result> {
  if (!Object.hasOwn(SIMPLE, action) || !isUuid(String(id))) return { ok: false, error: GENERIC };
  const [fn, arg] = SIMPLE[action];
  return call(fn, { [arg]: id });
}
