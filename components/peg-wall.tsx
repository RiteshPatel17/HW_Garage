"use client";

// The collection's wall. Tapping a card opens it as a quick card, right where it hangs.
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { removeCar, stepQuantity } from "@/app/(app)/actions";
import { CONDITION_LABEL, STATUS_LABEL, formatMoney, subtitle, type Car, type Currency } from "@/lib/cars";
import { askToAdd, askToSignUp, useGuest } from "./guest";
import { MinusIcon, PlusIcon } from "./icons";
import { PegCard, PegStrip } from "./peg-card";
import { Sheet, useCloseSheet } from "./sheet";
import { toast } from "./toaster";
import { CAR_GRID, CarImage, CarName, PEG_WALL, StatusBadge } from "./ui";
import { useHideMoney } from "./stats-panel";

const UNDO_MS = 5000;

export function PegWall({ cars, currency }: { cars: Car[]; currency: Currency }) {
  const [open, setOpen] = useState<{ id: string; from: DOMRect } | null>(null);
  // Removed cars leave the wall at once but are only deleted when the Undo time is up
  const [gone, setGone] = useState<string[]>([]);
  const waiting = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const shown = cars.filter((c) => !gone.includes(c.id));
  const car = open && shown.find((c) => c.id === open.id);

  // Leaving the page counts as "no undo"
  useEffect(() => {
    const list = waiting.current;
    return () => {
      for (const [id, timer] of list) {
        clearTimeout(timer);
        void removeCar(id);
      }
      list.clear();
    };
  }, []);

  const back = (id: string) => setGone((g) => g.filter((x) => x !== id));

  function remove(c: Car) {
    setOpen(null);
    setGone((g) => [...g, c.id]);
    waiting.current.set(
      c.id,
      setTimeout(async () => {
        waiting.current.delete(c.id);
        const { ok } = await removeCar(c.id).catch(() => ({ ok: false }));
        if (ok) return;
        back(c.id);
        toast({ text: `Couldn't remove ${c.name}. Please try again.` });
      }, UNDO_MS),
    );
    toast({
      text: `Removed ${c.name}`,
      ms: UNDO_MS - 200,
      action: {
        label: "Undo",
        run: () => {
          clearTimeout(waiting.current.get(c.id));
          waiting.current.delete(c.id);
          back(c.id);
        },
      },
    });
  }

  return (
    <div className={PEG_WALL} data-tour="wall">
      <ul className={`${CAR_GRID} stagger`}>
        {shown.map((c) => {
          // Sellers want the asking / sold price at a glance; collectors don't need "Paid" on every card
          const price =
            c.status === "for_sale" && c.asking_price != null
              ? `Asking ${formatMoney(c.asking_price, currency)}`
              : c.status === "sold" && c.sold_price != null
                ? `Sold for ${formatMoney(c.sold_price, currency)}`
                : null;
          return (
            <PegCard
              key={c.id}
              car={c}
              href={`/cars/${c.id}`}
              details={subtitle(c) || CONDITION_LABEL[c.condition]}
              onOpen={(from) => setOpen({ id: c.id, from })}
            >
              {price && <span className="mt-1 block truncate text-sm font-semibold tabular-nums">{price}</span>}
              {c.status !== "in_collection" && (
                <span className="mt-auto pt-2.5">
                  <StatusBadge status={c.status} />
                </span>
              )}
            </PegCard>
          );
        })}
      </ul>
      {car && (
        <Sheet label={car.name} light from={open!.from} onClose={() => setOpen(null)}>
          <QuickCard car={car} currency={currency} onRemove={() => remove(car)} />
        </Sheet>
      )}
    </div>
  );
}

function QuickCard({ car, currency, onRemove }: { car: Car; currency: Currency; onRemove: () => void }) {
  const guest = useGuest();
  const close = useCloseSheet();
  const [hideMoney] = useHideMoney();
  const [quantity, setQuantity] = useState(car.quantity);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const price =
    car.status === "for_sale" ? { label: "Asking", value: car.asking_price } : car.status === "sold" ? { label: "Sold for", value: car.sold_price } : null;

  function step(delta: 1 | -1) {
    if (guest) return askToSignUp({ title: "Sign up to count your own cars" });
    setError("");
    setQuantity((q) => q + delta);
    start(async () => {
      const saved = await stepQuantity(car.id, delta).catch(() => null);
      if (saved !== null) return;
      setQuantity((q) => q - delta);
      setError("Couldn't save that. Please try again.");
    });
  }

  return (
    <>
      <PegStrip type={car.type} className="!h-[52px] !px-5 !pb-3 !text-[15px]" />
      <CarImage src={car.photo_url} alt={car.name} className="h-52 w-full sm:h-60" />
      <div className="px-5 pb-5 pt-1">
        <h2 className="font-display text-3xl font-bold leading-none">
          <CarName name={car.name} wrap />
        </h2>
        <p className="mt-1.5 text-muted">{[subtitle(car), CONDITION_LABEL[car.condition]].filter(Boolean).join(" · ")}</p>

        <dl className="mt-4 divide-y divide-line border-y border-line [&>div]:flex [&>div]:min-h-14 [&>div]:items-center [&>div]:justify-between [&>div]:gap-4">
          <div>
            <dt>How many you own</dt>
            <dd className="flex items-center gap-1">
              <button type="button" className="icon-btn bg-raised text-fg" onClick={() => step(-1)} disabled={quantity <= 1} aria-label="One fewer">
                <MinusIcon />
              </button>
              <b className="min-w-10 text-center text-lg tabular-nums" aria-live="polite">
                {quantity}
              </b>
              <button type="button" className="icon-btn bg-raised text-fg" onClick={() => step(1)} disabled={quantity >= 9999} aria-label="One more">
                <PlusIcon />
              </button>
            </dd>
          </div>
          {car.purchase_price != null && (
            <div>
              <dt>Paid each</dt>
              <dd className="font-semibold tabular-nums">{hideMoney ? <span aria-label="Hidden">••••</span> : formatMoney(car.purchase_price, currency)}</dd>
            </div>
          )}
          <div>
            <dt>Status</dt>
            <dd className="font-semibold tabular-nums">
              {price?.value != null ? `${price.label} ${price.label === "Sold for" && hideMoney ? "••••" : formatMoney(price.value, currency)}` : STATUS_LABEL[car.status]}
            </dd>
          </div>
        </dl>
        <p role="alert" className="mt-3 text-sm text-danger empty:hidden">
          {error}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2">
          {guest ? (
            <button
              type="button"
              className="btn btn-primary col-span-2 h-12"
              onClick={() => {
                const { name, series, year, toy_number, type, photo_url } = car;
                close();
                askToAdd({ name, series, year, toy_number, type, photo_url });
              }}
            >
              Add this one to my garage
            </button>
          ) : (
            <>
              <HoldButton onDone={onRemove} />
              <Link href={`/cars/${car.id}`} className="btn btn-primary h-12">
                All details
              </Link>
            </>
          )}
        </div>
      </div>
    </>
  );
}

const HOLD_MS = 900;

// Removing needs a press and hold (mouse, finger, Space or Enter), so a slip can't do it
function HoldButton({ onDone }: { onDone: () => void }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const press = () => {
    setHolding(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(onDone, HOLD_MS);
  };
  const release = () => {
    setHolding(false);
    clearTimeout(timer.current);
  };

  return (
    <button
      type="button"
      className="hold"
      data-holding={holding || undefined}
      style={{ "--hold": `${HOLD_MS}ms` } as React.CSSProperties}
      onPointerDown={(e) => e.button === 0 && press()}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onBlur={release}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== " " && e.key !== "Enter") return;
        e.preventDefault();
        if (!e.repeat) press();
      }}
      onKeyUp={release}
      // Screen readers click instead of holding: ask first
      onClick={(e) => {
        if (e.detail === 0 && !holding && confirm("Remove this car?")) onDone();
      }}
    >
      Hold to remove
      <span aria-hidden="true">Keep holding</span>
    </button>
  );
}
