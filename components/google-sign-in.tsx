"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { MIN_AGE } from "@/lib/site";
import { Portal, markEntering } from "./portal";

export const SIGN_IN_FAILED = "Sign-in didn't work. Please try again.";

// "Continue with Google", shared by the landing page and the sign-up panel.
// Render `circle` somewhere full-screen: it grows from the button while Google loads.
export function useGoogleSignIn(startError = "") {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(startError);
  const [portal, setPortal] = useState<{ x: number; y: number } | null>(null);

  // Coming back with the browser's Back button restores this page as it was: take the circle away
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setPortal(null);
      setLoading(false);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  async function signIn(e: React.MouseEvent<HTMLButtonElement>) {
    setLoading(true);
    setError("");
    // Grow an accent circle from the button while Google loads; the app shrinks it away on arrival
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const b = e.currentTarget.getBoundingClientRect();
      setPortal({ x: b.left + b.width / 2, y: b.top + b.height / 2 });
      markEntering();
    }
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    // On success the browser is already leaving the page; only a failure lands here
    if (error) {
      console.error("signIn:", error.message);
      setLoading(false);
      setPortal(null);
      setError(SIGN_IN_FAILED);
    }
  }

  return { signIn, loading, error, circle: portal && <Portal mode="open" x={portal.x} y={portal.y} /> };
}

export function GoogleButton({
  loading,
  onClick,
  className = "",
}: {
  loading: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
}) {
  return (
    <button type="button" onClick={onClick} disabled={loading} className={`btn btn-primary h-12 px-6 text-base ${className}`}>
      <GoogleMark />
      {loading ? "Redirecting…" : "Continue with Google"}
    </button>
  );
}

export function TermsNote({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs text-subtle ${className}`}>
      By continuing you agree to the{" "}
      <Link href="/terms" className="underline underline-offset-2 hover:text-fg">
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/privacy" className="underline underline-offset-2 hover:text-fg">
        Privacy Policy
      </Link>
      , and confirm you&apos;re {MIN_AGE} or older.
    </p>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="currentColor" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z" opacity=".95" />
      <path fill="currentColor" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z" opacity=".8" />
      <path fill="currentColor" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z" opacity=".65" />
      <path fill="currentColor" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6Z" opacity=".9" />
    </svg>
  );
}
