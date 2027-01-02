"use server";

// Asking friends for a car, and offering yours (supabase/migrations/012_car_requests.sql)
import { revalidatePath } from "next/cache";
import { call, INVALID, type Result } from "@/lib/call";
import { isUuid } from "@/lib/cars";
import { MAX_REQUESTS } from "@/lib/request-limits";

const ERRORS: Record<string, string> = {
  already: "You're already asking for that car.",
  limit: `You can ask for ${MAX_REQUESTS} cars at a time. Remove one first.`,
  invalid: "Check the car's name and year.",
  no_username: "Pick a username first.",
  gone: "They aren't looking for this car any more.",
  unavailable: "That car isn't in your garage any more.",
  passed: "They said no thanks to your offer.",
};

async function change(fn: string, args: Record<string, unknown>): Promise<Result> {
  const r = await call(fn, args, "012_car_requests.sql", ERRORS);
  if (r.ok) revalidatePath("/", "layout"); // the lists and the badge
  return r;
}

const optional = (v: unknown) => String(v ?? "").trim() || null;

export async function askForCar(input: { name: string; series?: string | null; year?: string | number | null; note?: string }): Promise<Result> {
  const name = String(input?.name ?? "").trim();
  const year = optional(input?.year);
  if (!name || (year && !/^\d{4}$/.test(year))) return { ok: false, error: ERRORS.invalid };
  return change("ask_for_car", { name, series: optional(input.series), year: year && Number(year), note: optional(input.note) });
}

export async function offerCar(request: string, car: string): Promise<Result> {
  if (!isUuid(String(request)) || !isUuid(String(car))) return INVALID;
  return change("offer_car", { request, car });
}

// remove: stop asking · take_back: my offer · pass: no thanks to theirs
const SIMPLE = { remove: ["remove_request", "request"], take_back: ["take_back_offer", "request"], pass: ["pass_offer", "offer"] } as const;

export async function changeRequest(action: keyof typeof SIMPLE, id: string): Promise<Result> {
  if (!Object.hasOwn(SIMPLE, action) || !isUuid(String(id))) return INVALID;
  const [fn, arg] = SIMPLE[action];
  return change(fn, { [arg]: id });
}
