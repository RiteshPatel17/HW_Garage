import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Chat } from "@/components/chat";
import { BackLink } from "@/components/ui";
import { getChat } from "@/lib/chat";
import { getCars } from "@/lib/data";
import { getFriends } from "@/lib/friends";
import { normalizeUsername } from "@/lib/username";

export const metadata: Metadata = { title: "Chat" };

// Private chat with one friend. For anyone else it doesn't exist (friends/[username]/not-found.tsx).
export default async function ChatPage({ params }: PageProps<"/friends/[username]/chat">) {
  const username = normalizeUsername((await params).username);
  const [chat, friends, cars] = await Promise.all([getChat(username), getFriends(), getCars()]);
  const friend = friends?.find((f) => f.relation === "friend" && f.username === username);
  if (chat === "closed" || (typeof chat !== "string" && !friend)) notFound();
  if (typeof chat === "string" || !friend)
    return (
      <div className="mx-auto max-w-2xl">
        <BackLink href="/friends">Friends</BackLink>
        <p className="card p-4 text-sm text-muted sm:p-6">
          {chat === "setup" ? (
            <>
              Chat isn&apos;t set up in the database yet. Run <code>supabase/migrations/013_chat.sql</code> in Supabase.
            </>
          ) : (
            "Couldn't open this chat right now. Please try again."
          )}
        </p>
      </div>
    );

  return (
    <Chat
      key={username}
      friend={{ username, name: friend.name, avatar: friend.avatar, avatarUrl: friend.avatarUrl, friendshipId: friend.friendshipId }}
      start={chat}
      cars={cars
        .filter((c) => c.status !== "sold" && c.quantity > 0)
        .map(({ id, name, series, year, case_letter, type, condition, photo_url }) => ({ id, name, series, year, case_letter, type, condition, photo_url }))}
    />
  );
}
