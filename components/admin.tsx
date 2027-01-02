"use client";

// Buttons of the admin panel
import { useState, useTransition } from "react";
import { closeReport, mutePerson, reviewPost } from "@/app/(app)/community/actions";
import type { Result } from "@/lib/call";

type Choice = { label: string; run: () => Promise<Result>; danger?: boolean };

function Buttons({ choices }: { choices: Choice[] }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {choices.map((c) => (
        <button
          key={c.label}
          type="button"
          className={`btn ${c.danger ? "btn-danger" : "btn-ghost"}`}
          disabled={busy}
          onClick={() => start(async () => setError((await c.run()).error ?? null))}
        >
          {c.label}
        </button>
      ))}
      <p role="alert" className="text-sm text-danger empty:hidden">
        {error}
      </p>
    </div>
  );
}

const mute = (user: string, muted: boolean): Choice[] =>
  muted
    ? [{ label: "Let them post again", run: () => mutePerson(user, null) }]
    : [
        { label: "Mute 7 days", run: () => mutePerson(user, 7) },
        { label: "Mute for good", run: () => mutePerson(user, 0), danger: true },
      ];

export function PostButtons({ id, user, muted, gone }: { id: string; user: string; muted: boolean; gone: boolean }) {
  const answers: Choice[] = gone
    ? [{ label: "Close", run: () => reviewPost(id, false) }]
    : [
        { label: "Keep it", run: () => reviewPost(id, true) },
        { label: "Remove", run: () => reviewPost(id, false), danger: true },
      ];
  return <Buttons choices={[...answers, ...mute(user, muted)]} />;
}

export const PersonButtons = ({ id, user, muted }: { id: string; user: string; muted: boolean }) => (
  <Buttons choices={[{ label: "Close report", run: () => closeReport(id) }, ...mute(user, muted)]} />
);

export const UnmuteButton = ({ user }: { user: string }) => <Buttons choices={mute(user, true)} />;
