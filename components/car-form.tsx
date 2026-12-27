"use client";

import { cleanPhoto } from "@/lib/photo";
import { useActionState, useRef, useState } from "react";
import { saveCar, type FormState } from "@/app/(app)/actions";
import { createClient } from "@/lib/supabase/client";
import {
  CONDITION_LABEL,
  CONDITIONS,
  formatMoney,
  STATUS_LABEL,
  STATUSES,
  type Car,
  type Currency,
  type CarType,
  type Status,
} from "@/lib/cars";
import { CameraIcon, ChevronIcon, CloseIcon, MinusIcon, PlusIcon, SearchIcon } from "./icons";
import { CarImage, TypeOptions } from "./ui";
import { priceFor, type DefaultPrices } from "@/lib/prices";
import { askToSignUp, useGuest } from "./guest";

// Collapsible card: tap the header to open or close it; while closed it shows a one-line summary.
// Fields inside a closed section are still submitted with the form.
export function Section({
  title,
  summary,
  open,
  children,
}: {
  title: string;
  summary: string;
  open: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={open} className="card group">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl p-4 select-none sm:px-6 [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-accent">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          <span className="block truncate text-sm text-muted group-open:hidden">{summary}</span>
        </span>
        <ChevronIcon className="shrink-0 text-subtle transition-transform group-open:rotate-90" />
      </summary>
      <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2 sm:px-6 sm:pb-6">{children}</div>
    </details>
  );
}

function Field({
  label,
  name,
  wide,
  invalid,
  ...props
}: { label: string; name: string; wide?: boolean; invalid?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={name} className="label">
        {label}
        {props.required && <span aria-hidden="true"> *</span>}
      </label>
      <input
        id={name}
        name={name}
        className={`field ${invalid ? "border-danger" : ""}`}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? "form-error" : undefined}
        {...props}
      />
    </div>
  );
}

// Pill-style single choice (radio buttons under the hood)
function Choice<T extends string>({
  label,
  name,
  options,
  labels,
  value,
  onChange,
}: {
  label: string;
  name: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="label">{label}</legend>
      <div className={`grid gap-1 rounded-xl border border-line bg-bg p-1 ${options.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
        {options.map((o) => (
          <label
            key={o}
            className={`flex h-10 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
              value === o ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o}
              checked={value === o}
              onChange={() => onChange(o)}
              className="sr-only"
            />
            {labels[o]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Fields a new car can start with (from a found wishlist item or the wiki catalog)
export type CarDefaults = Partial<Pick<Car, "name" | "series" | "year" | "type" | "toy_number" | "case_letter" | "colour" | "notes" | "photo_url" | "wiki_url">>;

const MAX_QUANTITY = 9999;

export function CarForm({
  car,
  defaults,
  currency,
  prices,
  line,
}: {
  car?: Car;
  defaults?: CarDefaults;
  currency: Currency;
  prices?: DefaultPrices; // new cars: purchase price pre-filled by series / type
  line?: string | null; // catalog line of a picked car ("Car Culture"), for its price
}) {
  const start: CarDefaults | undefined = car ?? defaults;
  const startType: CarType = start?.type ?? "mainline";
  // A picked catalog car is priced by its line; changing the type falls back to the type's price
  const defaultPrice = (t: string) =>
    car ? null : priceFor(prices, { line: t === startType ? line : null, type: t as CarType });
  const [state, formAction, saving] = useActionState<FormState, FormData>(saveCar, undefined);
  const [status, setStatus] = useState<Status>(car?.status ?? "in_collection");
  const [condition, setCondition] = useState(car?.condition ?? "carded");
  const [quantity, setQuantity] = useState(car?.quantity ?? 1);
  const [photo, setPhoto] = useState(start?.photo_url ?? "");
  const [imageSource, setImageSource] = useState(car?.image_source ?? (defaults?.photo_url ? "wiki" : "none"));
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  // After a failed save React resets the form, so refill it with what was typed
  const v = state?.values;
  const val = (k: string, fallback: string | number | null | undefined) => v?.[k] ?? fallback ?? "";
  const invalid = (k: string) => state?.field === k;

  // Live copy of the typed values, for the closed sections' summaries (reset whenever a save answers)
  const [typed, setTyped] = useState<{ for: FormState; values: Record<string, string> }>({ for: undefined, values: {} });
  const now = (k: string, fallback: string | number | null | undefined) =>
    String((typed.for === state ? typed.values[k] : undefined) ?? val(k, fallback)).trim();
  const price = (k: string, fallback: number | null | undefined) => (now(k, fallback) ? formatMoney(Number(now(k, fallback)), currency) : "");

  const detailsSummary = [now("name", start?.name), now("series", start?.series), now("year", start?.year)].filter(Boolean).join(" · ");
  const startPrice = car ? car.purchase_price : defaultPrice(startType);
  const inventorySummary = [CONDITION_LABEL[condition], `Qty ${quantity}`, price("purchase_price", startPrice) && `Paid ${price("purchase_price", startPrice)}`]
    .filter(Boolean)
    .join(" · ");
  const statusPrice =
    status === "for_sale" ? price("asking_price", car?.asking_price) : status === "sold" ? price("sold_price", car?.sold_price) : "";
  const notesSummary = now("notes", start?.notes);

  // Upload a cleaned copy straight to Supabase Storage: car-photos/<user_id>/<random>.jpg
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError("");
    e.target.value = ""; // allow picking the same file again
    if (!ALLOWED_TYPES.includes(file.type)) return setUploadError("Please choose a JPEG, PNG or WebP image.");
    if (file.size > 25 * 1024 * 1024) return setUploadError("Photo must be under 25 MB.");
    setUploading(true);
    // Never the original file: it can say where the photo was taken
    const photo = await cleanPhoto(file).catch(() => null);
    if (!photo) {
      setUploading(false);
      return setUploadError("Couldn't open that photo. Please try another one.");
    }
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setUploading(false);
      return setUploadError("Please sign in again.");
    }
    const path = `${auth.user.id}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("car-photos").upload(path, photo, { contentType: "image/jpeg" });
    setUploading(false);
    if (error) {
      console.error("upload:", error.message);
      return setUploadError("Upload failed. Please try again.");
    }
    setPhoto(supabase.storage.from("car-photos").getPublicUrl(path).data.publicUrl);
    setImageSource("upload");
  }

  // Look the car up on the wiki by its toy number (that exact release), else by the name typed so far
  const guest = useGuest();
  const askForPhoto = () => askToSignUp({ title: "Sign up to add photos" });
  const [finding, setFinding] = useState(false);
  async function findPhoto(e: React.MouseEvent<HTMLButtonElement>) {
    if (guest) return askForPhoto();
    const field = (k: string) => (e.currentTarget.form?.elements.namedItem(k) as HTMLInputElement | null)?.value.trim() ?? "";
    const name = field("name");
    const toy = field("toy_number");
    setUploadError("");
    if (!name) return setUploadError("Type the car's name first, then search.");
    setFinding(true);
    try {
      const res = await fetch(`/api/catalog/photo?${new URLSearchParams({ name, toy })}`);
      const body = (await res.json()) as { photo?: string | null; error?: string };
      if (!res.ok) return setUploadError(body.error ?? "Couldn't search right now.");
      if (!body.photo) return setUploadError(`No photo found for "${name}". Try the model name, or add your own.`);
      setPhoto(body.photo);
      setImageSource("wiki");
    } catch {
      setUploadError("Couldn't search right now.");
    } finally {
      setFinding(false);
    }
  }

  const money = { type: "number", inputMode: "decimal" as const, step: "0.01", min: "0", placeholder: "0.00" };

  return (
    <form
      data-adds="car"
      action={formAction}
      onChange={(e) => {
        const values: Record<string, string> = {};
        for (const [k, v] of new FormData(e.currentTarget)) if (typeof v === "string") values[k] = v;
        setTyped({ for: state, values });
      }}
      // A field that fails browser validation inside a closed section: open it so the message can show
      onInvalidCapture={(e) => (e.target as HTMLElement).closest("details")?.setAttribute("open", "")}
      className="space-y-4"
    >
      {car && <input type="hidden" name="id" value={car.id} />}
      <input type="hidden" name="photo_url" value={photo} />
      <input type="hidden" name="image_source" value={imageSource} />
      <input type="hidden" name="wiki_url" value={start?.wiki_url ?? ""} />

      {/* Photo */}
      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-6">
        <CarImage src={photo || null} alt={photo ? `Photo of ${start?.name || "this car"}` : ""} className="aspect-[4/3] w-full shrink-0 rounded-xl sm:w-48" />
        <div className="flex-1">
          <h2 className="font-semibold">Photo</h2>
          <p className="mt-1 text-sm text-muted">Take a photo, upload one (JPEG, PNG or WebP, up to 5 MB) or find it on the wiki.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => (guest ? askForPhoto() : fileRef.current?.click())} disabled={uploading} className="btn btn-ghost">
              <CameraIcon width={18} height={18} />
              {uploading ? "Uploading…" : photo ? "Change photo" : "Add photo"}
            </button>
            <button type="button" onClick={findPhoto} disabled={finding} className="btn btn-ghost">
              <SearchIcon width={18} height={18} />
              {finding ? "Searching…" : "Find on wiki"}
            </button>
            {photo && (
              <button
                type="button"
                onClick={() => {
                  setPhoto("");
                  setImageSource("none");
                }}
                className="btn btn-ghost text-muted"
              >
                <CloseIcon width={18} height={18} /> Remove
              </button>
            )}
          </div>
          <p role="alert" className="mt-2 text-sm text-danger empty:hidden">
            {uploadError}
          </p>
          {/* capture="environment" opens the back camera on phones */}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={onFile}
            className="hidden"
          />
        </div>
      </div>

      {/* Open what still needs filling in: details when there's no name yet, plus any section with an error */}
      <Section
        title="Details"
        summary={detailsSummary || "Name, series, year, toy number…"}
        open={!start?.name || ["name", "year"].includes(state?.field ?? "")}
      >
        <Field label="Name" name="name" wide required maxLength={120} invalid={invalid("name")} defaultValue={val("name", start?.name)} placeholder="e.g. '67 Camaro" autoComplete="off" />
        <Field label="Series" name="series" maxLength={120} defaultValue={val("series", start?.series)} placeholder="e.g. HW Dream Garage" />
        <Field label="Year" name="year" type="number" inputMode="numeric" min={1968} max={2100} invalid={invalid("year")} defaultValue={val("year", start?.year)} placeholder="e.g. 2024" />
        <Field label="Toy number" name="toy_number" maxLength={20} defaultValue={val("toy_number", start?.toy_number)} placeholder="e.g. HKG94" />
        <Field label="Case" name="case_letter" maxLength={1} autoCapitalize="characters" autoComplete="off" defaultValue={val("case_letter", start?.case_letter)} placeholder="e.g. C" />
        <Field label="Colour" name="colour" maxLength={60} defaultValue={val("colour", start?.colour)} placeholder="e.g. Spectraflame red" />
        <div className="sm:col-span-2">
          <label htmlFor="type" className="label">
            Type
          </label>
          <select
            id="type"
            name="type"
            defaultValue={val("type", startType)}
            className="field"
            onFocus={(e) => (e.currentTarget.dataset.prev = e.currentTarget.value)}
            onChange={(e) => {
              // New car: swap in the new type's default price, unless a price was typed in
              const priceField = e.currentTarget.form?.elements.namedItem("purchase_price") as HTMLInputElement | null;
              const prev = e.currentTarget.dataset.prev ?? startType;
              e.currentTarget.dataset.prev = e.currentTarget.value;
              if (car || !priceField) return;
              const was = defaultPrice(prev);
              if (priceField.value === "" || Number(priceField.value) === was) {
                priceField.value = defaultPrice(e.currentTarget.value)?.toString() ?? "";
              }
            }}
          >
            <TypeOptions />
          </select>
        </div>
      </Section>

      <Section title="Inventory" summary={inventorySummary} open={state?.field === "purchase_price"}>
        <Choice label="Condition" name="condition" options={CONDITIONS} labels={CONDITION_LABEL} value={condition} onChange={setCondition} />
        <div role="group" aria-labelledby="quantity-label">
          <span id="quantity-label" className="label">
            Quantity
          </span>
          <div className="flex h-11 items-center justify-between rounded-xl border border-line bg-bg">
            <button type="button" onClick={() => setQuantity((q) => Math.max(0, q - 1))} className="icon-btn" aria-label="Decrease quantity">
              <MinusIcon />
            </button>
            <input
              name="quantity"
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_QUANTITY}
              value={quantity}
              onChange={(e) => setQuantity(Math.min(MAX_QUANTITY, Math.max(0, Number(e.target.value) || 0)))}
              aria-label="Quantity"
              className="w-16 bg-transparent text-center text-base font-medium tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
            <button type="button" onClick={() => setQuantity((q) => Math.min(MAX_QUANTITY, q + 1))} className="icon-btn" aria-label="Increase quantity">
              <PlusIcon />
            </button>
          </div>
        </div>
        <Field
          label={`Purchase price (${currency})`}
          name="purchase_price"
          defaultValue={val("purchase_price", car ? car.purchase_price : defaultPrice(startType))}
          {...money}
        />
      </Section>

      <Section
        title="Status"
        summary={[STATUS_LABEL[status], statusPrice].filter(Boolean).join(" · ")}
        open={["asking_price", "sold_price"].includes(state?.field ?? "")}
      >
        <Choice label="Where is it?" name="status" options={STATUSES} labels={STATUS_LABEL} value={status} onChange={setStatus} />
        {status === "for_sale" && (
          <Field label={`Asking price (${currency})`} name="asking_price" defaultValue={val("asking_price", car?.asking_price)} {...money} />
        )}
        {status === "sold" && (
          <Field label={`Sold for (${currency})`} name="sold_price" defaultValue={val("sold_price", car?.sold_price)} {...money} />
        )}
      </Section>

      <Section title="Notes" summary={notesSummary || "Add a note"} open={false}>
        <div className="sm:col-span-2">
          <label htmlFor="notes" className="sr-only">
            Notes
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={4}
            maxLength={2000}
            defaultValue={val("notes", start?.notes)}
            placeholder="Anything worth remembering — where you found it, card damage, trades…"
            className="field"
          />
        </div>
      </Section>

      {state?.error && (
        <p id="form-error" role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {state.error}
        </p>
      )}

      {/* Sticky save bar so the button is always reachable on phones */}
      <div className={`sticky ${car ? "bottom-0" : "bottom-[calc(4rem+env(safe-area-inset-bottom))] lg:bottom-0"} z-10 -mx-4 border-t border-line bg-bg/90 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none`}>
        <button type="submit" disabled={saving || uploading} className="btn btn-primary w-full sm:w-auto sm:px-8">
          {saving ? "Saving…" : car ? "Save changes" : "Add to collection"}
        </button>
      </div>
    </form>
  );
}
