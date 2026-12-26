"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CloseIcon, MenuIcon, PlusIcon, UserIcon } from "./icons";
import { ThemeToggle } from "./theme";
import { Magnetic } from "./magnetic";
import { Avatar, Logo, SignOutButton, type NavUser } from "./ui";

export type { NavUser };

// One list feeds both the desktop bar and the mobile menu
const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/collection", label: "Collection" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/friends", label: "Friends" },
  { href: "/trades", label: "Trades" },
  { href: "/news", label: "News" },
];

// Small count on a link when something is waiting there (friend requests, trade offers)
function CountBadge({ count = 0, onDark }: { count?: number; onDark?: boolean }) {
  if (!count) return null;
  return (
    <span className={`ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold leading-5 ${
        onDark ? "bg-brand text-brand-fg" : "bg-accent text-accent-fg"
      }`}>
      {count > 9 ? "9+" : count}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

// Close a popover on outside tap or Escape (Escape also puts focus back on its button)
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return [ref, buttonRef] as const;
}

export function Navbar({ user, badges = {} }: { user: NavUser | null; badges?: Record<string, number> }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [menuRef, menuButtonRef] = useDismiss(menuOpen, () => setMenuOpen(false));
  const [accountRef, accountButtonRef] = useDismiss(userOpen, () => setUserOpen(false));

  // Close menus whenever the page changes
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMenuOpen(false);
    setUserOpen(false);
  }

  return (
    <header className="on-brand sticky top-0 z-40">
      <div ref={menuRef} className="mx-auto max-w-6xl px-4 sm:px-6">
        <nav className="flex h-16 items-center gap-6" aria-label="Main">
          <Logo href="/dashboard" />

          {/* Desktop links */}
          <ul className="hidden self-stretch lg:flex">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={isActive(pathname, l.href) ? "page" : undefined}
                  className={`flex h-full items-center px-3.5 font-semibold transition-colors ${
                    isActive(pathname, l.href) ? "bg-brand-fg text-white" : "hover:bg-raised"
                  }`}
                >
                  {l.label}
                  <CountBadge count={badges[l.href]} onDark={isActive(pathname, l.href)} />
                </Link>
              </li>
            ))}
          </ul>

          <div className="ml-auto flex items-center gap-1">
            <Magnetic className="mr-2 hidden lg:inline-flex">
              <Link href="/cars/new" className="btn h-10 bg-accent font-semibold text-accent-fg">
                <PlusIcon width={18} height={18} />
                <span>Add car</span>
              </Link>
            </Magnetic>
            <ThemeToggle />

            {/* Desktop avatar dropdown */}
            <div ref={accountRef} className="relative hidden lg:block">
              <button
                ref={accountButtonRef}
                type="button"
                onClick={() => setUserOpen((o) => !o)}
                aria-expanded={userOpen}
                aria-controls="account-menu"
                aria-label="Account menu"
                className="ml-1 flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-accent"
              >
                <Avatar user={user} />
              </button>
              {userOpen && (
                <div id="account-menu" className="off-brand card anim-pop-in absolute right-0 mt-2 w-60 p-1.5 shadow-xl">
                  <div className="px-3 py-2.5">
                    <p className="truncate text-sm font-medium">{user?.username ? `@${user.username}` : user?.name}</p>
                    <p className="truncate text-xs text-subtle">{user?.email}</p>
                  </div>
                  <div className="my-1 h-px bg-line" />
                  <Link href="/profile" className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-fg">
                    <UserIcon width={18} height={18} /> Profile
                  </Link>
                  <SignOutButton
                    className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-fg"
                  />
                </div>
              )}
            </div>

            {/* Mobile burger */}
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className="icon-btn lg:hidden"
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </nav>

        {/* Mobile menu panel */}
        <div
          id="mobile-menu"
          hidden={!menuOpen}
          className="off-brand anim-pop-in -mx-4 border-b border-line bg-bg px-4 pb-4 pt-2 shadow-xl [transform-origin:top] sm:-mx-6 sm:px-6 lg:hidden"
        >
          <ul className="flex flex-col">
            {[...links, { href: "/profile", label: "Profile" }].map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={isActive(pathname, l.href) ? "page" : undefined}
                  className={`flex h-12 items-center rounded-xl px-3 text-base font-medium ${
                    isActive(pathname, l.href) ? "bg-raised text-fg" : "text-muted"
                  }`}
                >
                  {l.label}
                  <CountBadge count={badges[l.href]} />
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-center gap-3 border-t border-line px-3 pt-4">
            <Avatar user={user} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{user?.username ? `@${user.username}` : user?.name}</p>
              <p className="truncate text-xs text-subtle">{user?.email}</p>
            </div>
            <SignOutButton icon={false} />
          </div>
        </div>
      </div>
    </header>
  );
}

// Floating "+" button for quick Add Car on phones
export function AddFab() {
  const pathname = usePathname();
  if (pathname.startsWith("/cars") || pathname === "/trades/new") return null; // these have their own big button
  return (
    <Link
      href="/cars/new"
      aria-label="Add car"
      className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-30 flex size-14 items-center justify-center rounded-2xl bg-brand text-brand-fg shadow-[0_10px_24px_-8px_rgb(0_0_0/0.6)] transition-transform hover:scale-105 active:scale-95 lg:hidden"
    >
      <PlusIcon width={26} height={26} strokeWidth={2.2} />
    </Link>
  );
}

// Shown for a split second while the user loads (no URL hooks, so it can prerender)
export function NavbarSkeleton() {
  return (
    <header className="on-brand sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
        <Logo href="/dashboard" />
      </div>
    </header>
  );
}
