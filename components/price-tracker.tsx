"use client";

import { useState, useTransition } from "react";
import { saveCarValue } from "@/app/(app)/actions";
import { formatMoney, type Currency } from "@/lib/cars";
import type { Listing } from "@/lib/ebay-links";
import type { CarValue } from "@/lib/data";
import { Section } from "./car-form";
import { ValueChart, day } from "./value-chart";
import { CarImage } from "./ui";
import { ExternalIcon } from "./icons";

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

// "Price graph" dropdown: the owner's value for the car over time, with eBay prices to compare with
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
    if (!raw) return setMessage({ ok: false, text: "Type what you think it's worth." });
    start(async () => {
      const r = await saveCarValue(carId, Number(raw));
      setMessage(r.ok ? { ok: true, text: "Saved for today" } : { ok: false, text: r.error ?? "Couldn't save." });
    });
  }

  const summary = latest ? `Worth ${formatMoney(latest.value, currency)} · ${day(latest.noted_on)}` : "Track what this car is worth";

  return (
    <div className="mt-4">
      <Section title="Price graph" summary={summary} open={false}>
        <div className="min-w-0 sm:col-span-2">
          {values === null ? (
            <p className="mb-4 text-sm text-muted">
              To track the value over time, run <code>supabase/migrations/008_car_values.sql</code> in Supabase.
            </p>
          ) : (
            <>
              {latest ? (
                <>
                  <p className="mb-5 text-sm tabular-nums">
                    <span className="text-2xl font-semibold">{formatMoney(latest.value, currency)}</span>
                    {paid != null && (
                      <>
                        {" "}
                        <Change from={paid} to={latest.value} currency={currency} /> <span className="text-subtle">vs paid</span>
                      </>
                    )}
                  </p>
                  <ValueChart values={values} paid={paid} currency={currency} />
                  {values.length === 1 && (
                    <p className="mt-3 text-sm text-muted">Save a value on another day and the graph draws a line between them.</p>
                  )}
                </>
              ) : (
                <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
                  No values yet. Check what it sells for on eBay, then save what you think it&apos;s worth to start the graph.
                </p>
              )}

              <form action={save} className="mt-5">
                <label htmlFor="car-value" className="label">
                  Worth today ({currency})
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
                    placeholder={latest ? String(latest.value) : "0.00"}
                    className="field min-w-0 sm:max-w-48"
                  />
                  <button disabled={saving} className="btn btn-ghost shrink-0">
                    {saving ? "Saving…" : "Save value"}
                  </button>
                </div>
                <p role="status" className={`mt-1 min-h-5 text-sm ${message?.ok === false ? "text-danger" : "text-subtle"}`}>
                  {message?.text}
                </p>
              </form>
            </>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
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

          {values && values.length > 0 && (
            <ul className="mt-4 max-h-64 divide-y divide-line overflow-y-auto border-t border-line text-sm tabular-nums" aria-label="Value history">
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
        </div>
      </Section>
    </div>
  );
}
