"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { acceptFriendRequest, findUser, removeFriendship, sendFriendRequest } from "@/app/(app)/friends/actions";
import type { Friend, FoundUser } from "@/lib/friends";
import { normalizeUsername, USERNAME_MAX } from "@/lib/username";
import { Avatar } from "./ui";
import { CheckIcon, SearchIcon } from "./icons";

// Your own username, ready to send to someone
export function ShareUsername({ username }: { username: string }) {
  const [copied, setCopied] = useState(false);
  const text = `Add me on HW Garage: @${username}`;

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        // cancelled or not allowed: fall back to copying
      }
    }
    await navigator.clipboard.writeText(`@${username}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button type="button" onClick={share} className="btn btn-ghost h-10">
      {copied ? <CheckIcon width={18} height={18} /> : null}
      {copied ? "Copied" : "Share my username"}
    </button>
  );
}

const RELATION_LABEL = { friend: "Friends", sent: "Request sent", self: "That's you" } as const;

// Find someone by their exact username and send a request
export function AddFriend() {
  const [name, setName] = useState("");
  const [found, setFound] = useState<FoundUser | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, start] = useTransition();

  function search(e: React.FormEvent) {
    e.preventDefault();
    setFound(null);
    setMessage(null);
    start(async () => {
      const r = await findUser(name);
      if (r.user) setFound(r.user);
      else setMessage({ text: r.error ?? "Not found.", ok: false });
    });
  }

  function add(user: FoundUser) {
    start(async () => {
      const r = await sendFriendRequest(user.username);
      setMessage({ text: r.message, ok: r.ok });
      if (r.result === "sent" || r.result === "pending") setFound({ ...user, relation: "sent" });
      if (r.result === "accepted" || r.result === "friends") setFound({ ...user, relation: "friend" });
    });
  }

  return (
    <div>
      <form onSubmit={search} data-ask="Sign up to add friends" className="flex gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-subtle">@</span>
          <input
            className="field pl-7"
            value={name}
            onChange={(e) => {
              setName(normalizeUsername(e.target.value));
              setMessage(null);
            }}
            maxLength={USERNAME_MAX}
            placeholder="their_username"
            aria-label="Their username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy || name.length < 3}>
          <SearchIcon width={18} height={18} />
          <span className="hidden sm:inline">Find</span>
        </button>
      </form>

      {found && (
        <div className="anim-rise mt-3 flex items-center gap-3 rounded-xl border border-line bg-bg p-3">
          <Avatar user={found} size={44} />
          <p className="min-w-0 flex-1 truncate font-semibold">@{found.username}</p>
          {found.relation === "none" || found.relation === "incoming" ? (
            <button type="button" onClick={() => add(found)} disabled={busy} className="btn btn-primary h-10">
              {found.relation === "incoming" ? "Accept" : "Add friend"}
            </button>
          ) : (
            <span className="text-sm text-muted">{RELATION_LABEL[found.relation]}</span>
          )}
        </div>
      )}

      {message && (
        <p className={`mt-2 text-sm ${message.ok ? "text-ok" : "text-muted"}`} role="status">
          {message.text}
        </p>
      )}
    </div>
  );
}

// One person in a list, with the buttons that fit: accept/decline, cancel, or remove
export function FriendRow({ friend }: { friend: Friend }) {
  const [busy, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = (action: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await action();
      if (!r.ok) setError(r.error ?? "Something went wrong.");
    });
  const remove = () => run(() => removeFriendship(friend.friendshipId));
  const isFriend = friend.relation === "friend";
  const note = isFriend ? "See their garage" : friend.relation === "incoming" ? "Wants to be friends" : "Waiting for them";
  const who = (
    <>
      <Avatar user={friend} size={44} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-semibold ${isFriend ? "group-hover:text-accent" : ""}`}>@{friend.username}</span>
        <span className={`block truncate text-sm ${error ? "text-danger" : "text-muted"}`}>
          {error ?? [friend.name, note].filter(Boolean).join(" · ")}
        </span>
      </span>
    </>
  );

  return (
    <li className={`flex items-center gap-3 py-3 transition-opacity ${busy ? "opacity-50" : ""}`}>
      {friend.relation === "friend" ? (
        <Link href={`/friends/${friend.username}`} className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl">
          {who}
        </Link>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{who}</div>
      )}
      <div className="flex shrink-0 gap-2">
        {friend.relation === "incoming" && (
          <>
            <button type="button" onClick={remove} disabled={busy} className="btn btn-ghost h-10">
              Decline
            </button>
            <button type="button" onClick={() => run(() => acceptFriendRequest(friend.friendshipId))} disabled={busy} className="btn btn-primary h-10">
              Accept
            </button>
          </>
        )}
        {friend.relation === "sent" && (
          <button type="button" onClick={remove} disabled={busy} className="btn btn-ghost h-10">
            Cancel
          </button>
        )}
        {friend.relation === "friend" &&
          (confirming ? (
            <>
              <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="btn btn-ghost h-10">
                Keep
              </button>
              <button type="button" onClick={remove} disabled={busy} className="btn btn-danger h-10">
                Remove
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="btn btn-ghost h-10 text-muted" aria-label={`Remove @${friend.username}`}>
              Remove
            </button>
          ))}
      </div>
    </li>
  );
}
