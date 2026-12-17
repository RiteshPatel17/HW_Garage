"use client";

import { useFormStatus } from "react-dom";
import type { ButtonHTMLAttributes } from "react";

// Submit button that disables itself while its form is being sent, so a double tap
// on a slow phone connection doesn't change a quantity twice or submit twice.
export function PendingButton({ disabled, className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={`${className} ${pending ? "cursor-progress opacity-60" : ""}`}
      {...props}
    >
      {children}
    </button>
  );
}
