import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AddFab, Navbar, NavbarSkeleton } from "@/components/navbar";
import { getNavUser } from "@/lib/user";
import { getFriendRequestCount } from "@/lib/friends";
import { getTradeBadge } from "@/lib/trades";
import { EnterReveal } from "@/components/portal";
import { SiteFooter } from "@/components/legal";

// Layout for every signed-in page: navbar on top, content, floating "+" on phones.
// (The landing page at "/" sits outside this group, so it has no navbar.)
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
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
        {children}
      </main>
      <div className="pb-20 lg:pb-0">
        <SiteFooter />
      </div>
      <Suspense>
        <AddFab />
      </Suspense>
      <EnterReveal />
    </>
  );
}

async function NavbarWithUser() {
  const [user, requests, trades] = await Promise.all([getNavUser(), getFriendRequestCount(), getTradeBadge()]);
  // Everyone picks a username first
  if (user?.needsUsername) redirect("/welcome");
  return <Navbar user={user} badges={{ "/friends": requests, "/trades": trades }} />;
}
