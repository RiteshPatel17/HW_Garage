"use client";

// Asking friends for a car: your requests with the offers for them, and what friends are looking for
import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { askForCar, changeRequest, offerCar } from "@/app/(app)/trades/request-actions";
import { CONDITION_LABEL, subtitle } from "@/lib/cars";
import { MAX_REQUEST_NOTE, MAX_REQUESTS, REQUEST_DAYS } from "@/lib/request-limits";
import type { FriendRequest, MyRequest, OfferedCar, RequestOffer } from "@/lib/requests";
import { askToSignUp, useGuest } from "./guest";
import { PersonMenu } from "./person-menu";
import { Sheet } from "./sheet";
import { toast } from "./toaster";
import { Avatar, CarImage, CarName } from "./ui";

type Result = { ok: boolean; error?: string };

// Runs a server action, shows what went wrong, and sends visitors to sign up
function useAct() {
  const guest = useGuest();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const act = (action: () => Promise<Result>, done?: string, after?: () => void) => {
    if (guest) return askToSignUp({ title: "Sign up to trade with friends" });
    start(async () => {
      setError(null);
      const r = await action();
      if (!r.ok) return setError(r.error ?? "Something went wrong.");
      if (done) toast({ text: done });
      after?.();
    });
  };
  return { busy, error, act };
}

function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-2 text-sm text-danger empty:hidden">
      {children}
    </p>
  );
}

const carDetails = (c: OfferedCar) => [subtitle(c), CONDITION_LABEL[c.condition]].filter(Boolean).join(" · ");

// ---------- Asking ----------

export type WishIdea = { name: string; series: string | null; year: number | null };
const EMPTY = { name: "", series: "", year: "", note: "" };

export function AskForm({ ideas, full }: { ideas: WishIdea[]; full: boolean }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(EMPTY);
  const { busy, error, act } = useAct();
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  if (full) return <p className="text-sm text-muted">You can ask for {MAX_REQUESTS} cars at a time. Remove one to ask for another.</p>;
  if (!open)
    return (
      <button type="button" className="btn btn-ghost w-full sm:w-auto" onClick={() => setOpen(true)}>
        Ask for a car
      </button>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        act(() => askForCar(f), `Your friends can see you're looking for ${f.name.trim()}`, () => {
          setF(EMPTY);
          setOpen(false);
        });
      }}
      data-ask="Sign up to ask friends for a car"
    >
      {ideas.length > 0 && (
        <div className="mb-4">
          <p className="mb-2 text-sm text-muted">From your wishlist</p>
          <ul className="flex flex-wrap gap-2">
            {ideas.map((w, i) => (
              <li key={i} className="min-w-0 max-w-full">
                <button
                  type="button"
                  className="btn btn-ghost h-11 max-w-full"
                  onClick={() => setF({ ...f, name: w.name, series: w.series ?? "", year: w.year ? String(w.year) : "" })}
                >
                  <span className="truncate">{w.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
        <div>
          <label className="label" htmlFor="ask-name">
            Car
          </label>
          <input id="ask-name" className="field" value={f.name} onChange={set("name")} required maxLength={120} autoComplete="off" autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="ask-year">
            Year (optional)
          </label>
          <input id="ask-year" className="field" type="number" inputMode="numeric" min={1968} max={2100} value={f.year} onChange={set("year")} />
        </div>
      </div>
      <label className="label mt-3" htmlFor="ask-note">
        Note (optional)
      </label>
      <input
        id="ask-note"
        className="field"
        value={f.note}
        onChange={set("note")}
        maxLength={MAX_REQUEST_NOTE}
        placeholder="Loose is fine"
        autoComplete="off"
      />
      <p className="mt-2 text-sm text-muted">Your friends see this for {REQUEST_DAYS} days.</p>
      <ErrorText>{error}</ErrorText>
      <div className="mt-4 flex gap-2">
        <button type="submit" className="btn btn-primary flex-1 sm:flex-none" disabled={busy || !f.name.trim()}>
          {busy ? "Asking…" : "Ask friends"}
        </button>
        <button type="button" className="btn btn-ghost flex-1 sm:flex-none" disabled={busy} onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// tradingWith: someone you already have an open trade with for this car
export function MyRequestRow({ request: r, tradingWith }: { request: MyRequest; tradingWith?: string }) {
  const { busy, error, act } = useAct();
  return (
    <li className={`py-4 first:pt-0 ${busy ? "opacity-50" : ""}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <CarName name={r.name} wrap className="font-semibold" />
          {subtitle(r) && <p className="text-sm text-muted">{subtitle(r)}</p>}
          {r.note && <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">{r.note}</p>}
          {tradingWith ? (
            <p className="mt-1 text-sm text-ok">You have an open trade with @{tradingWith} for it</p>
          ) : (
            !r.offers.length && <p className="mt-1 text-sm text-subtle">No offers yet</p>
          )}
        </div>
        <button
          type="button"
          className="btn btn-ghost h-11 shrink-0"
          disabled={busy}
          aria-label={`Stop asking for ${r.name}`}
          onClick={() => act(() => changeRequest("remove", r.id))}
        >
          Remove
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
      {r.offers.length > 0 && (
        <ul className="mt-3 space-y-3">
          {r.offers.map((o) => (
            <OfferRow key={o.id} offer={o} />
          ))}
        </ul>
      )}
    </li>
  );
}

function OfferRow({ offer: o }: { offer: RequestOffer }) {
  const { busy, error, act } = useAct();
  return (
    <li className={`rounded-xl bg-raised p-3 ${busy ? "opacity-50" : ""}`}>
      <div className="flex items-center gap-3">
        <Avatar user={o.from} size={32} />
        <p className="min-w-0 flex-1 truncate text-sm">
          <strong>@{o.from.username}</strong> has one
        </p>
        <PersonMenu username={o.from.username} />
      </div>
      <div className="mt-2 flex items-center gap-3">
        <CarImage src={o.car.photo_url} alt="" className="h-16 w-20 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <CarName name={o.car.name} wrap className="font-medium" />
          <p className="text-sm text-muted">{carDetails(o.car)}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={`/trades/new?with=${o.from.username}&get=${o.car.id}`} className="btn btn-primary flex-1 sm:flex-none">
          Pick what to give
        </Link>
        <button type="button" className="btn btn-ghost flex-1 sm:flex-none" disabled={busy} onClick={() => act(() => changeRequest("pass", o.id))}>
          No thanks
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

// ---------- Offering ----------

export function FriendRequestRow({ request: r, cars }: { request: FriendRequest; cars: OfferedCar[] }) {
  const { busy, error, act } = useAct();
  const guest = useGuest();
  const [picking, setPicking] = useState(false);
  const has = r.matches.length > 0;

  return (
    <li className={`py-4 first:pt-0 last:pb-0 ${busy ? "opacity-50" : ""}`}>
      <div className="flex items-start gap-3">
        <Avatar user={r.from} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-muted">@{r.from.username} is looking for</p>
          <CarName name={r.name} wrap className="font-semibold" />
          {subtitle(r) && <p className="text-sm text-muted">{subtitle(r)}</p>}
          {r.note && <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">{r.note}</p>}
        </div>
        <PersonMenu username={r.from.username} />
      </div>

      {r.offered?.passed ? (
        <p className="mt-3 text-sm text-subtle">They said no thanks to your {r.offered.name}.</p>
      ) : r.offered ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="min-w-0 flex-1 basis-48 text-sm text-ok [overflow-wrap:anywhere]">You offered your {r.offered.name}. They pick what to give for it.</p>
          <button type="button" className="btn btn-ghost w-full sm:w-auto" disabled={busy} onClick={() => act(() => changeRequest("take_back", r.id))}>
            Take back offer
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <button
            type="button"
            className={`btn w-full sm:w-auto ${has ? "btn-primary" : "btn-ghost"}`}
            onClick={() => (guest ? askToSignUp({ title: "Sign up to trade with friends" }) : setPicking(true))}
          >
            I have one
          </button>
          {has && <p className="text-sm text-accent">It&apos;s in your garage</p>}
        </div>
      )}
      <ErrorText>{!picking && error}</ErrorText>

      {picking && (
        <Sheet label="Which car?" onClose={() => setPicking(false)}>
          <OfferPicker
            request={r}
            cars={cars}
            busy={busy}
            error={error}
            onPick={(c) => act(() => offerCar(r.id, c.id), `Offered to @${r.from.username}`, () => setPicking(false))}
          />
        </Sheet>
      )}
    </li>
  );
}

function OfferPicker({
  request: r,
  cars,
  busy,
  error,
  onPick,
}: {
  request: FriendRequest;
  cars: OfferedCar[];
  busy: boolean;
  error: string | null;
  onPick: (car: OfferedCar) => void;
}) {
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = cars
    .filter((c) => words.every((w) => `${c.name} ${c.series ?? ""} ${c.year ?? ""}`.toLowerCase().includes(w)))
    .sort((a, b) => Number(r.matches.includes(b.id)) - Number(r.matches.includes(a.id)));

  return (
    <div className="p-5 pt-6 sm:p-6">
      <h2 className="pr-12 font-display text-2xl font-bold leading-tight">Which car?</h2>
      <p className="mt-2 text-sm text-muted [overflow-wrap:anywhere]">
        @{r.from.username} sees its details and photo, never what you paid or your notes. They pick what to give, then you accept or decline.
      </p>
      <ErrorText>{error}</ErrorText>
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
                {r.matches.includes(c.id) && <span className="block text-xs font-medium text-accent">Looks like a match</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {shown.length > 100 && <p className="mt-2 text-sm text-muted">Showing the first 100. Search to find others.</p>}
    </div>
  );
}
