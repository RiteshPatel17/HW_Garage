"use client";

// Dashboard: how close a set is to complete. Empty pegs put the missing car on the wishlist.
import { useState, useTransition } from "react";
import { deleteWish, quickAddWish } from "@/app/(app)/actions";
import type { CarSet, SetSlot } from "@/lib/sets";
import { askToWish, useGuest } from "./guest";
import { HeartIcon, PlusIcon } from "./icons";
import { toast } from "./toaster";
import { CarImage } from "./ui";

export function SetTrack({ set }: { set: CarSet }) {
  const have = set.slots.filter((s) => s.owned).length;
  const total = set.slots.length;
  const done = have === total;
  return (
    <section data-tour="set" aria-labelledby="set-title" className="mt-10 pb-1">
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
          {have} of {total}
        </p>
      </div>
      <div className="road" data-done={done || undefined} aria-hidden="true">
        <svg viewBox="0 0 78 29" className="road-car" style={{ left: `calc((100% - 70px) * ${have / total})` }}>
          <path fill="currentColor" d="M2 20C2 15 6 13 14 12L26 7C32 4 44 4 52 8L60 12C68 12 74 14 76 18L76 21L2 21Z" />
          <g fill="var(--brand)" stroke="currentColor" strokeWidth="3">
            <circle cx="18" cy="22" r="5" />
            <circle cx="60" cy="22" r="5" />
          </g>
        </svg>
        <div className="track rounded" />
      </div>
      <ul className="grid grid-cols-5 gap-x-2 gap-y-5 sm:gap-x-4">
        {set.slots.map((s, i) => (
          <Slot key={`${s.car.name}-${i}`} slot={s} />
        ))}
      </ul>
    </section>
  );
}

function Slot({ slot }: { slot: SetSlot }) {
  const guest = useGuest();
  const [wishId, setWishId] = useState(slot.wishId);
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
          setWishId(null);
          return toast({ text: `${name} is off your wishlist` });
        }
        const r = await quickAddWish(slot.car);
        if (!r.ok) return toast({ text: r.error });
        setWishId(r.id);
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
