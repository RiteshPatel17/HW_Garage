"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { proposeTrade } from "@/app/(app)/trades/actions";
import { CONDITION_LABEL, subtitle, type Condition } from "@/lib/cars";
import { CheckIcon } from "./icons";
import { CarImage } from "./ui";

export type PickCar = {
  id: string;
  name: string;
  series: string | null;
  year: number | null;
  case_letter: string | null;
  condition: Condition;
  photo_url: string | null;
  tag?: string; // why it's a good pick
};

const MAX_CARS = 10; // same limits as the database
const MAX_MESSAGE = 300;

export function TradeBuilder({
  username,
  counterTo,
  theirs,
  mine,
  startGet,
  startGive,
}: {
  username: string;
  counterTo: string | null;
  theirs: PickCar[];
  mine: PickCar[];
  startGet: string[];
  startGive: string[];
}) {
  const router = useRouter();
  const [get, setGet] = useState(startGet);
  const [give, setGive] = useState(startGive);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const ready = get.length > 0 && give.length > 0;

  function send(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await proposeTrade({ username, give, get, message, counterTo });
      if (r.ok) router.push("/trades");
      else setError(r.error ?? "Something went wrong.");
    });
  }

  return (
    <form onSubmit={send} className="space-y-4">
      <Picker title="You get" cars={theirs} picked={get} onChange={setGet} empty={`@${username} isn't sharing any cars yet.`} />
      <Picker title="You give" cars={mine} picked={give} onChange={setGive} empty="Add a car to your collection first." />

      <div className="card p-4 sm:p-6">
        <label className="label" htmlFor="trade-message">
          Message (optional)
        </label>
        <textarea
          id="trade-message"
          className="field min-h-20"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={MAX_MESSAGE}
          placeholder="When and where could you meet?"
        />
      </div>

      <div className="sticky bottom-3 z-20 rounded-2xl border border-line bg-surface p-3 shadow-xl sm:flex sm:items-center sm:justify-between sm:gap-4 sm:p-4">
        <p className={`mb-3 text-sm sm:mb-0 ${error ? "text-danger" : "text-muted"}`} role="status">
          {error ?? (ready ? `You give ${give.length}, you get ${get.length}` : "Pick at least one car on each side")}
        </p>
        <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={!ready || busy}>
          {busy ? "Sending…" : counterTo ? "Send counter offer" : "Send offer"}
        </button>
      </div>
    </form>
  );
}

function Picker({
  title,
  cars,
  picked,
  onChange,
  empty,
}: {
  title: string;
  cars: PickCar[];
  picked: string[];
  onChange: (ids: string[]) => void;
  empty: string;
}) {
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = cars.filter((c) => words.every((w) => `${c.name} ${c.series ?? ""} ${c.year ?? ""}`.toLowerCase().includes(w)));
  // Whatever is picked when the page opens starts at the top; after that nothing jumps around while tapping
  const [top] = useState(picked);
  shown.sort((a, b) => Number(top.includes(b.id)) - Number(top.includes(a.id)));
  const full = picked.length >= MAX_CARS;

  return (
    <fieldset className="card min-w-0 p-4 sm:p-6">
      <legend className="sr-only">{title}</legend>
      <p className="mb-3 font-semibold" aria-hidden="true">
        {title} <span className="text-subtle">· {picked.length}</span>
      </p>
      {cars.length > 6 && (
        <input
          type="search"
          className="field mb-3"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          placeholder="Search cars"
          aria-label={`Search cars: ${title}`}
        />
      )}
      {!cars.length && <p className="text-sm text-muted">{empty}</p>}
      {cars.length > 0 && !shown.length && <p className="text-sm text-muted">No cars match.</p>}
      <ul className="-mx-2 max-h-80 overflow-y-auto">
        {shown.map((c) => {
          const on = picked.includes(c.id);
          return (
            <li key={c.id}>
              <label
                className={`relative flex cursor-pointer items-center gap-3 rounded-xl p-2 has-focus-visible:outline-2 has-focus-visible:outline-accent ${
                  on ? "bg-accent-soft" : full ? "opacity-50" : "hover:bg-raised"
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={on}
                  disabled={!on && full}
                  onChange={() => onChange(on ? picked.filter((id) => id !== c.id) : [...picked, c.id])}
                />
                <CarImage src={c.photo_url} alt="" className="h-12 w-16 shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="block truncate text-sm text-muted">
                    {[subtitle(c), CONDITION_LABEL[c.condition]].filter(Boolean).join(" · ")}
                  </span>
                  {c.tag && <span className="block text-xs font-medium text-accent">{c.tag}</span>}
                </span>
                <span
                  aria-hidden="true"
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${
                    on ? "border-accent bg-accent text-accent-fg" : "border-line"
                  }`}
                >
                  {on && <CheckIcon width={14} height={14} strokeWidth={3} />}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
