"use client";

// Looking around without an account. Anything that would save something asks visitors to sign up instead,
// and what they were adding is saved for them once they're in.
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { quickAddCar, quickAddWish, saveCar } from "@/app/(app)/actions";
import { GoogleButton, TermsNote, useGoogleSignIn } from "./google-sign-in";
import { LogoMark } from "./ui";
import { Sheet } from "./sheet";
import { toast } from "./toaster";

const GuestContext = createContext(false);
export const useGuest = () => useContext(GuestContext);

type Fields = Record<string, string | number | null | undefined>;
// quick: one tap from the catalog · form: the whole Add a car form · wish: for the wishlist
type Pending = { kind: "quick" | "form" | "wish"; fields: Fields };
type Ask = { title: string; text?: string; pending?: Pending };

const EVENT = "hw-sign-up";
export const askToSignUp = (ask: Ask) => window.dispatchEvent(new CustomEvent<Ask>(EVENT, { detail: ask }));

export const askToAdd = (fields: Fields, kind: "quick" | "form" = "quick") =>
  askToSignUp({
    title: fields.name ? `Add ${fields.name} to your garage` : "Add cars to your garage",
    text: "Sign up and it'll be on your wall when you arrive.",
    pending: fields.name ? { kind, fields } : undefined,
  });
export const askToWish = (fields: Fields) =>
  askToSignUp({
    title: fields.name ? `Hunt for ${fields.name}` : "Start your wishlist",
    text: "Sign up and it'll be on your wishlist when you arrive.",
    pending: fields.name ? { kind: "wish", fields } : undefined,
  });

// Kept in this tab only while Google signs them in, and only for an hour
const KEY = "hw-pending";
const HOUR = 3_600_000;
function remember(pending: Pending | undefined) {
  try {
    if (pending) sessionStorage.setItem(KEY, JSON.stringify({ ...pending, at: Date.now() }));
    else sessionStorage.removeItem(KEY);
  } catch {}
}
export const forgetPending = () => remember(undefined);

// Wraps every page. For visitors, no form is sent: they're asked to sign up.
export function GuestGate({ guest, children }: { guest: boolean; children: ReactNode }) {
  const [ask, setAsk] = useState<(Ask & { id: number }) | null>(null);

  useEffect(() => {
    let id = 0;
    const onAsk = (e: Event) => setAsk({ ...(e as CustomEvent<Ask>).detail, id: ++id });
    window.addEventListener(EVENT, onAsk);
    return () => window.removeEventListener(EVENT, onAsk);
  }, []);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    const form = e.target as HTMLFormElement;
    const fields = Object.fromEntries([...new FormData(form)].filter(([k, v]) => typeof v === "string" && !k.startsWith("$"))) as Fields;
    if (form.dataset.adds === "car") askToAdd(fields, "form");
    else if (form.dataset.adds === "wish") askToWish(fields);
    else askToSignUp({ title: form.dataset.ask ?? "Sign up to save changes" });
  }

  return (
    <GuestContext.Provider value={guest}>
      {guest ? (
        <div className="contents" onSubmitCapture={onSubmit}>
          {children}
        </div>
      ) : (
        children
      )}
      {guest && ask && <SignUpSheet key={ask.id} ask={ask} onClose={() => setAsk(null)} />}
      {!guest && <FinishAdding />}
    </GuestContext.Provider>
  );
}

function SignUpSheet({ ask, onClose }: { ask: Ask; onClose: () => void }) {
  const { signIn, loading, error, circle } = useGoogleSignIn();
  return (
    <Sheet label={ask.title} onClose={onClose} overlay={circle}>
      <div className="p-6 pt-7 sm:p-8">
        <LogoMark className="h-12 w-auto text-accent" />
        <h2 className="mt-5 pr-10 font-display text-3xl font-bold leading-none [overflow-wrap:anywhere]">{ask.title}</h2>
        <p className="mt-2 text-muted">{ask.text ?? "It's free, and your garage is waiting."}</p>
        <GoogleButton
          loading={loading}
          className="mt-6 w-full"
          onClick={(e) => {
            remember(ask.pending);
            void signIn(e);
          }}
        />
        <p role="alert" className="mt-3 text-sm text-danger empty:hidden">
          {error}
        </p>
        <TermsNote className="mt-4" />
      </div>
    </Sheet>
  );
}

// "Sign up" in the top bar
export function SignUpButton({ className = "" }: { className?: string }) {
  return (
    <button type="button" onClick={() => askToSignUp({ title: "Start your own garage" })} className={className}>
      Sign up
    </button>
  );
}

// First page after signing up: save what they were adding as a visitor
function FinishAdding() {
  const pathname = usePathname();
  const router = useRouter();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    let pending: (Pending & { at: number }) | null = null;
    try {
      pending = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    } catch {}
    forgetPending(); // once only, even if saving fails
    if (!pending?.fields?.name || !(Date.now() - pending.at < HOUR)) return;
    const { kind, fields } = pending;

    const failed = () => toast({ text: `Couldn't save ${fields.name}. Please add it again.`, ms: 8000 });
    (async () => {
      if (kind === "form") {
        const f = new FormData();
        for (const [k, v] of Object.entries(fields)) if (v != null && k !== "id") f.set(k, String(v));
        const result = await saveCar(undefined, f); // moves on to the collection when it's saved
        if (result?.error) return failed();
      } else {
        const result = kind === "wish" ? await quickAddWish(fields) : await quickAddCar(fields);
        if (!result.ok) return failed();
        router.push(kind === "wish" ? "/wishlist" : "/collection");
      }
      toast({ text: kind === "wish" ? `${fields.name} is on your wishlist` : `${fields.name} is on your wall` });
    })().catch(failed);
  }, [pathname, router]);

  return null;
}
