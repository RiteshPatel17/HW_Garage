"use client";

// Private chat with one friend: messages, and cars from your garage
import Link from "next/link";
import { useCallback } from "react";
import { deleteMessage, readChat, sendMessage } from "@/app/(app)/friends/chat-actions";
import { CHAT_READ, MAX_MESSAGE, type ChatPage } from "@/lib/chat-types";
import type { OfferedCar } from "@/lib/requests";
import { ChatRoom } from "./chat-room";
import { BackIcon } from "./icons";
import { PersonMenu } from "./person-menu";
import { Avatar, type AvatarUser } from "./ui";

type Friend = AvatarUser & { username: string; friendshipId: string };

export function Chat({ friend, start, cars }: { friend: Friend; start: ChatPage; cars: OfferedCar[] }) {
  const { username } = friend;
  // They aren't told that you've read it
  const onSeen = useCallback(
    (at: string) => {
      readChat(username, at)
        .then(() => window.dispatchEvent(new Event(CHAT_READ)))
        .catch(() => {});
    },
    [username],
  );
  return (
    <ChatRoom
      url={`/api/chat/${username}`}
      start={start}
      label={`Messages with @${username}`}
      writeTo={`Message @${username}`}
      intro={`This is your private chat with @${username}. Don't share your address, phone number or passwords.`}
      max={MAX_MESSAGE}
      cars={cars}
      onSend={(body, car) => sendMessage(username, body, car?.id ?? null)}
      onDelete={deleteMessage}
      onSeen={onSeen}
      header={
        <header className="flex items-center gap-1 pb-3">
          <Link href="/friends" aria-label="Back to friends" className="icon-btn -ml-2 shrink-0">
            <BackIcon />
          </Link>
          <Link href={`/friends/${friend.username}`} className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl">
            <Avatar user={friend} size={40} />
            <span className="min-w-0">
              <h1 className="truncate font-semibold leading-tight group-hover:text-accent">@{friend.username}</h1>
              {friend.name && <span className="block truncate text-sm text-muted">{friend.name}</span>}
            </span>
          </Link>
          <PersonMenu username={friend.username} friendshipId={friend.friendshipId} leave />
        </header>
      }
    />
  );
}
