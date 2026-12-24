"use client";

import { useState, useTransition } from "react";
import { saveCarValue } from "@/app/(app)/actions";
import { formatMoney, type Currency } from "@/lib/cars";
import type { Listing } from "@/lib/ebay-links";
import type { CarValue } from "@/lib/data";
import { Section } from "./car-form";
import { CarImage } from "./ui";
import { ExternalIcon } from "./icons";

const day = (d: string) =>
  new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });

function Change({ from, to, currency }: { from: number; to: number; currency: Currency }) {
  const diff = Math.round((to - from) * 100) / 100;
  if (!diff) return <span className="text-subtle">No change</span>;
  return (
    <span className={diff > 0 ? "text-ok" : "text-danger"}>
      {diff > 0 ? "▲" : "▼"} {formatMoney(Math.abs(diff), currency)}
      <span className="sr-only"> {diff > 0 ? "up" : "down"}</span>
    </span>
  );
}

type Load = { status: "idle" | "loading" } | { status: "error"; message: string } | { status: "done"; listings: Listing[]; exact: boolean };

// "eBay price log" dropdown: check the car on eBay, note the price, and see every price noted so far
export function PriceTracker({
  carId,
  values,
  paid,
  currency,
  live,
  soldUrl,
  listedUrl,
}: {
  carId: string;
  values: CarValue[] | null; // newest first; null = migration 008 not run
  paid: number | null;
  currency: Currency;
  live: boolean; // eBay keys are set up
  soldUrl: string;
  listedUrl: string;
}) {
  const [ebay, setEbay] = useState<Load>({ status: "idle" });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, start] = useTransition();
  const latest = values?.[0];

  async function check() {
    setEbay({ status: "loading" });
    try {
      const res = await fetch(`/api/ebay?car=${carId}`);
      const body = (await res.json()) as { listings?: Listing[]; exact?: boolean; error?: string };
      if (!res.ok || !body.listings) throw new Error(body.error ?? "Couldn't load eBay prices.");
      setEbay({ status: "done", listings: body.listings, exact: Boolean(body.exact) });
    } catch (e) {
      setEbay({ status: "error", message: e instanceof Error ? e.message : "Couldn't load eBay prices." });
    }
  }

  // A form action, so a tap before the page is ready is kept instead of reloading it
  function save(f: FormData) {
    const raw = String(f.get("value") ?? "").trim();
    setMessage(null);
    if (!raw) return setMessage({ ok: false, text: "Type the price you saw." });
    start(async () => {
      const r = await saveCarValue(carId, Number(raw));
      setMessage(r.ok ? { ok: true, text: "Logged for today" } : { ok: false, text: r.error ?? "Couldn't save." });
    });
  }

  const summary = latest ? `Last price ${formatMoney(latest.value, currency)} · ${day(latest.noted_on)}` : "Check eBay and note what it sells for";

  return (
    <div className="mt-4">
      <Section title="eBay price log" summary={summary} open={false}>
        <div className="min-w-0 sm:col-span-2">
          <div className="flex flex-wrap gap-2">
            {live && (
              <button type="button" onClick={check} disabled={ebay.status === "loading"} className="btn btn-primary h-10">
                {ebay.status === "loading" ? "Checking eBay…" : ebay.status === "done" ? "Check again" : "Check eBay prices"}
              </button>
            )}
            <a href={soldUrl} target="_blank" rel="noreferrer" className="btn btn-ghost h-10">
              Sold on eBay <ExternalIcon width={16} height={16} />
            </a>
            {!live && (
              <a href={listedUrl} target="_blank" rel="noreferrer" className="btn btn-ghost h-10">
                Listed on eBay <ExternalIcon width={16} height={16} />
              </a>
            )}
          </div>

          <div aria-live="polite">
            {ebay.status === "error" && <p className="mt-3 text-sm text-danger">{ebay.message}</p>}
            {ebay.status === "done" && ebay.listings.length === 0 && (
              <p className="mt-3 text-sm text-muted">Nobody is selling this one at a fixed price right now. Try the sold prices.</p>
            )}
            {ebay.status === "done" && ebay.listings.length > 0 && (
              <div className="anim-rise mt-4">
                <p className="text-sm text-muted">
                  On eBay now, cheapest first{ebay.exact ? "" : " (may include other colours)"}. These are asking prices, before shipping.
                </p>
                <ul className="mt-2 divide-y divide-line">
                  {ebay.listings.map((l) => (
                    <li key={l.id}>
                      <a href={l.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 py-2 hover:text-accent">
                        <CarImage src={l.image} alt="" className="size-12 shrink-0 rounded-lg" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{l.title}</span>
                          {l.condition && <span className="block text-xs text-subtle">{l.condition}</span>}
                        </span>
                        <span className="shrink-0 font-medium tabular-nums">{l.price}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {values === null ? (
            <p className="mt-4 text-sm text-muted">
              To keep a log, run <code>supabase/migrations/008_car_values.sql</code> in Supabase.
            </p>
          ) : (
            <>
              <form action={save} className="mt-5">
                <label htmlFor="car-value" className="label">
                  Price you saw on eBay ({currency})
                </label>
                <div className="flex gap-2">
                  <input
                    id="car-value"
                    name="value"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={1000000}
                    step="0.01"
                    placeholder="0.00"
                    className="field min-w-0 sm:max-w-48"
                  />
                  <button disabled={saving} className="btn btn-ghost shrink-0">
                    {saving ? "Saving…" : "Log price"}
                  </button>
                </div>
                <p role="status" className={`mt-1 min-h-5 text-sm ${message?.ok === false ? "text-danger" : "text-subtle"}`}>
                  {message?.text}
                </p>
              </form>
              {values.length === 0 ? (
                <p className="border-t border-line pt-3 text-sm text-muted">Nothing logged yet.</p>
              ) : (
                <ul className="max-h-72 divide-y divide-line overflow-y-auto border-t border-line text-sm tabular-nums" aria-label="Price log">
                  {values.map((v, i) => (
                    <li key={v.noted_on} className="flex items-center justify-between gap-3 py-2">
                      <span className="text-muted">{day(v.noted_on)}</span>
                      <span className="flex gap-3">
                        {values[i + 1] && <Change from={values[i + 1].value} to={v.value} currency={currency} />}
                        <span className="font-medium">{formatMoney(v.value, currency)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {latest && paid != null && (
                <p className="border-t border-line pt-2 text-sm text-muted">
                  You paid {formatMoney(paid, currency)} · <Change from={paid} to={latest.value} currency={currency} /> since then
                </p>
              )}
            </>
          )}
        </div>
      </Section>
    </div>
  );
}
