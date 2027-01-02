"use client";

// Dashboard: how close each set is to complete, one at a time. Empty pegs put the missing car on the wishlist.
import { useState, useTransition } from "react";
import { deleteWish, quickAddWish } from "@/app/(app)/actions";
import type { CarSet, SetSlot } from "@/lib/sets";
import { Roll } from "./roll";
import { askToWish, useGuest } from "./guest";
import { BackIcon, ChevronIcon, HeartIcon, PlusIcon } from "./icons";
import { toast } from "./toaster";
import { CarImage } from "./ui";

const idOf = (s: CarSet) => [s.line, s.year, s.title].join("|");
const owned = (s: CarSet) => s.slots.filter((x) => x.owned).length;
const isDone = (s: CarSet) => owned(s) === s.slots.length;

export function SetTrack({ sets }: { sets: CarSet[] }) {
  const [picked, setPicked] = useState(() => idOf(sets[0]));
  const [wishes, setWishes] = useState<Record<string, string | null>>({}); // hearts tapped here, kept while you switch sets
  const at = Math.max(0, sets.findIndex((s) => idOf(s) === picked)); // the picked set is gone: back to the first
  const set = sets[at];
  const step = (by: number) => setPicked(idOf(sets[(at + by + sets.length) % sets.length]));
  const have = owned(set);
  const total = set.slots.length;
  const done = have === total;
  return (
    <section data-tour="set" aria-labelledby="set-title" className="mt-10 pb-1">
      {sets.length > 1 && (
        <div className="mb-5 flex gap-2">
          <select aria-label="Set" value={idOf(set)} onChange={(e) => setPicked(e.target.value)} className="field min-w-0 flex-1 sm:max-w-md">
            <Options label="Still collecting" sets={sets.filter((s) => !isDone(s))} />
            <Options label="Complete" sets={sets.filter(isDone)} />
          </select>
          <button type="button" aria-label="Previous set" onClick={() => step(-1)} className="btn btn-ghost w-11 shrink-0 px-0">
            <BackIcon />
          </button>
          <button type="button" aria-label="Next set" onClick={() => step(1)} className="btn btn-ghost w-11 shrink-0 px-0">
            <ChevronIcon />
          </button>
        </div>
      )}
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 id="set-title" className="font-display text-3xl font-bold leading-none [overflow-wrap:anywhere]">
            {set.title}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {[set.line, set.year].filter(Boolean).join(" · ")}. {done ? "You have the whole set." : "Tap an empty peg to hunt for that car."}
          </p>
        </div>
        <p className="shrink-0 font-display text-3xl font-bold leading-none tabular-nums">
          <Roll value={have} /> of <Roll value={total} />
        </p>
      </div>
      <Road share={have / total} />
      <ul className="grid grid-cols-5 gap-x-2 gap-y-5 sm:gap-x-4">
        {set.slots.map((s, i) => {
          const key = `${idOf(set)}-${s.car.name}-${i}`;
          const wishId = key in wishes ? wishes[key] : s.wishId;
          return <Slot key={key} slot={s} wishId={wishId} onWish={(id) => setWishes((w) => ({ ...w, [key]: id }))} />;
        })}
      </ul>
    </section>
  );
}

// How far along you are: a car on a strip of track. share: 0 to 1
export function Road({ share }: { share: number }) {
  return (
    <div className="road" data-done={share === 1 || undefined} aria-hidden="true">
      <svg viewBox="0 0 78 29" className="road-car" style={{ left: `calc((100% - 70px) * ${share})` }}>
        <path fill="currentColor" d="M2 20C2 15 6 13 14 12L26 7C32 4 44 4 52 8L60 12C68 12 74 14 76 18L76 21L2 21Z" />
        <g fill="var(--brand)" stroke="currentColor" strokeWidth="3">
          <circle cx="18" cy="22" r="5" />
          <circle cx="60" cy="22" r="5" />
        </g>
      </svg>
      <div className="track rounded" />
    </div>
  );
}

function Options({ label, sets }: { label: string; sets: CarSet[] }) {
  if (sets.length === 0) return null;
  return (
    <optgroup label={label}>
      {sets.map((s) => (
        <option key={idOf(s)} value={idOf(s)}>
          {owned(s)} of {s.slots.length} · {s.title} ({[s.line, s.year].filter(Boolean).join(" ")})
        </option>
      ))}
    </optgroup>
  );
}

function Slot({ slot, wishId, onWish }: { slot: SetSlot; wishId: string | null; onWish: (id: string | null) => void }) {
  const guest = useGuest();
  const [busy, start] = useTransition();
  const { name } = slot.car;

  if (slot.owned)
    return (
      <li className="slot">
        <CarImage src={slot.photo} alt="" className="slot-face bg-white" />
        <span className="slot-name">{name}</span>
        <span className="sr-only">, you have it</span>
      </li>
    );

  function toggle() {
    if (guest) return askToWish(slot.car);
    start(async () => {
      try {
        if (wishId) {
          await deleteWish(wishId);
          onWish(null);
          return toast({ text: `${name} is off your wishlist` });
        }
        const r = await quickAddWish(slot.car);
        if (!r.ok) return toast({ text: r.error });
        onWish(r.id);
        toast({ text: `${name} is on your wishlist` });
      } catch {
        toast({ text: "Couldn't save that. Please try again." });
      }
    });
  }

  return (
    <li className="slot">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={!!wishId}
        aria-label={wishId ? `${name}, on your wishlist` : `Hunt for ${name}`}
        className={`slot-btn ${wishId ? "text-accent" : "text-muted"}`}
      >
        <span className="slot-face slot-empty">
          <span key={String(!!wishId)} className={wishId ? "anim-pop inline-flex" : "inline-flex"}>
            {wishId ? <HeartIcon fill="currentColor" /> : <PlusIcon />}
          </span>
        </span>
        <span className="slot-name">{name}</span>
      </button>
    </li>
  );
}
