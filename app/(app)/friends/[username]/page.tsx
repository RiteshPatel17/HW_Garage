import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CONDITION_LABEL, PRIORITY_LABEL, formatMoney, subtitle, type Currency } from "@/lib/cars";
import { getGarage, type SharedCar, type SharedWish } from "@/lib/sharing-data";
import { Avatar, BackLink, CAR_GRID, CarName, PEG_WALL, StatusBadge, TypeBadge } from "@/components/ui";
import { PegCard } from "@/components/peg-card";
import { PersonMenu } from "@/components/person-menu";
import { ChatIcon } from "@/components/icons";
import { getUnread } from "@/lib/chat";
import { getFriends } from "@/lib/friends";

export const metadata: Metadata = { title: "Garage" };

// A friend's garage: what they're trading, selling and hunting for. Only what they chose to share.
export default async function GaragePage({ params }: PageProps<"/friends/[username]">) {
  const { username } = await params;
  const garage = await getGarage(username);
  if (garage === "none") notFound();
  if (garage === "setup" || garage === "error")
    return (
      <>
        <BackLink href="/friends">Friends</BackLink>
        <p className="card p-4 text-sm text-muted sm:p-6">
          {garage === "setup" ? (
            <>
              Garage pages aren&apos;t set up in the database yet. Run <code>supabase/migrations/007_friend_garage.sql</code> in
              Supabase.
            </>
          ) : (
            "Couldn't open this garage right now. Please try again."
          )}
        </p>
      </>
    );

  const friendship = garage.self ? undefined : (await getFriends())?.find((f) => f.username === garage.username);
  const unread = await getUnread(); // null: chat isn't set up
  const { self, sharing, cars, wishlist, currency } = garage;
  const trade = cars.filter((c) => c.status === "for_trade");
  const sale = cars.filter((c) => c.status === "for_sale");
  const rest = cars.filter((c) => c.status === "in_collection");
  const wanted = cars.filter((c) => c.wanted).length;
  const have = wishlist.filter((w) => w.have).length;
  const matches = [
    wanted && `${wanted} of their cars ${wanted === 1 ? "is" : "are"} on your wishlist`,
    have && `you have ${have} they're hunting for`,
  ].filter(Boolean);
  const tradeWith = self ? null : garage.username;
  const nothing = !cars.length && !wishlist.length;

  return (
    <>
      <BackLink href="/friends">Friends</BackLink>

      {self && (
        <div className="card mb-6 flex flex-wrap items-center justify-between gap-3 border-accent/40 bg-accent-soft p-4">
          <p className="text-sm">This is what your friends see.</p>
          <Link href="/profile#sharing" className="btn btn-ghost h-10">
            Change what I share
          </Link>
        </div>
      )}

      <header className="mb-8 flex items-center gap-4">
        <Avatar user={garage} size={72} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-3xl font-bold leading-tight sm:text-4xl">@{garage.username}</h1>
          {garage.name && <p className="truncate text-muted">{garage.name}</p>}
          {matches.length > 0 && <p className="mt-1 text-sm font-medium text-accent first-letter:uppercase">{matches.join(", ")}</p>}
        </div>
        {friendship && unread && (
          <Link href={`/friends/${garage.username}/chat`} prefetch={false} className="btn btn-ghost shrink-0">
            <ChatIcon /> Chat
          </Link>
        )}
        {!self && <PersonMenu username={garage.username} friendshipId={friendship?.friendshipId} leave />}
      </header>

      {nothing ? (
        <section className="card px-6 py-12 text-center">
          <h2 className="font-semibold">Nothing to see yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            {self
              ? "Turn on sharing in your Profile, and mark cars as For trade or For sale."
              : `@${garage.username} hasn't shared any cars or a wishlist yet. They can turn it on in their Profile.`}
          </p>
        </section>
      ) : (
        <div className="space-y-10">
          <Cars title="For trade" cars={trade} currency={currency} tradeWith={tradeWith} />
          <Cars title="For sale" cars={sale} currency={currency} tradeWith={tradeWith} />
          {wishlist.length > 0 && (
            <Section title="Hunting for" count={wishlist.length}>
              <ul className="card divide-y divide-line overflow-hidden">
                {wishlist.map((w) => (
                  <Wish key={w.id} w={w} />
                ))}
              </ul>
            </Section>
          )}
          {sharing.share_collection && <Cars title="Collection" cars={rest} currency={currency} tradeWith={tradeWith} />}
          {garage.carTotal > cars.length && (
            <p className="text-center text-sm text-subtle">
              Showing {cars.length} of {garage.carTotal} cars.
            </p>
          )}
        </div>
      )}
    </>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 font-semibold">
        {title} <span className="text-subtle">· {count}</span>
      </h2>
      {children}
    </section>
  );
}

function Match({ children }: { children: ReactNode }) {
  return <span className="inline-flex h-6 items-center rounded-full bg-ok-soft px-2.5 text-xs font-medium text-ok">{children}</span>;
}

type CarsProps = { title: string; cars: SharedCar[]; currency: Currency; tradeWith: string | null };

function Cars({ title, cars, currency, tradeWith }: CarsProps) {
  if (!cars.length) return null;
  return (
    <Section title={title} count={cars.length}>
      <div className={PEG_WALL}>
        <ul className={CAR_GRID}>
          {cars.map((c) => (
            <PegCard key={c.id} car={c} details={[subtitle(c), CONDITION_LABEL[c.condition]].filter(Boolean).join(" · ")}>
              {c.asking_price != null && <span className="mt-1 block text-sm font-semibold tabular-nums">{formatMoney(c.asking_price, currency)}</span>}
              <span className="mt-2.5 flex flex-wrap gap-1.5 empty:hidden">
                {c.wanted && <Match>On your wishlist</Match>}
                {c.status !== "in_collection" && <StatusBadge status={c.status} />}
              </span>
              {tradeWith && (
                <span className="mt-auto pt-3">
                  <Link href={`/trades/new?with=${tradeWith}&get=${c.id}`} className="btn btn-ghost h-11 w-full" prefetch={false}>
                    Offer trade<span className="sr-only"> for {c.name}</span>
                  </Link>
                </span>
              )}
            </PegCard>
          ))}
        </ul>
      </div>
    </Section>
  );
}

function Wish({ w }: { w: SharedWish }) {
  return (
    <li className="flex items-center gap-3 p-3 sm:p-4">
      <div className="min-w-0 flex-1">
        <CarName name={w.name} className="font-medium" />
        <p className="truncate text-sm text-muted">{[subtitle(w), `${PRIORITY_LABEL[w.priority]} priority`].filter(Boolean).join(" · ")}</p>
      </div>
      {w.have && <Match>You have this</Match>}
      <TypeBadge type={w.type} />
    </li>
  );
}
