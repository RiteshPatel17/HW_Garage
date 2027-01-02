"use client";

import { useState, useTransition } from "react";
import type { Result } from "@/lib/call";
import { reportPost, reviewPost } from "@/app/(app)/community/actions";
import { blockUser, removeFriendship, reportUser, sendFriendRequest, unblockUser } from "@/app/(app)/friends/actions";
import type { BlockedUser } from "@/lib/friends";
import { MAX_REPORT_DETAILS, REPORT_REASONS, type ReportReason } from "@/lib/safety";
import { useGuest } from "./guest";
import { ChevronIcon, MoreIcon } from "./icons";
import { Sheet } from "./sheet";
import { toast } from "./toaster";
import { Avatar } from "./ui";

type Step = "menu" | "remove" | "block" | "report";

// The "…" button next to someone: remove, block or report them.
// message: next to a community message, which is what gets reported. onGone then also runs for a report or removal.
// friendshipId: only for friends. leave: we're on their page, which is gone once they're blocked or removed.
export function PersonMenu({
  username,
  friendshipId,
  leave = false,
  message,
  onGone,
}: {
  username: string;
  friendshipId?: string;
  leave?: boolean;
  message?: { id: string; admin: boolean };
  onGone?: () => void;
}) {
  const [step, setStep] = useState<Step | null>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (useGuest()) return null;

  const go = (to: Step) => {
    setError(null);
    setStep(to);
  };
  const run = (action: () => Promise<Result>, done: string, gone: boolean) =>
    start(async () => {
      setError(null);
      const r = await action().catch((e) => {
        if (String(e?.digest).startsWith("NEXT_REDIRECT")) toast({ text: done }); // it worked, and we're moving to Friends
        throw e;
      });
      if (!r.ok) return setError(r.error ?? "Something went wrong. Try again.");
      toast({ text: done });
      setStep(null);
      setReason(null);
      setDetails("");
      if (gone) onGone?.();
    });

  const title = { menu: `@${username}`, remove: `Remove @${username}?`, block: `Block @${username}?`, report: `Report @${username}` };
  const back = (
    <button type="button" className="btn btn-ghost flex-1" disabled={busy} onClick={() => go("menu")}>
      Go back
    </button>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => go("menu")}
        aria-haspopup="dialog"
        aria-label={`More for @${username}`}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-raised hover:text-fg"
      >
        <MoreIcon />
      </button>

      {step && (
        <Sheet label={title[step]} onClose={() => setStep(null)}>
          <div className="p-5 pt-6 sm:p-6">
            <h2 className="pr-12 font-display text-2xl font-bold leading-tight [overflow-wrap:anywhere]">{title[step]}</h2>

            {step === "menu" && (
              <ul className="mt-4 divide-y divide-line">
                {friendshipId && <Option title="Remove friend" text="They aren't told. You can add each other again." onClick={() => go("remove")} />}
                {message && (
                  <Option
                    title="Add friend"
                    text="Only people you know: friends see your name from Google."
                    onClick={() => run(() => sendFriendRequest(username).then((r) => ({ ok: r.ok, error: r.message })), `Request sent to @${username}`, false)}
                  />
                )}
                <Option title="Block" text="They can't find you, message you or offer you trades." onClick={() => go("block")} />
                <Option
                  title={message ? "Report message" : "Report"}
                  text="Tell the person who runs HW Garage about a problem."
                  onClick={() => go("report")}
                />
                {message?.admin && (
                  <Option title="Remove message" text="Admin: deletes it for everyone." onClick={() => run(() => reviewPost(message.id, false), "Message removed", true)} />
                )}
              </ul>
            )}

            {step === "remove" && (
              <>
                <p className="mt-3 text-muted">You won&apos;t see each other&apos;s garages or your chat, and open offers between you are taken back.</p>
                <div className="mt-6 flex gap-2">
                  {back}
                  <button
                    type="button"
                    className="btn btn-danger flex-1"
                    disabled={busy}
                    onClick={() => run(() => removeFriendship(friendshipId!, leave), `Removed @${username}`, true)}
                  >
                    Remove
                  </button>
                </div>
              </>
            )}

            {step === "block" && (
              <>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">
                  <li>They can&apos;t find you, message you or see your garage. Your chat closes for both of you.</li>
                  <li>Offers and agreed trades between you are called off, and your trades with them are hidden from you.</li>
                  <li>We don&apos;t tell them. You can unblock them under Friends.</li>
                </ul>
                <div className="mt-6 flex gap-2">
                  {back}
                  <button
                    type="button"
                    className="btn btn-danger flex-1"
                    disabled={busy}
                    onClick={() => run(() => blockUser(username, leave), `Blocked @${username}`, true)}
                  >
                    Block
                  </button>
                </div>
              </>
            )}

            {step === "report" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reason) return setError("Pick what's wrong first.");
                  run(
                    message
                      ? () => reportPost(message.id, reason, alsoBlock ? username : undefined)
                      : () => reportUser({ username, reason, details, block: alsoBlock, leave }),
                    alsoBlock ? `Reported and blocked @${username}` : `Reported @${username}. Thank you.`,
                    alsoBlock || !!message,
                  );
                }}
              >
                <p className="mt-2 text-sm text-muted">
                  They won&apos;t know it was you.{" "}
                  {message
                    ? "You won't see this message any more."
                    : "The last messages they sent you, in chat and with trade offers, and the cars they're asking for are included."}{" "}
                  If you&apos;re in danger, call your local emergency number.
                </p>
                <fieldset className="mt-4">
                  <legend className="text-sm font-medium">What&apos;s wrong?</legend>
                  <div className="mt-1">
                    {(Object.keys(REPORT_REASONS) as ReportReason[]).map((r) => (
                      <label key={r} className="flex min-h-11 cursor-pointer items-center gap-3">
                        <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="h-5 w-5 accent-accent" />
                        {REPORT_REASONS[r]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {!message && (
                  <label className="mt-3 block text-sm font-medium">
                    What happened? <span className="font-normal text-subtle">(optional)</span>
                    <textarea
                      className="field mt-1.5 h-24 py-2.5 font-normal"
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      maxLength={MAX_REPORT_DETAILS}
                    />
                  </label>
                )}
                <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} className="h-5 w-5 accent-accent" />
                  Block them too
                </label>
                <div className="mt-4 flex gap-2">
                  {back}
                  <button type="submit" className="btn btn-primary flex-1" disabled={busy}>
                    {busy ? "Sending…" : "Send report"}
                  </button>
                </div>
              </form>
            )}

            <p role="alert" className="mt-3 text-sm text-danger empty:hidden">
              {error}
            </p>
          </div>
        </Sheet>
      )}
    </>
  );
}

function Option({ title, text, onClick }: { title: string; text: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="group flex w-full items-center gap-3 py-3.5 text-left">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold group-hover:text-accent">{title}</span>
          <span className="block text-sm text-muted">{text}</span>
        </span>
        <ChevronIcon className="shrink-0 text-subtle" />
      </button>
    </li>
  );
}

// Someone you blocked, in the list under Friends
export function BlockedRow({ user }: { user: BlockedUser }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState(false);
  return (
    <li className={`flex items-center gap-3 py-3 ${busy ? "opacity-50" : ""}`}>
      <Avatar user={{ ...user, avatarUrl: null }} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">@{user.username}</span>
        {error && <span className="block text-sm text-danger">Couldn&apos;t unblock. Try again.</span>}
      </span>
      <button
        type="button"
        className="btn btn-ghost h-10"
        disabled={busy}
        aria-label={`Unblock @${user.username}`}
        onClick={() => start(async () => setError(!(await unblockUser(user.id)).ok))}
      >
        Unblock
      </button>
    </li>
  );
}
