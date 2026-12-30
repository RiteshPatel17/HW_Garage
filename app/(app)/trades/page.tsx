import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AskForm, FriendRequestRow, MyRequestRow } from "@/components/requests";
import { MarkTradesSeen, TradeCard } from "@/components/trades";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import { getCars, getWishlist } from "@/lib/data";
import { getUnread } from "@/lib/chat";
import { getFriends } from "@/lib/friends";
import { MAX_REQUESTS } from "@/lib/request-limits";
import { getRequests, type OfferedCar, type Requests } from "@/lib/requests";
import { getTradeBadge, getTradeMatches, getTrades, type Trade, type TradeCar, type TradeMatch } from "@/lib/trades";

export const metadata: Metadata = { title: "Trades" };

export default async function TradesPage() {
  const [trades, waiting, requests] = await Promise.all([getTrades(), getTradeBadge(), getRequests()]);
  // Cars you could offer instead, for answering an offer right on its card
  const answering = Array.isArray(trades) && trades.some((t) => t.status === "pending" && !t.mine);
  // ...or for something a friend is looking for
  const offering = requests?.friends.some((r) => !r.offered);
  const cars: OfferedCar[] = answering || offering
    ? (await getCars())
        .filter((c) => c.status !== "sold" && c.quantity > 0)
        .map(({ id, name, series, year, case_letter, type, condition, photo_url }) => ({ id, name, series, year, case_letter, type, condition, photo_url }))
    : [];
  const mine: TradeCar[] = answering ? cars : [];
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
          {requests && <CarRequests requests={requests} cars={cars} trades={trades} />}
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

const cards = (list: Trade[], mine?: TradeCar[], friends?: Set<string>) =>
  list.map((t) => <TradeCard key={t.id} trade={t} mine={mine} chat={friends?.has(t.other.username)} />);

async function Lists({ trades, mine }: { trades: Trade[]; mine: TradeCar[] }) {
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
  // Agreed: a chat button to arrange the meetup, if you're still friends and chat is set up
  const [friends, unread] = agreed.length ? await Promise.all([getFriends(), getUnread()]) : [null, null];
  const chat = new Set(unread && friends?.filter((f) => f.relation === "friend").map((f) => f.username));
  return (
    <>
      <Group title="Offers for you" count={incoming.length}>
        {cards(incoming, mine)}
      </Group>
      <Group title="Trade agreed" count={agreed.length}>
        {cards(agreed, undefined, chat)}
      </Group>
      <Group title="Waiting for an answer" count={sent.length}>
        {cards(sent)}
      </Group>
    </>
  );
}

// Cars friends are looking for, and the ones you're asking for
async function CarRequests({ requests, cars, trades }: { requests: Requests; cars: OfferedCar[]; trades: Trade[] }) {
  const { mine } = requests;
  // Already being traded? Don't ask for the same car again
  const open = trades.filter((t) => t.status === "pending" || t.status === "accepted");
  const friends = requests.friends.filter(
    (r) => !open.some((t) => t.other.username === r.from.username && t.give.some((c) => c.id && r.matches.includes(c.id))),
  );
  const coming = (name: string) => open.find((t) => t.get.some((c) => c.name.toLowerCase() === name.toLowerCase()))?.other.username;
  const asked = new Set(mine.map((r) => r.name.toLowerCase()));
  const ideas = (await getWishlist())
    .filter((w) => !w.found && !asked.has(w.name.toLowerCase()))
    .slice(0, 4)
    .map(({ name, series, year }) => ({ name, series, year }));
  return (
    <>
      {friends.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">
            Friends are looking for <span className="text-subtle">· {friends.length}</span>
          </h2>
          <ul className="card divide-y divide-line p-4 sm:p-5">
            {friends.map((r) => (
              <FriendRequestRow key={r.id} request={r} cars={cars} />
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="mb-3 font-semibold">
          You&apos;re looking for {mine.length > 0 && <span className="text-subtle">· {mine.length}</span>}
        </h2>
        <div className="card p-4 sm:p-5">
          {mine.length ? (
            <ul className="mb-4 divide-y divide-line border-b border-line">
              {mine.map((r) => (
                <MyRequestRow key={r.id} request={r} tradingWith={coming(r.name)} />
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-muted">Hunting for a car? Ask your friends. If someone has it, they can offer you theirs.</p>
          )}
          <AskForm ideas={ideas} full={mine.length >= MAX_REQUESTS} />
        </div>
      </section>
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
