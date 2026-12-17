"use client";

import { useState, useTransition } from "react";
import { setDefaultPrice } from "@/app/(app)/actions";
import { formatMoney, type Currency } from "@/lib/cars";
import { MAX_PRICE, PRICE_GROUPS, type DefaultPrices } from "@/lib/prices";

// Pick a series from the dropdown, set its price, save. The list below shows every series' price.
export function DefaultPricesForm({ prices: initial, currency }: { prices: DefaultPrices; currency: Currency }) {
  const [prices, setPrices] = useState(initial);
  const [group, setGroup] = useState<string>(PRICE_GROUPS[0].id);
  const [draft, setDraft] = useState(initial[PRICE_GROUPS[0].id]?.toString() ?? "");
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const name = (id: string) => PRICE_GROUPS.find((g) => g.id === id)?.name ?? id;

  function choose(id: string) {
    setGroup(id);
    setDraft(prices[id]?.toString() ?? "");
    setMessage(null);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    const value = draft.trim() === "" ? null : Number(draft);
    if (value != null && !(Number.isFinite(value) && value >= 0 && value <= MAX_PRICE)) {
      return setMessage({ ok: false, text: "Enter a price of 0 or more, or leave it blank for no default." });
    }
    const saving = group;
    setMessage(null);
    start(async () => {
      const res = await setDefaultPrice(saving, value);
      if (!res.ok) return setMessage({ ok: false, text: res.error ?? "Couldn't save." });
      setPrices((p) => ({ ...p, [saving]: value }));
      setMessage({ ok: true, text: `Saved: ${name(saving)} ${value == null ? "has no default" : formatMoney(value, currency)}` });
    });
  }

  return (
    <div className="mt-4 space-y-3">
      <form onSubmit={save} className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_9rem_auto]">
        <select value={group} onChange={(e) => choose(e.target.value)} aria-label="Series" className="field min-w-0">
          {PRICE_GROUPS.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <label className="relative block">
          <span className="sr-only">Default price for {name(group)}</span>
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-subtle">{currency}</span>
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            placeholder="None"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="field pl-12 tabular-nums"
          />
        </label>
        <button type="submit" disabled={pending} className="btn btn-primary col-span-2 sm:col-span-1">
          {pending ? "Saving…" : "Save"}
        </button>
      </form>
      <p role="status" className={`min-h-5 text-sm ${message?.ok === false ? "text-danger" : "text-subtle"}`}>
        {message?.text}
      </p>

      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
        {PRICE_GROUPS.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              onClick={() => choose(g.id)}
              aria-current={g.id === group || undefined}
              className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-raised aria-[current=true]:bg-raised"
            >
              <span className="truncate">{g.name}</span>
              <span className={`shrink-0 tabular-nums ${prices[g.id] == null ? "text-subtle" : "font-medium"}`}>
                {prices[g.id] == null ? "No default" : formatMoney(prices[g.id], currency)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
