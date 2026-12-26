"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { forgetPending } from "./guest";
import { GoogleButton, SIGN_IN_FAILED, TermsNote, useGoogleSignIn } from "./google-sign-in";

export function SignInButton() {
  // /auth/callback sends people back here with ?error=auth when Google sign-in fails
  const params = useSearchParams();
  const deleted = params.get("deleted") === "1";
  const { signIn, loading, error, circle } = useGoogleSignIn(params.get("error") === "auth" ? SIGN_IN_FAILED : "");

  return (
    <div className="mt-10 flex flex-col items-center gap-3">
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <GoogleButton
          loading={loading}
          onClick={(e) => {
            forgetPending(); // a plain sign-in: don't add a car left over from an earlier try
            void signIn(e);
          }}
        />
        <Link href="/dashboard" className="btn btn-ghost h-12 px-6 text-base">
          Look around first
        </Link>
      </div>
      <TermsNote className="max-w-xs" />
      <p role="alert" className="text-sm text-danger empty:hidden">
        {error}
      </p>
      {deleted && !error && <p role="status" className="text-sm text-ok">Your account and all its data have been deleted.</p>}
      {circle}
    </div>
  );
}
