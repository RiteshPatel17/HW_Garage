"use client";

// The room everyone shares
import { useState, useTransition } from "react";
import { agreeToRules, deletePost, postMessage } from "@/app/(app)/community/actions";
import { MAX_POST, type CommunityPage } from "@/lib/chat-types";
import { ChatRoom } from "./chat-room";
import { PersonMenu } from "./person-menu";

export function Community({ start }: { start: CommunityPage }) {
  return (
    <ChatRoom
      url="/api/community"
      start={start}
      label="Community messages"
      writeTo="Message everyone"
      intro="Say hi, show off a find or ask a question. Everyone who's signed in can read this."
      max={MAX_POST}
      onSend={postMessage}
      onDelete={deletePost}
      menu={(m, page, refresh) => <PersonMenu username={m.username!} message={{ id: m.id, admin: page.me.admin }} onGone={refresh} />}
      instead={({ me }, refresh) => (me.muted ? <Muted until={me.muted_until} /> : me.agreed ? null : <Rules onAgreed={refresh} />)}
      header={
        <header className="pb-3">
          <h1 className="font-display text-3xl font-bold leading-tight">Community</h1>
          <p className="text-sm text-muted">Chat with every collector on HW Garage.</p>
        </header>
      }
    />
  );
}

function Muted({ until }: { until: string | null }) {
  return (
    <p className="border-t border-line p-4 text-sm text-muted" suppressHydrationWarning>
      You can read, but not post{until ? ` until ${new Date(until).toLocaleDateString([], { month: "long", day: "numeric" })}` : ""}, because a message
      broke the rules.
    </p>
  );
}

function Rules({ onAgreed }: { onAgreed: () => void }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="border-t border-line p-4">
      <h2 className="font-semibold">Before you post</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
        <li>Be kind. No threats, slurs, scams or spam.</li>
        <li>Everyone sees your username. Never share your name, school, address, phone number or social accounts.</li>
        <li>Meet only in public, and with a parent or guardian if you&apos;re under 18.</li>
        <li>See something wrong? Tap … next to it to report or block.</li>
      </ul>
      <p role="alert" className="mt-2 text-sm text-danger empty:hidden">
        {error}
      </p>
      <button
        type="button"
        className="btn btn-primary mt-3 w-full"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const r = await agreeToRules();
            if (r.ok) onAgreed();
            else setError(r.error ?? null);
          })
        }
      >
        I agree
      </button>
    </div>
  );
}
