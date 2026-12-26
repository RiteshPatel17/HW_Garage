import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { MarkTradesSeen, TradeCard } from "@/components/trades";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import { getCars } from "@/lib/data";
import { getTradeBadge, getTradeMatches, getTrades, type Trade, type TradeCar, type TradeMatch } from "@/lib/trades";

export const metadata: Metadata = { title: "Trades" };

export default async function TradesPage() {
  const [trades, waiting] = await Promise.all([getTrades(), getTradeBadge()]);
  // Cars you could offer instead, for answering an offer right on its card
  const answering = Array.isArray(trades) && trades.some((t) => t.status === "pending" && !t.mine);
  const mine: TradeCar[] = answering
    ? (await getCars())
        .filter((c) => c.status !== "sold" && c.quantity > 0)
        .map(({ id, name, series, year, case_letter, type, condition, photo_url }) => ({ id, name, series, year, case_letter, type, condition, photo_url }))
    : [];
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Trades" subtitle="Offer your cars for a friend's, then meet up and swap." />
      {trades === null ? (
        <p className="card p-4 text-sm text-muted sm:p-6">
          Trades aren&apos;t set up in the database yet. Run <code>supabase/migrations/009_trades.sql</code> in Supabase.
        </p>
      ) : trades === "error" ? (
        <p className="card p-4 text-sm text-muted sm:p-6">Couldn&apos;t load your trades right now. Please try again.</p>
      ) : (
        <div className="space-y-8">
          {waiting > 0 && <MarkTradesSeen />}
          <div className="space-y-8" data-tour="trades">
            <Lists trades={trades} mine={mine} />
          </div>
          <Suspense>
            <Matches />
          </Suspense>
          <Past trades={trades} />
        </div>
      )}
    </div>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (!count) return null;
  return (
    <section>
      <h2 className="mb-3 font-semibold">
        {title} <span className="text-subtle">· {count}</span>
      </h2>
      <ul className="space-y-3">{children}</ul>
    </section>
  );
}

const cards = (list: Trade[], mine?: TradeCar[]) => list.map((t) => <TradeCard key={t.id} trade={t} mine={mine} />);

function Lists({ trades, mine }: { trades: Trade[]; mine: TradeCar[] }) {
  const incoming = trades.filter((t) => t.status === "pending" && !t.mine);
  const agreed = trades.filter((t) => t.status === "accepted");
  const sent = trades.filter((t) => t.status === "pending" && t.mine);
  if (!incoming.length && !agreed.length && !sent.length)
    return (
      <EmptyState
        title="No open trades"
        text="Open a friend's garage and tap Offer trade on a car you'd like."
        href="/friends"
        cta="Go to friends"
      />
    );
  return (
    <>
      <Group title="Offers for you" count={incoming.length}>
        {cards(incoming, mine)}
      </Group>
      <Group title="Trade agreed" count={agreed.length}>
        {cards(agreed)}
      </Group>
      <Group title="Waiting for an answer" count={sent.length}>
        {cards(sent)}
      </Group>
    </>
  );
}

function Past({ trades }: { trades: Trade[] }) {
  const past = trades.filter((t) => t.status !== "pending" && t.status !== "accepted");
  return (
    <Group title="Past" count={past.length}>
      {cards(past)}
    </Group>
  );
}

const names = (cars: { name: string }[]) =>
  cars
    .slice(0, 3)
    .map((c) => c.name)
    .join(", ") + (cars.length > 3 ? ` and ${cars.length - 3} more` : "");

function matchHref({ other, theyHave, theyWant }: TradeMatch) {
  const q = new URLSearchParams({ with: other.username });
  if (theyHave[0]) q.set("get", theyHave[0].id);
  if (theyWant[0]) q.set("give", theyWant[0].id);
  return `/trades/new?${q}`;
}

// Friends who have something on your wishlist, or are hunting for something you have
async function Matches() {
  const matches = await getTradeMatches();
  if (!matches.length) return null;
  return (
    <section>
      <h2 className="mb-3 font-semibold">Matches with friends</h2>
      <ul className="card divide-y divide-line overflow-hidden">
        {matches.map((m) => (
          <li key={m.other.username} className="flex flex-wrap items-center gap-3 p-3 sm:p-4">
            <Avatar user={m.other} size={44} />
            <div className="min-w-0 flex-1 basis-48">
              <p className="truncate font-semibold">@{m.other.username}</p>
              {m.theyHave.length > 0 && (
                <p className="text-sm text-muted">
                  Has <span className="text-fg">{names(m.theyHave)}</span> from your wishlist
                </p>
              )}
              {m.theyWant.length > 0 && (
                <p className="text-sm text-muted">
                  Wants your <span className="text-fg">{names(m.theyWant)}</span>
                </p>
              )}
            </div>
            <Link href={matchHref(m)} className="btn btn-ghost h-11 w-full sm:w-auto">
              Offer trade
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
