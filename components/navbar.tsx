"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { CloseIcon, EyeIcon, FlagIcon, GridIcon, HeartIcon, HomeIcon, MenuIcon, PlusIcon, TradeIcon, UserIcon } from "./icons";
import { CHAT_READ } from "@/lib/chat-types";
import { guestCanOpen } from "@/lib/guest-pages";
import { SignUpButton, useGuest } from "./guest";
import { startTour } from "./tour";
import { ThemeToggle } from "./theme";
import { Magnetic } from "./magnetic";
import { Avatar, Logo, SignOutButton, type NavUser } from "./ui";

export type { NavUser };

// One list feeds both the desktop bar and the mobile menu
export const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/collection", label: "Collection" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/friends", label: "Friends" },
  { href: "/trades", label: "Trades" },
  { href: "/community", label: "Community" },
  { href: "/news", label: "News" },
];

// Small count on a link when something is waiting there (friend requests, messages, trade offers)
function CountBadge({ count = 0, onDark }: { count?: number; onDark?: boolean }) {
  if (!count) return null;
  return (
    <span key={count} className={`badge-in ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold leading-5 ${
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

// The count next to Friends, kept fresh so a new message shows without reloading: when you change page,
// come back to the tab or read a chat, and once a minute
function useFriendsBadge(fromServer: number, off: boolean) {
  const pathname = usePathname();
  const [state, setState] = useState({ fromServer, count: fromServer });
  if (state.fromServer !== fromServer) setState({ fromServer, count: fromServer });

  useEffect(() => {
    if (off) return;
    let gone = false;
    const check = async () => {
      if (document.hidden) return;
      const r = await fetch("/api/chat").then((r) => (r.ok && !r.redirected ? r.json() : null)).catch(() => null);
      if (!gone && typeof r?.waiting === "number") setState((s) => ({ ...s, count: r.waiting }));
    };
    const timer = setInterval(check, 60_000);
    void check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener(CHAT_READ, check);
    return () => {
      gone = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener(CHAT_READ, check);
    };
  }, [off, pathname]);
  return state.count;
}

export function Navbar({ user, badges: fromServer = {} }: { user: NavUser | null; badges?: Record<string, number> }) {
  const pathname = usePathname();
  const guest = useGuest();
  const friends = useFriendsBadge(fromServer["/friends"] ?? 0, guest);
  const badges: Record<string, number> = { ...fromServer, "/friends": friends };
  const shown = guest ? LINKS.filter((l) => guestCanOpen(l.href)) : LINKS;
  const admin = "/admin" in badges;
  const notInTabs = friends + (badges["/admin"] ?? 0); // what phones only see behind the menu button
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
        <nav className="flex h-16 items-center gap-3 whitespace-nowrap xl:gap-6" aria-label="Main">
          <Logo href="/dashboard" />

          {/* Desktop links */}
          <ul className="hidden self-stretch lg:flex">
            {shown.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={isActive(pathname, l.href) ? "page" : undefined}
                  className={`flex h-full items-center px-2 font-semibold transition-colors xl:px-3.5 ${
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

            {guest && <SignUpButton className="btn ml-1 border border-current font-semibold hover:bg-raised" />}

            {/* Desktop avatar dropdown */}
            <div ref={accountRef} className={guest ? "hidden" : "relative hidden lg:block"}>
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
                  {admin && (
                    <Link href="/admin" className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-fg">
                      <EyeIcon width={18} height={18} /> Admin
                      <CountBadge count={badges["/admin"]} />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setUserOpen(false);
                      startTour();
                    }}
                    className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-fg"
                  >
                    <FlagIcon width={18} height={18} /> Take the tour
                  </button>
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
              aria-label={menuOpen ? "Close menu" : notInTabs > 0 ? `Open menu, ${notInTabs} waiting` : "Open menu"}
              className="icon-btn relative lg:hidden"
            >
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
              {/* These aren't tabs on phones, so their count shows here */}
              {!menuOpen && notInTabs > 0 && (
                <span aria-hidden="true" className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-accent px-1 text-center text-xs font-semibold leading-5 text-accent-fg">
                  {notInTabs > 9 ? "9+" : notInTabs}
                </span>
              )}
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
            {[...shown, ...(guest ? [] : [{ href: "/profile", label: "Profile" }]), ...(admin ? [{ href: "/admin", label: "Admin" }] : [])].map((l) => (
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
            <li>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  startTour();
                }}
                className="flex h-12 w-full items-center rounded-xl px-3 text-base font-medium text-muted"
              >
                Take the tour
              </button>
            </li>
          </ul>
          {!guest && (
            <div className="mt-2 flex items-center gap-3 border-t border-line px-3 pt-4">
              <Avatar user={user} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{user?.username ? `@${user.username}` : user?.name}</p>
                <p className="truncate text-xs text-subtle">{user?.email}</p>
              </div>
              <SignOutButton icon={false} />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

const tabs = [
  { href: "/dashboard", label: "Home", icon: HomeIcon },
  { href: "/collection", label: "Collection", icon: GridIcon },
  { href: "/cars/new", label: "Add", icon: PlusIcon },
  { href: "/wishlist", label: "Wishlist", icon: HeartIcon },
  { href: "/trades", label: "Trades", icon: TradeIcon },
];

// Phones: the main pages within reach of a thumb. The menu button still has everything.
export function BottomTabs({ waiting }: { waiting: Promise<number> }) {
  const pathname = usePathname();
  const trades = use(waiting);
  // A car's page, new offers and chats have their own bar down there
  if (pathname === "/trades/new" || pathname === "/community" || /^\/friends\/[^/]+\/chat$/.test(pathname) || (pathname.startsWith("/cars/") && pathname !== "/cars/new")) return null;
  return (
    <nav aria-label="Main pages" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          const add = href === "/cars/new";
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-transform duration-100 active:scale-95 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                <span className={`relative flex h-8 items-center justify-center rounded-lg ${add ? "w-12 bg-brand text-brand-fg" : "w-8"}`}>
                  <Icon width={22} height={22} strokeWidth={add ? 2.4 : 1.9} />
                  {href === "/trades" && trades > 0 && (
                    <span className="absolute -right-1.5 -top-0.5 min-w-4 rounded-full bg-accent px-1 text-center text-[11px] leading-4 text-accent-fg">
                      {trades > 9 ? "9+" : trades}
                      <span className="sr-only"> waiting</span>
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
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
