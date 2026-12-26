"use client";

import { useActionState, useState } from "react";
import { addWish, type FormState } from "@/app/(app)/actions";
import { PRIORITIES, PRIORITY_LABEL } from "@/lib/cars";
import { PlusIcon } from "./icons";
import { TypeOptions } from "./ui";

export function WishForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addWish, undefined);
  const [open, setOpen] = useState(false);

  // React clears the form after each submit; refill it if the save failed
  const v = state?.values;

  return (
    <form action={action} data-adds="wish" className="card mb-6 p-3 sm:p-4">
      <div className="flex gap-2">
        <label htmlFor="wish-name" className="sr-only">
          Car you&apos;re looking for
        </label>
        <input
          id="wish-name"
          name="name"
          required
          maxLength={120}
          defaultValue={v?.name}
          aria-invalid={state?.field === "name" || undefined}
          aria-describedby={state?.error ? "wish-error" : undefined}
          placeholder="Add a car you're hunting for…"
          className="field"
          onFocus={() => setOpen(true)}
          autoComplete="off"
        />
        <button className="btn btn-primary shrink-0 px-3 sm:px-4" disabled={pending} aria-label="Add to wishlist">
          <PlusIcon width={18} height={18} />
          <span className="hidden sm:inline">Add</span>
        </button>
      </div>

      {open && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <input name="series" maxLength={120} defaultValue={v?.series} placeholder="Series" aria-label="Series" className="field" />
          <input name="year" type="number" inputMode="numeric" min={1968} max={2100} defaultValue={v?.year} placeholder="Year" aria-label="Year" className="field" />
          <select name="type" aria-label="Type" defaultValue={v?.type ?? "mainline"} className="field">
            <TypeOptions />
          </select>
          <select name="priority" aria-label="Priority" defaultValue={v?.priority ?? "medium"} className="field">
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]} priority
              </option>
            ))}
          </select>
        </div>
      )}
      {state?.error && (
        <p id="wish-error" role="alert" className="mt-2 text-sm text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
