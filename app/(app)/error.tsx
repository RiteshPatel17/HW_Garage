"use client";

// Friendly fallback if a page fails to load (e.g. database unreachable)
export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="card mx-auto flex max-w-md flex-col items-center px-6 py-14 text-center">
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="mt-1 text-sm text-muted">We couldn&apos;t load this page. Check your connection and try again.</p>
      <button type="button" onClick={reset} className="btn btn-primary mt-6">
        Try again
      </button>
    </div>
  );
}
