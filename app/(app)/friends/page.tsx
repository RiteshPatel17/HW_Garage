import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { Bar } from "@/components/skeletons";
import { AddFriend, FriendRow, ShareUsername } from "@/components/friends";
import { BlockedRow } from "@/components/person-menu";
import { ChevronIcon } from "@/components/icons";
import { getBlocked, getFriends, type Friend } from "@/lib/friends";
import { getUnread } from "@/lib/chat";
import { isGuest } from "@/lib/guest";
import { getNavUser } from "@/lib/user";

export const metadata: Metadata = { title: "Friends" };

export default async function FriendsPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Friends" subtitle="Add collectors by their username, then chat, or open their garage to see what they're trading and hunting for." />
      <div className="space-y-4">
        <section data-tour="friends" className="card p-4 sm:p-6">
          <h2 className="font-semibold">Add a friend</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Ask them for their username, or share yours.</p>
          <AddFriend />
          <Suspense fallback={<Bar className="mt-4 h-10 w-48" />}>
            <MyUsername />
          </Suspense>
        </section>
        {!(await isGuest()) && (
          <Link href="/community" className="card group flex items-center gap-3 p-4 sm:p-6">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold group-hover:text-accent">Community</span>
              <span className="block text-sm text-muted">Chat with every collector on HW Garage</span>
            </span>
            <ChevronIcon className="shrink-0 text-subtle" />
          </Link>
        )}
        <Suspense fallback={<Bar className="h-40 w-full rounded-2xl" />}>
          <Lists />
        </Suspense>
        <Suspense>
          <Blocked />
        </Suspense>
      </div>
    </div>
  );
}

async function MyUsername() {
  const user = await getNavUser();
  if (!user?.username) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      <p className="text-sm text-muted">
        You&apos;re <strong className="text-fg">@{user.username}</strong>
      </p>
      <div className="flex flex-wrap gap-2">
        <Link href={`/friends/${user.username}`} className="btn btn-ghost h-10">
          What friends see
        </Link>
        <ShareUsername username={user.username} />
      </div>
    </div>
  );
}

function List({ title, people, note, unread }: { title: string; people: Friend[]; note?: string; unread?: Record<string, number> | null }) {
  if (!people.length) return null;
  return (
    <section className="card p-4 sm:p-6">
      <h2 className="font-semibold">
        {title} <span className="text-subtle">· {people.length}</span>
      </h2>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      <ul className="mt-1 divide-y divide-line">
        {people.map((f) => (
          <FriendRow key={f.friendshipId} friend={f} unread={unread ? (unread[f.username] ?? 0) : undefined} />
        ))}
      </ul>
    </section>
  );
}

async function Blocked() {
  const people = await getBlocked();
  if (!people.length) return null;
  return (
    <details className="card p-4 sm:p-6">
      <summary className="cursor-pointer font-semibold">
        Blocked <span className="text-subtle">· {people.length}</span>
      </summary>
      <p className="mt-1 text-sm text-muted">They can&apos;t find you or contact you. Unblocking doesn&apos;t make you friends again.</p>
      <ul className="mt-1 divide-y divide-line">
        {people.map((p) => (
          <BlockedRow key={p.id} user={p} />
        ))}
      </ul>
    </details>
  );
}

async function Lists() {
  const [all, unread] = await Promise.all([getFriends(), getUnread()]);
  if (!all)
    return (
      <p className="card p-4 text-sm text-muted sm:p-6">
        Friends aren&apos;t set up in the database yet. Run <code>supabase/migrations/006_friends.sql</code> in Supabase.
      </p>
    );
  const of = (r: Friend["relation"]) => all.filter((f) => f.relation === r);
  // Whoever wrote to you first
  const friends = of("friend").sort((a, b) => (unread?.[b.username] ? 1 : 0) - (unread?.[a.username] ? 1 : 0));
  return (
    <>
      <List title="Requests" people={of("incoming")} />
      {friends.length ? (
        <List title="Friends" people={friends} unread={unread} />
      ) : (
        <section className="card px-6 py-10 text-center">
          <h2 className="font-semibold">No friends yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            Add the collectors you know, so you can show off finds, ask for cars and set up trades.
          </p>
        </section>
      )}
      <List title="Sent" people={of("sent")} note="They'll see your request next time they open Friends." />
    </>
  );
}
