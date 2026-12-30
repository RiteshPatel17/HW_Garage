"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { answerTrade, markTradesSeen, proposeTrade, type Answer } from "@/app/(app)/trades/actions";
import { CONDITION_LABEL, subtitle } from "@/lib/cars";
import type { Trade, TradeCar } from "@/lib/trades";
import { askToSignUp, useGuest } from "./guest";
import { PegCard } from "./peg-card";
import { PersonMenu } from "./person-menu";
import { calm } from "./sheet";
import { toast } from "./toaster";
import { Avatar, CarImage, CarName } from "./ui";

// Opening the page counts as seeing the news, so the badge goes away
export function MarkTradesSeen() {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    markTradesSeen();
  }, []);
  return null;
}

function headline(t: Trade) {
  switch (t.status) {
    case "pending":
      return t.mine ? "Waiting for their answer" : t.isCounter ? "Sent a counter offer" : "Wants to trade";
    case "accepted":
      return t.iDone ? "Waiting for them to say it's done" : t.theyDone ? "They say it's done. Did you swap?" : "Meet up and swap";
    case "declined":
      return t.mine ? "Declined your offer" : "You declined";
    case "cancelled":
      return "Called off";
    case "done":
      return "Traded";
  }
}

// What a button asks before doing something that can't be undone
const CONFIRM: Partial<Record<Answer, { text: string; yes: string }>> = {
  done: {
    text: "Have you swapped the cars in person? Once you've both said so, they change garages here. Your old notes and price log for the cars you gave go too.",
    yes: "Yes, we swapped",
  },
  cancel: { text: "Call off this trade? Nothing changes garages.", yes: "Call it off" },
};

// mine: your cars, for swapping yours for another one before you answer. chat: you can message them
export function TradeCard({ trade: t, mine = [], chat = false }: { trade: Trade; mine?: TradeCar[]; chat?: boolean }) {
  const [busy, start] = useTransition();
  const [asking, setAsking] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const open = t.status === "pending" || t.status === "accepted";

  const guest = useGuest();
  const deal = useRef<HTMLDivElement>(null);

  // A different car hung on your side. Offers with several of your cars are changed on the counter page.
  const [swap, setSwap] = useState<TradeCar | null>(null);
  const others = t.give.length === 1 && t.get.every((c) => c.id) ? mine.filter((c) => c.id && c.id !== t.give[0].id) : [];
  const give = swap ? [swap] : t.give;

  // Accepting: the two sides cross over before the page updates
  async function cross(undo = false) {
    const [a, b] = deal.current?.querySelectorAll<HTMLElement>("[data-side]") ?? [];
    if (!a || !b || calm()) return;
    const x = b.getBoundingClientRect().left - a.getBoundingClientRect().left;
    const fly = (el: HTMLElement, dx: number, dy: number) => {
      const steps = [
        { transform: "none" },
        { transform: `translate(${dx / 2}px, ${dy}px) scale(0.94)` },
        { transform: `translate(${dx}px, 0)` },
      ];
      return el.animate(undo ? steps.reverse() : steps, { duration: 620, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "forwards" }).finished;
    };
    await Promise.all([fly(a, x, -22), fly(b, -x, 22)]);
  }

  function answer(a: Answer) {
    if (guest) return askToSignUp({ title: "Sign up to trade with friends" });
    start(async () => {
      setError(null);
      if (a === "accept") await cross();
      const r = await answerTrade(t.id, a);
      setAsking(null);
      if (r.ok) return;
      setError(r.error ?? "Something went wrong.");
      if (a === "accept") await cross(true);
    });
  }

  function sendSwap() {
    if (guest) return askToSignUp({ title: "Sign up to trade with friends" });
    start(async () => {
      setError(null);
      const r = await proposeTrade({ username: t.other.username, give: [swap!.id!], get: t.get.map((c) => c.id!), message: "", counterTo: t.id });
      if (r.ok) toast({ text: `Counter offer sent to @${t.other.username}` });
      else setError(r.error ?? "Something went wrong.");
    });
  }
  const confirm = asking && CONFIRM[asking];

  return (
    <li
      className={`card p-4 transition-opacity sm:p-5 ${busy ? "opacity-50" : ""} ${t.status === "accepted" ? "border-accent/40" : ""}`}
      aria-busy={busy || undefined}
    >
      <div className="flex items-center gap-3">
        <Avatar user={t.other} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">@{t.other.username}</p>
          <p className={`text-sm ${t.status === "done" ? "text-ok" : "text-muted"}`}>{headline(t)}</p>
        </div>
        <PersonMenu username={t.other.username} />
      </div>

      {open ? (
        <div ref={deal} className="pegboard -mx-4 mt-4 grid grid-cols-2 gap-x-4 px-4 pb-6 pt-3 sm:-mx-5 sm:gap-x-8 sm:px-8">
          {/* Once agreed, the sides are where the cars are going */}
          {t.status === "accepted" ? (
            <>
              <HangingSide title="Coming to you" cars={t.get} />
              <HangingSide title={`Going to @${t.other.username}`} cars={t.give} />
            </>
          ) : (
            <>
              <HangingSide title="You give" cars={give} dropped={!!swap} />
              <HangingSide title="You get" cars={t.get} />
            </>
          )}
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Side title={t.status === "done" ? "You gave" : "You give"} cars={t.give} />
          <Side title={t.status === "done" ? "You got" : "You get"} cars={t.get} />
        </div>
      )}

      {t.status === "pending" && !t.mine && others.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold">Offer a different car</h3>
          <p className="text-sm text-muted">Tap one to hang it on your side.</p>
          <ul className="tray">
            {others.map((c) => (
              <li key={c.id}>
                <button type="button" data-theme="light" aria-pressed={swap?.id === c.id} disabled={busy} onClick={() => setSwap(swap?.id === c.id ? null : c)}>
                  <CarImage src={c.photo_url} alt="" className="h-14 w-full rounded" />
                  <CarName name={c.name} wrap className="text-[13px] font-semibold leading-tight" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {t.message && (
        <p className="mt-4 whitespace-pre-line rounded-xl bg-raised p-3 text-sm [overflow-wrap:anywhere]">
          <span className="text-subtle">{t.mine ? "You" : `@${t.other.username}`}: </span>
          {t.message}
        </p>
      )}

      {t.status === "accepted" && <SafetyTips />}

      {error && (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      {open &&
        (confirm ? (
          <div className="mt-4 border-t border-line pt-4">
            <p className="text-sm" role="status">
              {confirm.text}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-ghost flex-1 sm:flex-none" disabled={busy} onClick={() => setAsking(null)}>
                Go back
              </button>
              <button
                type="button"
                className={`btn flex-1 sm:flex-none ${asking === "cancel" ? "btn-danger" : "btn-primary"}`}
                disabled={busy}
                onClick={() => answer(asking!)}
              >
                {confirm.yes}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
            {t.status === "pending" && !t.mine && swap && (
              <>
                <button type="button" className="btn btn-primary w-full sm:w-auto" disabled={busy} onClick={sendSwap}>
                  {busy ? "Sending…" : "Send counter offer"}
                </button>
                <button type="button" className="btn btn-ghost flex-1 sm:flex-none" disabled={busy} onClick={() => setSwap(null)}>
                  Back to their offer
                </button>
              </>
            )}
            {t.status === "pending" && !t.mine && !swap && (
              <>
                <button type="button" className="btn btn-primary w-full sm:w-auto" disabled={busy} onClick={() => answer("accept")}>
                  Accept
                </button>
                {!guest && (
                  <Link href={`/trades/new?with=${t.other.username}&counter=${t.id}`} className="btn btn-ghost flex-1 sm:flex-none">
                    Change more
                  </Link>
                )}
                <button type="button" className="btn btn-ghost flex-1 sm:flex-none" disabled={busy} onClick={() => answer("decline")}>
                  Decline
                </button>
              </>
            )}
            {t.status === "pending" && t.mine && (
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => answer("cancel")}>
                Take back offer
              </button>
            )}
            {t.status === "accepted" && (
              <>
                {!t.iDone && (
                  <button type="button" className="btn btn-primary flex-1 sm:flex-none" disabled={busy} onClick={() => setAsking("done")}>
                    Done
                  </button>
                )}
                {chat && (
                  <Link href={`/friends/${t.other.username}/chat`} prefetch={false} className="btn btn-ghost flex-1 sm:flex-none">
                    Chat
                  </Link>
                )}
                <button type="button" className="btn btn-ghost flex-1 sm:flex-none" disabled={busy} onClick={() => setAsking("cancel")}>
                  Call off
                </button>
              </>
            )}
          </div>
        ))}
    </li>
  );
}

const details = (c: TradeCar) => [subtitle(c), CONDITION_LABEL[c.condition]].filter(Boolean).join(" · ");

// Open trades hang both sides next to each other on the wall
function HangingSide({ title, cars, dropped }: { title: string; cars: TradeCar[]; dropped?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col" data-side>
      <h3 className="mb-3 w-fit max-w-full truncate rounded-md bg-bg px-1.5 py-0.5 text-sm font-semibold">{title}</h3>
      <ul className="grid flex-1 grid-cols-1 gap-4">
        {cars.map((c, i) => (
          // key: a newly picked car drops onto its hook
          <PegCard key={c.id ?? i} car={{ ...c, quantity: 1 }} details={details(c)} drop={dropped} />
        ))}
      </ul>
    </div>
  );
}

function Side({ title, cars }: { title: string; cars: TradeCar[] }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-2 text-sm font-medium text-muted">{title}</h3>
      <ul className="space-y-2">
        {cars.map((c, i) => (
          <li key={c.id ?? i} className="flex items-center gap-3">
            <CarImage src={c.photo_url} alt="" className="h-12 w-16 shrink-0 rounded-lg" />
            <div className="min-w-0">
              <CarName name={c.name} className="font-medium" />
              <p className="truncate text-sm text-muted">{details(c)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SafetyTips() {
  return (
    <details className="mt-4 rounded-xl border border-line p-3 text-sm">
      <summary className="cursor-pointer font-medium">Meet up safely</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
        <li>Meet somewhere public and busy, in the daytime.</li>
        <li>Tell someone where you&apos;re going. If you&apos;re under 18, bring a parent or guardian.</li>
        <li>Check the cars and cards before you swap.</li>
        <li>Something feels off? Don&apos;t go. You can block or report them with the button by their name.</li>
        <li>Don&apos;t send money or cars ahead of time.</li>
        <li>Tap Done only after you&apos;ve both swapped.</li>
      </ul>
    </details>
  );
}
