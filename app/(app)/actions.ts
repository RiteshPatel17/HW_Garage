"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CAR_TYPES, CONDITIONS, PRIORITIES, STATUSES, isCurrency, isUuid, toCaseLetter } from "@/lib/cars";
import { MAX_PRICE, isPrice, isPriceGroup, priceFor } from "@/lib/prices";
import { getSettings } from "@/lib/currency";
import { DELETE_CONFIRM } from "@/lib/site";
import { normalizeUsername, usernameMessage, usernameProblem, type UsernameProblem } from "@/lib/username";
import { isAvatar } from "@/lib/avatars";
import { findModelPhoto } from "@/lib/catalog";
import { takeQuota } from "@/lib/quota";
import { pairPhotos, splitPhotos } from "@/lib/catalog-lines";
import { SHARE_KEYS, type ShareKey } from "@/lib/sharing";

export type FormState =
  | {
      error?: string;
      field?: string; // which input the error belongs to (for aria-invalid)
      values?: Record<string, string>; // what the user typed, so a failed save doesn't wipe the form
      ok?: boolean;
    }
  | undefined;

const GENERIC_ERROR = "Couldn't save right now. Please try again.";

// ---------- input helpers (whitelist + length limits) ----------

const text = (f: FormData, k: string, max = 120) => {
  const v = String(f.get(k) ?? "").trim().slice(0, max);
  return v === "" ? null : v;
};
const num = (f: FormData, k: string, min = 0, max = 1_000_000) => {
  const v = text(f, k, 20);
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
function oneOf<T extends readonly string[]>(list: T, v: string | null, fallback: T[number]): T[number] {
  return v && (list as readonly string[]).includes(v) ? (v as T[number]) : fallback;
}

// Photos may only come from the Hot Wheels wiki CDN, or from the signed-in user's own folder
// in our Storage bucket (car-photos/<user id>/…), never another user's upload
const SUPABASE_HOST = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://invalid.local").host;
const WIKI_IMAGE_HOST = "static.wikia.nocookie.net";

function safePhotoUrl(v: string | null, userId: string) {
  const url = safeUrl(v, [SUPABASE_HOST, WIKI_IMAGE_HOST]);
  if (!url) return null;
  const u = new URL(url);
  if (u.host === WIKI_IMAGE_HOST) {
    // 2-packs keep the second car's photo after the "#": it must be a wiki photo too
    const [first, ...second] = splitPhotos(url);
    return second.length ? pairPhotos(first, second[0]) : first;
  }
  return u.pathname.startsWith(`/storage/v1/object/public/car-photos/${userId}/`) && !u.pathname.includes("..") ? url : null;
}

function safeUrl(v: string | null, hosts?: string[]) {
  if (!v) return null;
  try {
    const u = new URL(v);
    if (u.protocol !== "https:") return null;
    if (hosts && !hosts.includes(u.host)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function formValues(f: FormData) {
  const out: Record<string, string> = {};
  for (const [k, v] of f.entries()) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  return out;
}

// Server actions are public endpoints: confirm who is calling before doing anything.
// (Row Level Security in the database is the second line of defence.)
async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/");
  return { supabase, userId: data.user.id };
}

// Log database errors on the server only; callers show users a generic message
function failed(where: string, error: { message: string } | null) {
  if (error) console.error(`${where}:`, error.message);
  return error != null;
}

// ---------- Cars ----------

function carFromForm(f: FormData, userId: string) {
  const status = oneOf(STATUSES, text(f, "status"), "in_collection");
  const photo_url = safePhotoUrl(text(f, "photo_url", 1500), userId);
  return {
    name: text(f, "name"),
    series: text(f, "series"),
    year: num(f, "year", 1968, 2100),
    toy_number: text(f, "toy_number", 20),
    case_letter: toCaseLetter(text(f, "case_letter", 5)),
    colour: text(f, "colour", 60),
    type: oneOf(CAR_TYPES, text(f, "type"), "mainline"),
    condition: oneOf(CONDITIONS, text(f, "condition"), "carded"),
    quantity: Math.round(num(f, "quantity", 0, 9999) ?? 1),
    purchase_price: num(f, "purchase_price"),
    notes: text(f, "notes", 2000),
    photo_url,
    image_source: photo_url ? (text(f, "image_source") === "wiki" ? "wiki" : "upload") : "none",
    wiki_url: safeUrl(text(f, "wiki_url", 500), ["hotwheels.fandom.com"]),
    status,
    asking_price: status === "for_sale" ? num(f, "asking_price") : null,
    sold_price: status === "sold" ? num(f, "sold_price") : null,
    sold_at: status === "sold" ? new Date().toISOString() : null,
  };
}

export async function saveCar(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase, userId } = await requireUser();
  const values = formValues(f);
  const car = carFromForm(f, userId);
  if (!car.name) return { error: "Please enter the car's name.", field: "name", values };
  if (text(f, "year") && car.year == null) {
    return { error: "Year should be between 1968 and 2100.", field: "year", values };
  }

  let oldPhoto: string | null = null;
  const id = text(f, "id", 36);
  if (id) {
    if (!isUuid(id)) return { error: GENERIC_ERROR, values };
    // Keep the original sold date if it was already sold
    const { data: prev } = await supabase.from("cars").select("status, sold_at, photo_url, image_source").eq("id", id).maybeSingle();
    oldPhoto = prev?.photo_url ?? null;
    if (prev?.status === "sold" && car.status === "sold") car.sold_at = prev.sold_at;
    // A car you got in a trade keeps the photo its last owner uploaded
    if (prev?.photo_url && !car.photo_url && text(f, "photo_url", 1500) === prev.photo_url) {
      car.photo_url = prev.photo_url;
      car.image_source = prev.image_source;
    }
  }
  const { error } = await withCaseFallback(car, (row) =>
    id ? supabase.from("cars").update(row).eq("id", id) : supabase.from("cars").insert(row),
  );
  // 23514 = the status check doesn't know "for_trade" yet (migration 007 not run)
  if (error?.code === "23514" && car.status === "for_trade") {
    return { error: "\"For trade\" isn't set up in the database yet. Run supabase/migrations/007_friend_garage.sql in Supabase.", values };
  }
  if (failed("saveCar", error)) return { error: GENERIC_ERROR, values };
  if (oldPhoto !== car.photo_url) await dropPhoto(supabase, userId, oldPhoto);
  revalidatePath("/", "layout");
  redirect("/collection");
}

// Remove a car and stay on the page (the quick card on the collection)
export async function removeCar(id: string): Promise<{ ok: boolean }> {
  if (!isUuid(id)) return { ok: false };
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("cars").delete().eq("id", id).select("photo_url");
  if (failed("removeCar", error)) return { ok: false };
  await dropPhoto(supabase, userId, data?.[0]?.photo_url);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteCar(id: string) {
  await removeCar(id);
  redirect("/collection");
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Delete an uploaded photo nobody needs any more, so its link stops working.
// Kept while another of your cars or one of your trades still shows it.
async function dropPhoto(supabase: Supabase, userId: string, url: string | null | undefined) {
  const folder = `https://${SUPABASE_HOST}/storage/v1/object/public/car-photos/${userId}/`;
  if (!url?.startsWith(folder)) return;
  const [cars, trades] = await Promise.all([
    supabase.from("cars").select("id").eq("photo_url", url).limit(1),
    supabase.from("trade_items").select("id").eq("photo_url", url).limit(1),
  ]);
  if (cars.error || trades.error || cars.data.length || trades.data.length) return;
  failed("dropPhoto", (await supabase.storage.from("car-photos").remove([`${userId}/${url.slice(folder.length)}`])).error);
}

// Until migration 004 is run the cars table has no case_letter column: save without it rather than fail
async function withCaseFallback<T extends { error: { code?: string; message: string } | null }>(
  car: ReturnType<typeof carFromForm>,
  write: (row: Partial<ReturnType<typeof carFromForm>>) => PromiseLike<T>,
): Promise<T> {
  const result = await write(car);
  const e = result.error;
  if (e && (e.code === "PGRST204" || e.code === "42703") && e.message.includes("case_letter")) {
    console.error("cars.case_letter missing: run supabase/migrations/004_case_letter.sql");
    const rest: Partial<typeof car> = { ...car };
    delete rest.case_letter;
    return write(rest);
  }
  return result;
}

// Compare-and-swap: only write if nobody changed the quantity since we read it (another tab,
// another device, a fast double tap), otherwise read again. Keeps every +/- tap counted.
// Returns the quantity now saved, or null if the car is gone or the write failed.
async function bumpQuantity(supabase: Supabase, id: string, delta: number) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data } = await supabase.from("cars").select("quantity").eq("id", id).maybeSingle();
    if (!data) return null;
    const next = Math.min(9999, Math.max(0, data.quantity + delta));
    if (next === data.quantity) return next;
    const { data: written, error } = await supabase
      .from("cars")
      .update({ quantity: next })
      .eq("id", id)
      .eq("quantity", data.quantity)
      .select("id");
    if (failed("bumpQuantity", error)) return null;
    if (written?.length) return next;
  }
  return null;
}

// One more or one fewer. Returns the quantity now saved, or null if it couldn't be.
export async function stepQuantity(id: string, delta: number): Promise<number | null> {
  if (!isUuid(id) || (delta !== 1 && delta !== -1)) return null;
  const { supabase } = await requireUser();
  const quantity = await bumpQuantity(supabase, id, delta);
  revalidatePath("/", "layout");
  return quantity;
}

export async function changeQuantity(id: string, delta: number) {
  await stepQuantity(id, delta);
}

export type QuickAddResult = { ok: true; id: string; quantity: number } | { ok: false; error: string };

// One tap from the catalog: save the car to the collection (carded, qty 1, in collection).
// If the same car is already there, count one more instead of adding a duplicate.
export async function quickAddCar(input: Record<string, unknown>): Promise<QuickAddResult> {
  const { supabase, userId } = await requireUser();
  // Run the input through the same whitelist and limits as the form
  const f = new FormData();
  for (const k of ["name", "series", "year", "toy_number", "case_letter", "colour", "notes", "type", "photo_url", "wiki_url"]) {
    const v = input?.[k];
    if (typeof v === "string" || typeof v === "number") f.set(k, String(v));
  }
  f.set("image_source", "wiki");
  const car = carFromForm(f, userId);
  // Priced by its line (Car Culture, Boulevard…), falling back to its type
  const line = typeof input?.line === "string" ? input.line : null;
  car.purchase_price = priceFor((await getSettings()).prices, { line, type: car.type });
  if (!car.name) return { ok: false, error: "This car has no name." };

  let match = supabase.from("cars").select("id").eq("name", car.name).neq("status", "sold");
  match = car.toy_number ? match.eq("toy_number", car.toy_number) : car.year ? match.eq("year", car.year) : match;
  const { data: existing } = await match.order("created_at").limit(1).maybeSingle();

  let result: QuickAddResult;
  if (existing) {
    const quantity = await bumpQuantity(supabase, existing.id, 1);
    result = quantity == null ? { ok: false, error: GENERIC_ERROR } : { ok: true, id: existing.id, quantity };
  } else {
    const { data, error } = await withCaseFallback(car, (row) => supabase.from("cars").insert(row).select("id").single());
    result = failed("quickAddCar", error) || !data ? { ok: false, error: GENERIC_ERROR } : { ok: true, id: data.id, quantity: car.quantity };
  }
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

// ---------- Wishlist ----------

export async function addWish(_prev: FormState, f: FormData): Promise<FormState> {
  const values = formValues(f);
  const name = text(f, "name");
  if (!name) return { error: "Please enter a name.", field: "name", values };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("wishlist").insert({
    name,
    series: text(f, "series"),
    year: num(f, "year", 1968, 2100),
    type: oneOf(CAR_TYPES, text(f, "type"), "mainline"),
    priority: oneOf(PRIORITIES, text(f, "priority"), "medium"),
  });
  if (failed("addWish", error)) return { error: GENERIC_ERROR, values };
  revalidatePath("/wishlist");
  return { ok: true };
}

export type QuickWishResult = { ok: true; id: string } | { ok: false; error: string };

// The heart in the car search: put a catalog car on the wishlist (once)
export async function quickAddWish(input: Record<string, unknown>): Promise<QuickWishResult> {
  const { supabase, userId } = await requireUser();
  const f = new FormData();
  for (const k of ["name", "series", "year", "type", "photo_url"]) {
    const v = input?.[k];
    if (typeof v === "string" || typeof v === "number") f.set(k, String(v));
  }
  const wish = {
    name: text(f, "name"),
    series: text(f, "series"),
    year: num(f, "year", 1968, 2100),
    type: oneOf(CAR_TYPES, text(f, "type"), "mainline"),
  };
  if (!wish.name) return { ok: false, error: "This car has no name." };

  let match = supabase.from("wishlist").select("id").eq("name", wish.name).eq("type", wish.type).eq("found", false);
  match = wish.series ? match.eq("series", wish.series) : match.is("series", null);
  match = wish.year ? match.eq("year", wish.year) : match.is("year", null);
  const { data: existing } = await match.limit(1).maybeSingle();
  if (existing) return { ok: true, id: existing.id };

  const add = (row: object) => supabase.from("wishlist").insert(row).select("id").single();
  let { data, error } = await add({ ...wish, photo_url: safePhotoUrl(text(f, "photo_url", 1500), userId) });
  if (error?.code === "PGRST204") ({ data, error } = await add(wish)); // photos not set up yet (migration 015)
  if (failed("quickAddWish", error) || !data) return { ok: false, error: GENERIC_ERROR };
  revalidatePath("/", "layout");
  return { ok: true, id: data.id };
}

export async function updateWish(id: string, change: { found?: boolean; priority?: string }): Promise<{ ok: boolean }> {
  const set: { found?: boolean; priority?: string } = {};
  if (typeof change?.found === "boolean") set.found = change.found;
  if ((PRIORITIES as readonly string[]).includes(change?.priority ?? "")) set.priority = change.priority;
  if (!isUuid(id) || !Object.keys(set).length) return { ok: false };
  const { supabase } = await requireUser();
  if (failed("updateWish", (await supabase.from("wishlist").update(set).eq("id", id)).error)) return { ok: false };
  revalidatePath("/wishlist");
  return { ok: true };
}

export async function deleteWish(id: string): Promise<{ ok: boolean }> {
  if (!isUuid(id)) return { ok: false };
  const { supabase } = await requireUser();
  if (failed("deleteWish", (await supabase.from("wishlist").delete().eq("id", id)).error)) return { ok: false };
  revalidatePath("/wishlist");
  return { ok: true };
}

// Looks up wiki photos for a few wishes that don't have one yet. The page asks again while there are more.
export async function findWishPhotos() {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("wishlist").select("id, name").is("photo_url", null).order("created_at", { ascending: false }).limit(6);
  const saved = await Promise.all(
    (data ?? []).map(async (w) => {
      if ((await takeQuota(supabase, "lookup")) !== "ok") return false;
      const photo = await findModelPhoto(w.name).catch(() => undefined);
      if (photo === undefined) return false; // the wiki didn't answer: try again another time
      return !failed("findWishPhotos", (await supabase.from("wishlist").update({ photo_url: photo ?? "" }).eq("id", w.id)).error);
    }),
  );
  if (saved.includes(true)) revalidatePath("/wishlist");
}

// ---------- What a car is worth ----------

// One value per car per day: saving again the same day replaces it
export async function saveCarValue(carId: string, value: number): Promise<{ ok: boolean; error?: string }> {
  if (!isUuid(carId)) return { ok: false, error: GENERIC_ERROR };
  if (!isPrice(value)) return { ok: false, error: `Value should be a number from 0 to ${MAX_PRICE.toLocaleString("en-US")}.` };
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("car_values")
    .upsert(
      { car_id: carId, value: Math.round(value * 100) / 100, noted_on: new Date().toISOString().slice(0, 10) },
      { onConflict: "car_id,noted_on" },
    );
  if (failed("saveCarValue", error)) return { ok: false, error: GENERIC_ERROR };
  revalidatePath(`/cars/${carId}`);
  return { ok: true };
}

// ---------- Username and avatar ----------

// The database functions/columns from migrations/005_usernames.sql aren't there yet
const NOT_SET_UP = "Usernames aren't set up in the database yet. Run supabase/migrations/005_usernames.sql in Supabase.";
const missingSetup = (code?: string) => code === "PGRST202" || code === "42883" || code === "42703" || code === "PGRST204";

// Is this username free for the signed-in user? Used while typing.
export async function checkUsername(raw: string): Promise<{ name: string; ok: boolean; message?: string }> {
  const name = normalizeUsername(raw);
  const problem = usernameProblem(name);
  if (problem) return { name, ok: false, message: usernameMessage(problem, name) };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("username_available", { name });
  if (error) {
    failed("checkUsername", error);
    return { name, ok: false, message: missingSetup(error.code) ? NOT_SET_UP : "Couldn't check that name. Try again." };
  }
  return data ? { name, ok: true } : { name, ok: false, message: usernameMessage("taken", name) };
}

export async function saveUsername(raw: string): Promise<{ ok: boolean; error?: string; name?: string }> {
  const name = normalizeUsername(raw);
  const problem = usernameProblem(name);
  if (problem) return { ok: false, error: usernameMessage(problem, name) };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("set_username", { name });
  if (error) {
    failed("saveUsername", error);
    return { ok: false, error: missingSetup(error.code) ? NOT_SET_UP : "Couldn't save your username. Try again." };
  }
  if (data) return { ok: false, error: usernameMessage(data as UsernameProblem, name) };
  revalidatePath("/", "layout");
  return { ok: true, name };
}

// A car avatar ("coupe.orange"), or null to use the Google photo
export async function saveAvatar(value: string | null): Promise<{ ok: boolean; error?: string }> {
  if (value !== null && !isAvatar(value)) return { ok: false, error: "Pick an avatar from the list." };
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("profiles").update({ avatar: value }).eq("id", userId).select("id");
  failed("saveAvatar", error);
  if (error) return { ok: false, error: missingSetup(error.code) ? NOT_SET_UP : "Couldn't save your avatar. Try again." };
  if (!data?.length) return { ok: false, error: "Couldn't save your avatar. Try again." };
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------- Settings ----------

export async function setCurrency(currency: string): Promise<{ ok: boolean; error?: string }> {
  if (!isCurrency(currency)) return { ok: false, error: "Pick a currency from the list." };
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("profiles").update({ currency }).eq("id", userId).select("id");
  failed("setCurrency", error);
  // 42703 / PGRST204: the profiles.currency column is missing (migration 002 not run yet)
  if (error && (error.code === "42703" || error.code === "PGRST204")) {
    return { ok: false, error: "Currency isn't set up in the database yet. Run supabase/migrations/002_profile_currency.sql in Supabase." };
  }
  if (error || !data?.length) return { ok: false, error: "Couldn't save your currency. Please try again." };
  revalidatePath("/", "layout");
  return { ok: true };
}

// What friends may see on your garage page
export async function setSharing(key: ShareKey, on: boolean): Promise<{ ok: boolean; error?: string }> {
  if (!SHARE_KEYS.includes(key) || typeof on !== "boolean") return { ok: false, error: "That setting isn't valid." };
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("profiles").update({ [key]: on }).eq("id", userId).select("id");
  failed("setSharing", error);
  if (error || !data?.length) return { ok: false, error: "Couldn't save that. Please try again." };
  revalidatePath("/profile");
  revalidatePath("/friends", "layout");
  return { ok: true };
}

// Default purchase price for one product line; null clears it (no default).
export async function setDefaultPrice(group: string, price: number | null): Promise<{ ok: boolean; error?: string }> {
  if (!isPriceGroup(group)) return { ok: false, error: "Pick a series from the list." };
  if (price != null && !isPrice(price)) return { ok: false, error: `Price should be a number from 0 to ${MAX_PRICE.toLocaleString("en-US")}.` };
  const { supabase, userId } = await requireUser();
  const { data: row, error: readError } = await supabase.from("profiles").select("default_prices").eq("id", userId).maybeSingle();
  if (readError && (readError.code === "42703" || readError.code === "PGRST204")) {
    return { ok: false, error: "Default prices aren't set up in the database yet. Run supabase/migrations/002_profile_currency.sql in Supabase." };
  }
  const current = row?.default_prices && typeof row.default_prices === "object" ? (row.default_prices as Record<string, unknown>) : {};
  const next = { ...current, [group]: price == null ? null : Math.round(price * 100) / 100 };
  const { data, error } = await supabase.from("profiles").update({ default_prices: next }).eq("id", userId).select("id");
  if (failed("setDefaultPrice", readError ?? error) || !data?.length) return { ok: false, error: GENERIC_ERROR };
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------- Account ----------

// Permanently delete the signed-in user's account: their uploaded photos (through the Storage API),
// then the account itself (database function; profile, cars and wishlist cascade with it).
export async function deleteAccount(_prev: FormState, f: FormData): Promise<FormState> {
  if (text(f, "confirm", 20) !== DELETE_CONFIRM) {
    return { error: `Type ${DELETE_CONFIRM} to confirm.`, field: "confirm" };
  }
  const { supabase, userId } = await requireUser();

  // Photos live in car-photos/<user id>/. Remove them in pages of 100 until the folder is empty.
  const bucket = supabase.storage.from("car-photos");
  for (let round = 0; round < 50; round++) {
    const { data: files, error } = await bucket.list(userId, { limit: 100 });
    if (failed("deleteAccount list photos", error)) return { error: GENERIC_ERROR };
    if (!files?.length) break;
    const { error: removeError } = await bucket.remove(files.map((file) => `${userId}/${file.name}`));
    if (failed("deleteAccount remove photos", removeError)) return { error: GENERIC_ERROR };
  }

  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    failed("deleteAccount", error);
    // PGRST202: the function doesn't exist yet (migration 003 not run)
    if (error.code === "PGRST202") {
      return { error: "Account deletion isn't set up in the database yet. Run supabase/migrations/003_account_deletion.sql in Supabase." };
    }
    return { error: GENERIC_ERROR };
  }
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/?deleted=1");
}
