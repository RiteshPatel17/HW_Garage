"use client";

// A quick tour of the real pages: each stop opens a page and lights up one part of it.
// Parts are marked with data-tour="…". A part that isn't there (an empty garage) just gets the text.
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { guestCanOpen } from "@/lib/guest-pages";
import { askToSignUp, useGuest } from "./guest";
import { calm } from "./sheet";

type Stop = { path?: string; part?: string; title: string; text: string };

const STOPS: Stop[] = [
  { title: "Welcome to HW Garage", text: "Want a quick look at what you can do here? It's eight short stops." },
  { path: "/dashboard", part: "track", title: "Your newest cars", text: "The latest cars you add roll out here. Swipe to see more, or tap one to open it." },
  { path: "/dashboard", part: "set", title: "Finish the set", text: "See how close you are to a full set. Tap an empty peg to hunt for that car." },
  { path: "/collection", part: "wall", title: "Your wall", text: "Every car you own hangs here. Tap a card to change how many you have." },
  { path: "/cars/new", part: "catalog", title: "Add a car", text: "Find it by name, or snap a photo of the card. Tap Add and it goes straight on your wall." },
  { path: "/wishlist", part: "wishlist", title: "Hunt for a car", text: "Tap the heart on a car in Add car, and it gets an empty peg here. Tap Found it, and its card fills in." },
  { path: "/friends", part: "friends", title: "Bring your friends", text: "Add collectors you know by username to chat and see what they'll trade." },
  { path: "/trades", part: "trades", title: "Trade with friends", text: "Offer one of your cars for one of theirs, then meet up and swap." },
  { path: "/community", part: "community", title: "Meet the community", text: "One room for every collector who's signed in. Show off a find or ask a question." },
  { title: "That's the garage", text: "You can take this tour again any time from the menu." },
];

const EVENT = "hw-tour";
const SEEN = "hw-tour-seen";
export const startTour = () => window.dispatchEvent(new Event(EVENT));

// On the dashboard of visitors and new, empty garages: offers the tour the first time
export function OfferTour() {
  useEffect(() => {
    let seen = true;
    try {
      seen = localStorage.getItem(SEEN) === "1";
    } catch {}
    if (seen) return;
    const t = setTimeout(startTour, 900); // after the page has arrived
    return () => clearTimeout(t);
  }, []);
  return null;
}

export function Tour() {
  const [stop, setStop] = useState<number | null>(null);
  useEffect(() => {
    const start = () => {
      if (!document.querySelector("dialog[open]")) setStop(0);
    };
    window.addEventListener(EVENT, start);
    return () => window.removeEventListener(EVENT, start);
  }, []);
  return stop === null ? null : <TourDialog stop={stop} setStop={setStop} />;
}

const MARGIN = 8;
// How long to look for a part before the text appears without it: while the page is loading, and once it's there
const WAIT = 6000;
const WAIT_LOADED = 700;

function TourDialog({ stop, setStop }: { stop: number; setStop: (n: number | null) => void }) {
  const guest = useGuest();
  const router = useRouter();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ stop: number; rect: DOMRect | null } | null>(null);
  const [cardHeight, setCardHeight] = useState(230);
  const s: Stop = { ...STOPS[stop] };
  if (guest && s.path && !guestCanOpen(s.path)) s.path = s.part = undefined; // visitors just get the text
  const last = stop === STOPS.length - 1;
  const ready = !s.part || box?.stop === stop;
  const rect = ready && s.part ? box!.rect : null;

  useEffect(() => {
    const d = dialog.current!;
    if (!d.open) d.showModal();
    // Seen as soon as it's offered, so it never nags
    try {
      localStorage.setItem(SEEN, "1");
    } catch {}
    return () => d.close();
  }, []);

  useEffect(() => {
    if (s.path && s.path !== pathname) router.push(s.path);
  }, [s.path, pathname, router]);

  // Wait for the part to appear, bring it into view, then keep the light on it while the page settles
  useEffect(() => {
    if (!s.part || s.path !== pathname) return;
    const began = performance.now();
    let frame = 0;
    let scrolled = false;
    const look = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${s.part}"]`);
      if (el) {
        if (!scrolled) {
          scrolled = true;
          // Leave the lower part of a phone screen for the text
          const top = el.getBoundingClientRect().top + scrollY - 84;
          scrollTo({ top, behavior: calm() ? "auto" : "smooth" });
        }
        const r = el.getBoundingClientRect();
        setBox((b) => {
          const old = b?.stop === stop ? b.rect : null;
          const same = old && Math.abs(old.top - r.top) + Math.abs(old.left - r.left) + Math.abs(old.width - r.width) + Math.abs(old.height - r.height) < 1;
          return same ? b : { stop, rect: r };
        });
      } else if (performance.now() - began > (document.querySelector("#main .animate-pulse") ? WAIT : WAIT_LOADED)) {
        return setBox({ stop, rect: null });
      }
      frame = requestAnimationFrame(look);
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [s.part, s.path, pathname, stop]);

  useLayoutEffect(() => {
    if (card.current) setCardHeight(card.current.offsetHeight);
  }, [stop, ready]);

  // Each stop starts at its heading, so screen readers read it out
  useEffect(() => {
    if (ready) card.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, [stop, ready]);

  const close = useCallback(() => {
    dialog.current?.close();
    setStop(null);
  }, [setStop]);

  // The lit part stops above the text card on phones; big parts are cut to the screen
  const wide = typeof window !== "undefined" && innerWidth >= 1024;
  const litTop = rect ? Math.max(rect.top - MARGIN, 68) : 0;
  const lit = rect && {
    left: Math.max(rect.left - MARGIN, 4),
    top: litTop,
    right: Math.min(rect.right + MARGIN, innerWidth - 4),
    bottom: Math.min(rect.bottom + MARGIN, Math.max(innerHeight - cardHeight - 28, litTop + 80)),
  };
  const place: React.CSSProperties = !lit
    ? { top: "50%", left: "50%", transform: "translate(-50%, -50%)" }
    : wide
      ? { top: Math.min(lit.bottom + 14, innerHeight - cardHeight - 14), left: Math.min(Math.max(lit.left, 16), innerWidth - 400) }
      : { bottom: "max(0.75rem, env(safe-area-inset-bottom))", left: "50%", transform: "translateX(-50%)" };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="tour-title"
      className="tour"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" && !last) setStop(stop + 1);
        if (e.key === "ArrowLeft" && stop > 0) setStop(stop - 1);
      }}
    >
      {lit ? (
        <div className="tour-light" style={{ left: lit.left, top: lit.top, width: lit.right - lit.left, height: lit.bottom - lit.top }} />
      ) : (
        <div className="absolute inset-0 bg-[rgb(4_16_15/0.72)]" />
      )}
      {ready && (
        <div ref={card} key={stop} className="tour-card" style={place}>
          <h2 id="tour-title" tabIndex={-1} className="font-display text-2xl font-bold leading-none outline-none">
            {s.title}
          </h2>
          <p className="mt-2 text-muted">{s.text}</p>
          {stop > 0 && !last && (
            <p className="mt-4 text-sm text-subtle tabular-nums">
              Stop {stop} of {STOPS.length - 2}
            </p>
          )}
          <div className="mt-4 flex items-center gap-2">
            {stop === 0 ? (
              <button type="button" className="btn btn-ghost" onClick={close}>
                No thanks
              </button>
            ) : last ? (
              <button type="button" className="btn btn-ghost" onClick={close}>
                {guest ? "Keep looking" : "Close"}
              </button>
            ) : (
              <>
                <button type="button" className="btn btn-ghost" onClick={() => setStop(stop - 1)}>
                  Back
                </button>
                <button type="button" className="btn text-muted hover:text-fg" onClick={close}>
                  Skip
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn-primary ml-auto"
              onClick={() => {
                if (!last) return setStop(stop + 1);
                close();
                if (guest) askToSignUp({ title: "Start your own garage" });
                else router.push("/cars/new");
              }}
            >
              {stop === 0 ? "Show me" : !last ? "Next" : guest ? "Sign up" : "Add a car"}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
