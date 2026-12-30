"use client";

// "Which car?": pick one of your own cars, inside a <Sheet>
import { useState } from "react";
import { CONDITION_LABEL, subtitle } from "@/lib/cars";
import type { ChatCar } from "@/lib/chat-types";
import type { OfferedCar } from "@/lib/requests";
import { CarImage, CarName } from "./ui";

export const carDetails = (c: ChatCar) => [subtitle(c), c.condition && CONDITION_LABEL[c.condition]].filter(Boolean).join(" · ");

export function CarPicker({
  text,
  cars,
  matches = [],
  busy,
  error,
  onPick,
}: {
  text: string;
  cars: OfferedCar[];
  matches?: string[]; // these come first
  busy: boolean;
  error?: string | null;
  onPick: (car: OfferedCar) => void;
}) {
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = cars
    .filter((c) => words.every((w) => `${c.name} ${c.series ?? ""} ${c.year ?? ""}`.toLowerCase().includes(w)))
    .sort((a, b) => Number(matches.includes(b.id)) - Number(matches.includes(a.id)));

  return (
    <div className="p-5 pt-6 sm:p-6">
      <h2 className="pr-12 font-display text-2xl font-bold leading-tight">Which car?</h2>
      <p className="mt-2 text-sm text-muted [overflow-wrap:anywhere]">{text}</p>
      <p role="alert" className="mt-2 text-sm text-danger empty:hidden">
        {error}
      </p>
      {cars.length > 6 && (
        <input type="search" className="field mt-4" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your cars" aria-label="Search your cars" />
      )}
      {!cars.length && <p className="mt-4 text-sm text-muted">Add a car to your collection first.</p>}
      {cars.length > 0 && !shown.length && <p className="mt-4 text-sm text-muted">No cars match.</p>}
      <ul className="-mx-2 mt-3 max-h-[50vh] overflow-y-auto">
        {shown.slice(0, 100).map((c) => (
          <li key={c.id}>
            <button type="button" disabled={busy} onClick={() => onPick(c)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-raised">
              <CarImage src={c.photo_url} alt="" className="h-12 w-16 shrink-0 rounded-lg" />
              <span className="min-w-0 flex-1">
                <CarName name={c.name} className="font-medium" />
                <span className="block truncate text-sm text-muted">{carDetails(c)}</span>
                {matches.includes(c.id) && <span className="block text-xs font-medium text-accent">Looks like a match</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {shown.length > 100 && <p className="mt-2 text-sm text-muted">Showing the first 100. Search to find others.</p>}
    </div>
  );
}
