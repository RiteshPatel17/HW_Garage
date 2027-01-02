import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BottomTabs, Navbar, NavbarSkeleton } from "@/components/navbar";
import { GuestGate } from "@/components/guest";
import { SampleNote } from "@/components/sample-note";
import { Toaster } from "@/components/toaster";
import { Tour } from "@/components/tour";
import { isGuest } from "@/lib/guest";
import { getNavUser } from "@/lib/user";
import { getAdminWaiting } from "@/lib/admin";
import { getFriendsBadge } from "@/lib/friends";
import { getTradeBadge } from "@/lib/trades";
import { EnterReveal } from "@/components/portal";
import { SiteFooter } from "@/components/legal";

// Layout for every page of the app: navbar on top, content, tabs at the bottom on phones.
// Visitors see the same pages with a sample garage.
// (The landing page at "/" sits outside this group, so it has no navbar.)
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const guest = await isGuest();
  return (
    <GuestGate guest={guest}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-fg"
      >
        Skip to content
      </a>
      <Suspense fallback={<NavbarSkeleton />}>
        <NavbarWithUser />
      </Suspense>
      <main id="main" tabIndex={-1} className="mx-auto outline-none w-full max-w-6xl flex-1 px-4 pb-10 pt-6 sm:px-6 sm:pt-10">
        {guest && <SampleNote />}
        {children}
      </main>
      <div className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
        <SiteFooter />
      </div>
      <Suspense>
        <BottomTabs waiting={getTradeBadge()} />
      </Suspense>
      <Toaster />
      <Tour />
      <EnterReveal />
    </GuestGate>
  );
}

async function NavbarWithUser() {
  const [user, friends, trades, admin] = await Promise.all([getNavUser(), getFriendsBadge(), getTradeBadge(), getAdminWaiting()]);
  // Everyone picks a username first
  if (user?.needsUsername) redirect("/welcome");
  return <Navbar user={user} badges={{ "/friends": friends, "/trades": trades, ...(admin !== null && { "/admin": admin }) }} />;
}
