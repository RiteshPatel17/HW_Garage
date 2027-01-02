"use client";

import { useActionState, useState, useTransition } from "react";
import { deleteAccount, type FormState } from "@/app/(app)/actions";
import { deleteMyMessages } from "@/app/(app)/friends/chat-actions";
import { DELETE_CONFIRM } from "@/lib/site";
import { TrashIcon } from "./icons";

// Profile: download everything, or permanently delete the account (after typing DELETE)
export function AccountData() {
  const [state, action, deleting] = useActionState<FormState, FormData>(deleteAccount, undefined);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-medium">Download my data</h3>
          <p className="mt-1 text-sm text-muted">Your cars, wishlist, settings and messages you sent, as a file you can keep.</p>
        </div>
        <a href="/api/export" download className="btn btn-ghost shrink-0">
          Download
        </a>
      </div>

      <div className="h-px bg-line" />

      <DeleteMessages />

      <div className="h-px bg-line" />

      <div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-medium text-danger">Delete account</h3>
            <p className="mt-1 text-sm text-muted">Permanently removes your account, cars, wishlist, settings, photos and messages.</p>
          </div>
          {!open && (
            <button type="button" onClick={() => setOpen(true)} className="btn btn-danger shrink-0">
              <TrashIcon width={18} height={18} /> Delete account
            </button>
          )}
        </div>

        {open && (
          <form action={action} className="mt-4 space-y-3 rounded-xl border border-danger/40 bg-danger-soft p-4">
            <p className="text-sm text-fg">
              This can&apos;t be undone. Download your data first if you want a copy. Type <strong>{DELETE_CONFIRM}</strong> to
              confirm.
            </p>
            <label className="block">
              <span className="sr-only">Type {DELETE_CONFIRM} to confirm</span>
              <input
                name="confirm"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-invalid={state?.field === "confirm" || undefined}
                className="field"
                placeholder={DELETE_CONFIRM}
              />
            </label>
            <p role="alert" className="text-sm text-danger empty:hidden">
              {state?.error}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={typed !== DELETE_CONFIRM || deleting} className="btn bg-danger text-bg hover:opacity-90">
                {deleting ? "Deleting…" : "Delete everything"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setTyped("");
                }}
                className="btn btn-ghost"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// Every message you ever sent, in the community too, also to people who aren't your friends any more
function DeleteMessages() {
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 className="font-medium">Delete my messages</h3>
        <p className={`mt-1 text-sm ${note && !note.ok ? "text-danger" : "text-muted"}`} role="status">
          {asking ? "Everything you sent goes, for your friends too. This can't be undone." : (note?.text ?? "Every message you've sent, to friends and in the community.")}
        </p>
      </div>
      {asking ? (
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={() =>
              start(async () => {
                const r = await deleteMyMessages();
                setNote({ ok: r.ok, text: r.ok ? "Your messages are deleted." : (r.error ?? "Something went wrong.") });
                setAsking(false);
              })
            }
          >
            {busy ? "Deleting…" : "Delete all"}
          </button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAsking(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-ghost shrink-0" onClick={() => setAsking(true)}>
          Delete messages
        </button>
      )}
    </div>
  );
}
