"use client";

import { useState, useTransition } from "react";
import { setSharing } from "@/app/(app)/actions";
import type { ShareKey, Sharing } from "@/lib/sharing";

const OPTIONS: { key: ShareKey; label: string; hint: string }[] = [
  { key: "share_listed", label: "Cars for trade and for sale", hint: "With your asking price, so friends can make an offer." },
  { key: "share_wishlist", label: "My wishlist", hint: "So friends know what you're hunting for." },
  { key: "share_collection", label: "My whole collection", hint: "Every car you own, including the ones for trade and sale." },
];

// Each switch saves as soon as it's flipped
export function SharingForm({ initial }: { initial: Sharing | null }) {
  const [sharing, setSharingState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!sharing)
    return (
      <p className="mt-4 text-sm text-muted">
        Sharing isn&apos;t set up in the database yet. Run <code>supabase/migrations/007_friend_garage.sql</code> in Supabase.
      </p>
    );

  function flip(key: ShareKey, on: boolean) {
    setError(null);
    setSharingState((s) => s && { ...s, [key]: on });
    start(async () => {
      const r = await setSharing(key, on);
      if (r.ok) return;
      setSharingState((s) => s && { ...s, [key]: !on });
      setError(r.error ?? "Couldn't save that.");
    });
  }

  return (
    <div className="mt-2">
      <ul className="divide-y divide-line">
        {OPTIONS.map(({ key, label, hint }) => {
          // The whole collection already includes the listed cars
          const implied = key === "share_listed" && sharing.share_collection;
          return (
            <li key={key}>
              <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
                <span>
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-sm text-muted">{implied ? "Included in your whole collection." : hint}</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={sharing[key] || implied}
                  disabled={pending || implied}
                  onChange={(e) => flip(key, e.target.checked)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="relative h-6 w-11 shrink-0 rounded-full bg-subtle/50 transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-accent peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent peer-disabled:opacity-60"
                />
              </label>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
