"use client";

import { useState, useTransition } from "react";
import { setCurrency } from "@/app/(app)/actions";
import { CURRENCIES, type Currency } from "@/lib/cars";

// Saves as soon as a currency is picked; every price in the app then shows in it
export function CurrencyPicker({ current }: { current: Currency }) {
  const [value, setValue] = useState<string>(current);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function change(next: string) {
    const prev = value;
    setValue(next);
    setMessage(null);
    start(async () => {
      const res = await setCurrency(next);
      if (res.ok) setMessage({ ok: true, text: "Saved" });
      else {
        setValue(prev);
        setMessage({ ok: false, text: res.error ?? "Couldn't save." });
      }
    });
  }

  return (
    <div className="flex flex-col gap-1 sm:items-end">
      <select
        value={value}
        onChange={(e) => change(e.target.value)}
        disabled={pending}
        aria-label="Currency"
        className="field w-full disabled:opacity-60 sm:w-64"
      >
        {CURRENCIES.map(([code, name]) => (
          <option key={code} value={code}>
            {code} · {name}
          </option>
        ))}
      </select>
      <p role="status" className={`min-h-4 text-xs ${message?.ok === false ? "text-danger" : "text-subtle"}`}>
        {pending ? "Saving…" : message?.text}
      </p>
    </div>
  );
}
