"use client";

import { TrashIcon } from "./icons";
import { PendingButton } from "./pending-button";

// Delete with a confirm step, so a mis-tap on a phone doesn't lose a car
export function DeleteButton({ action, label }: { action: () => Promise<void>; label: string }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`Delete "${label}"? This can't be undone.`)) e.preventDefault();
      }}
    >
      <PendingButton className="btn btn-danger h-10 shrink-0 px-3" aria-label={`Delete ${label}`}>
        <TrashIcon width={18} height={18} />
        <span className="hidden sm:inline">Delete</span>
      </PendingButton>
    </form>
  );
}
