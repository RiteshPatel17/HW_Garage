import type { ReactNode } from "react";
import Link from "next/link";
import { LEGAL_UPDATED } from "@/lib/site";
import { Logo } from "./ui";

// Shared layout for the Privacy and Terms pages (readable on phones, no JavaScript needed)
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-3xl items-center px-4 sm:px-6">
        <Logo />
      </header>
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-6 sm:px-6">
        <article className="card p-5 sm:p-8">
          <h1 className="font-display text-4xl font-bold leading-none">{title}</h1>
          <p className="mt-2 text-sm text-subtle">Last updated {LEGAL_UPDATED}</p>
          <div className="legal mt-6 space-y-4 text-[15px] leading-relaxed text-muted">{children}</div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-6 text-sm text-subtle sm:px-6">
      <span>Unofficial fan project, not affiliated with Mattel.</span>
      <Link href="/privacy" className="underline-offset-4 hover:text-fg hover:underline">
        Privacy
      </Link>
      <Link href="/terms" className="underline-offset-4 hover:text-fg hover:underline">
        Terms
      </Link>
    </footer>
  );
}

export function H2({ children }: { children: ReactNode }) {
  return <h2 className="pt-4 text-lg font-semibold text-fg">{children}</h2>;
}
