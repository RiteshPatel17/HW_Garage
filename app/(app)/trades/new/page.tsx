import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TradeBuilder, type PickCar } from "@/components/trade-builder";
import { BackLink, PageHeader } from "@/components/ui";
import { getCars } from "@/lib/data";
import { getGarage } from "@/lib/sharing-data";
import { getRequests } from "@/lib/requests";
import { getTrades, type TradeCar } from "@/lib/trades";

export const metadata: Metadata = { title: "Offer a trade" };

const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// /trades/new?with=ben&get=<their car>&give=<my car>, or ?with=ben&counter=<offer id> to answer with a different offer
export default async function NewTradePage({ searchParams }: PageProps<"/trades/new">) {
  const q = await searchParams;
  const username = first(q.with);
  const counterId = first(q.counter);
  if (!username) notFound();

  const [garage, cars, trades, requests] = await Promise.all([getGarage(username), getCars(), counterId ? getTrades() : [], getRequests()]);
  if (garage === "none" || (typeof garage !== "string" && garage.self)) notFound();
  if (typeof garage === "string")
    return (
      <>
        <BackLink href="/trades">Trades</BackLink>
        <p className="card p-4 text-sm text-muted sm:p-6">Couldn&apos;t open their garage right now. Please try again.</p>
      </>
    );

  const counter = Array.isArray(trades)
    ? trades.find((t) => t.id === counterId && t.status === "pending" && !t.mine && t.other.username === garage.username)
    : undefined;
  if (counterId && !counter)
    return (
      <>
        <BackLink href="/trades">Trades</BackLink>
        <p className="card p-4 text-sm text-muted sm:p-6">That offer was already answered or taken back.</p>
      </>
    );

  const pick = (c: TradeCar & { id: string }, tag?: string): PickCar => ({
    id: c.id,
    name: c.name,
    series: c.series,
    year: c.year,
    case_letter: c.case_letter,
    condition: c.condition,
    photo_url: c.photo_url,
    tag,
  });

  const wants = new Set(garage.wishlist.map((w) => key(w.name)));
  const theirs = garage.cars.map((c) => pick(c, c.wanted ? "On your wishlist" : c.status === "for_trade" ? "For trade" : undefined));
  // Cars in the offer being answered count even if their owner doesn't share them
  for (const c of counter?.get ?? []) if (c.id && !theirs.some((t) => t.id === c.id)) theirs.unshift(pick({ ...c, id: c.id }));
  // So do cars they offered for something you're looking for
  for (const { from, car } of requests?.mine.flatMap((r) => r.offers) ?? []) {
    if (from.username !== garage.username) continue;
    const shared = theirs.find((t) => t.id === car.id);
    if (shared) shared.tag = "Offered to you";
    else theirs.unshift(pick(car, "Offered to you"));
  }
  const mine = cars
    .filter((c) => c.status !== "sold" && c.quantity > 0)
    .map((c) => pick(c, wants.has(key(c.name)) ? "They want this" : c.status === "for_trade" ? "For trade" : undefined));

  // Tagged cars first; the order is otherwise unchanged
  const rank = (c: PickCar) => (c.tag === "For trade" ? 1 : c.tag ? 0 : 2);
  const sort = (list: PickCar[]) => list.sort((a, b) => rank(a) - rank(b));
  const start = (list: PickCar[], ids: (string | null | undefined)[]) => list.filter((c) => ids.includes(c.id)).map((c) => c.id);

  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href={counter ? "/trades" : `/friends/${garage.username}`}>{counter ? "Trades" : `@${garage.username}`}</BackLink>
      <PageHeader
        title={counter ? "Counter offer" : "Offer a trade"}
        subtitle={
          counter
            ? `Change the cars and send it back to @${garage.username}. This replaces their offer.`
            : `Pick what you'd like from @${garage.username} and what you'll give.`
        }
      />
      <TradeBuilder
        username={garage.username}
        counterTo={counter?.id ?? null}
        theirs={sort(theirs)}
        mine={sort(mine)}
        startGet={start(theirs, counter ? counter.get.map((c) => c.id) : [first(q.get)])}
        startGive={start(mine, counter ? counter.give.map((c) => c.id) : [first(q.give)])}
      />
    </div>
  );
}
