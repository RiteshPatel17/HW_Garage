"use client";

// A chat on screen: messages that keep themselves up to date, and the box to write in.
// Used by private chat (chat.tsx) and community chat (community.tsx).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import type { Result } from "@/lib/call";
import type { ChatMessage, ChatPage } from "@/lib/chat-types";
import type { OfferedCar } from "@/lib/requests";
import { CarPicker, carDetails } from "./car-picker";
import { MoreIcon, PlusIcon, SendIcon } from "./icons";
import { Sheet } from "./sheet";
import { Avatar, CarImage, CarName } from "./ui";

const FAST = 4_000; // how often we look for new messages while you're both writing
const SLOW = 15_000; // after two quiet minutes
const QUIET = 120_000;

// The newest page replaces what it covers; earlier messages you opened stay.
// If they don't connect (away for a long time), start again from the newest.
function merge<P extends ChatPage>(old: P, fresh: P): P {
  const at = fresh.messages.length ? old.messages.findIndex((m) => m.id === fresh.messages[0].id) : -1;
  return at > 0 && fresh.more ? { ...fresh, messages: [...old.messages.slice(0, at), ...fresh.messages], more: old.more } : fresh;
}

// Times are shown in the reader's own time zone, which the server doesn't know
const useInBrowser = () => useSyncExternalStore(() => () => {}, () => true, () => false);
const time = (at: string) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
function day(at: string) {
  const d = new Date(at);
  const now = new Date();
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}

// Messages in a row from one person, minutes apart, share the time under the last one
const sameRun = (m: ChatMessage, next?: ChatMessage) => !!next && next.mine === m.mine && next.username === m.username && Date.parse(next.at) - Date.parse(m.at) < 300_000;

async function load<P>(url: string): Promise<P | "closed" | "offline"> {
  const r = await fetch(url).catch(() => null);
  if (r?.status === 404) return "closed";
  return ((r?.ok && !r.redirected && (await r.json().catch(() => null))) as P | null) || "offline";
}

type Send = (body: string, car: OfferedCar | null) => Promise<Result>;

export function ChatRoom<P extends ChatPage>({
  url,
  start,
  header,
  label,
  intro,
  writeTo,
  max,
  cars,
  onSend,
  onDelete,
  onSeen,
  menu,
  instead,
}: {
  url: string; // where new messages come from
  start: P;
  header: ReactNode;
  label: string;
  intro: ReactNode; // above the very first message
  writeTo: string;
  max: number;
  cars?: OfferedCar[]; // yours, if they can be sent here
  onSend: Send;
  onDelete: (id: string) => Promise<Result>;
  onSeen?: (at: string) => void;
  menu?: (m: ChatMessage, page: P, refresh: () => void) => ReactNode; // next to other people's messages
  instead?: (page: P, refresh: () => void) => ReactNode; // shown in place of the box to write in, unless null
}) {
  const [chat, setChat] = useState(start);
  const [state, setState] = useState<"ok" | "offline" | "closed">("ok");
  const [sending, setSending] = useState<{ body: string; car: OfferedCar | null } | null>(null);
  const [loadingEarlier, startEarlier] = useTransition();
  const inBrowser = useInBrowser();
  const box = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const fromBottom = useRef<number | null>(null); // set while earlier messages are being added on top
  const lastNews = useRef(0);

  // again: start over from the newest, for when someone was blocked or a message reported
  const refresh = useCallback(async (again = false) => {
    const fresh = await load<P>(url);
    if (typeof fresh === "string") return setState(fresh);
    setState("ok");
    setChat((old) => (again ? fresh : merge(old, fresh)));
  }, [url]);

  const newest = chat.messages.at(-1);

  // Look for new messages while the page is on screen
  useEffect(() => {
    if (state === "closed") return;
    lastNews.current = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    let gone = false;
    const plan = () => {
      clearTimeout(timer);
      if (gone || document.hidden) return;
      timer = setTimeout(async () => {
        await refresh();
        plan();
      }, Date.now() - lastNews.current < QUIET ? FAST : SLOW);
    };
    const back = () => {
      if (!document.hidden) void refresh();
      plan();
    };
    plan();
    document.addEventListener("visibilitychange", back);
    return () => {
      gone = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [refresh, state, newest?.id]);

  // What's on screen counts as read
  const seenAt = chat.messages.findLast((m) => !m.mine)?.at;
  useEffect(() => {
    if (!seenAt || !onSeen) return;
    const mark = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", mark);
      onSeen(seenAt);
    };
    document.addEventListener("visibilitychange", mark);
    mark();
    return () => document.removeEventListener("visibilitychange", mark);
  }, [seenAt, onSeen]);

  // Stay at the newest message, unless you scrolled up to read
  useLayoutEffect(() => {
    const el = box.current!;
    if (fromBottom.current !== null) {
      el.scrollTop = el.scrollHeight - fromBottom.current;
      fromBottom.current = null;
    } else if (atBottom.current) el.scrollTop = el.scrollHeight;
  }, [chat, sending, inBrowser]);

  const earlier = () =>
    startEarlier(async () => {
      const first = chat.messages[0];
      const page = await load<P>(`${url}?before=${encodeURIComponent(first.at)}`);
      if (typeof page === "string") return setState(page);
      const el = box.current!;
      fromBottom.current = el.scrollHeight - el.scrollTop;
      setChat((now) => (now.messages[0]?.id === first.id ? { ...now, messages: [...page.messages, ...now.messages], more: page.more } : now));
    });

  async function send(body: string, car: OfferedCar | null) {
    atBottom.current = true;
    setSending({ body, car });
    const r = await onSend(body, car).catch(() => ({ ok: false, error: "Couldn't send. Check your connection." }));
    if (r.ok) await refresh();
    setSending(null);
    return r;
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-6.5rem)] min-h-80 max-w-2xl flex-col sm:h-[calc(100dvh-8rem)]">
      {header}

      <div className="card flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          ref={box}
          onScroll={(e) => {
            const el = e.currentTarget;
            atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          }}
          tabIndex={0}
          role="log"
          aria-label={label}
          className="flex-1 overflow-y-auto overscroll-contain p-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:p-4"
        >
          {chat.more ? (
            <div className="pb-3 text-center">
              <button type="button" className="btn btn-ghost" disabled={loadingEarlier} onClick={earlier}>
                {loadingEarlier ? "Loading…" : "Earlier messages"}
              </button>
            </div>
          ) : (
            <p className="mx-auto max-w-sm px-2 pb-4 pt-2 text-center text-sm text-muted">
              {intro}
            </p>
          )}
          <ol className="space-y-1.5">
            {chat.messages.map((m, i) => (
              <Message
                key={m.id}
                m={m}
                when={inBrowser && !sameRun(m, chat.messages[i + 1]) ? time(m.at) : null}
                named={!(i > 0 && sameRun(chat.messages[i - 1], m))}
                menu={m.mine ? undefined : menu?.(m, chat, () => void refresh(true))}
                onDelete={onDelete}
                day={inBrowser && (i === 0 || day(m.at) !== day(chat.messages[i - 1].at)) ? day(m.at) : null}
                onDeleted={() => setChat((c) => ({ ...c, messages: c.messages.filter((x) => x.id !== m.id) }))}
              />
            ))}
            {sending && (
              <li className="flex flex-col items-end opacity-60">
                <Bubble mine body={sending.body.trim() || null} car={sending.car} />
                <span className="px-1 pt-0.5 text-xs text-subtle">Sending…</span>
              </li>
            )}
          </ol>
        </div>
        {state === "closed" ? (
          <p role="status" className="border-t border-line p-4 text-sm text-muted">
            This chat is closed. You can only message friends.
          </p>
        ) : (
          (instead?.(chat, () => void refresh()) ?? <Composer label={writeTo} max={max} cars={cars} busy={!!sending} offline={state === "offline"} onSend={send} />)
        )}
      </div>
    </div>
  );
}

export function Bubble({ mine, body, car }: Pick<ChatMessage, "mine" | "body" | "car">) {
  return (
    <div className={`w-fit max-w-full overflow-hidden rounded-2xl ${mine ? "rounded-br-md bg-accent-soft" : "rounded-bl-md bg-raised"}`}>
      {car && (
        <div className="flex w-64 max-w-full items-center gap-3 p-2">
          <CarImage src={car.photo_url} alt="" className="h-14 w-18 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1">
            <CarName name={car.name} wrap className="font-medium leading-tight" />
            <p className="text-sm text-muted empty:hidden">{carDetails(car)}</p>
          </div>
        </div>
      )}
      {body && <p className="whitespace-pre-wrap px-3 py-2 [overflow-wrap:anywhere]">{body}</p>}
    </div>
  );
}

function Message({
  m,
  when,
  day,
  named,
  menu,
  onDelete,
  onDeleted,
}: {
  m: ChatMessage;
  when: string | null;
  day: string | null;
  named: boolean; // first of a run: say who it's from
  menu?: ReactNode;
  onDelete: (id: string) => Promise<Result>;
  onDeleted: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <li className={busy ? "opacity-50" : ""}>
      {day && <p className="py-3 text-center text-xs font-medium text-subtle">{day}</p>}
      <div className={`flex flex-col ${m.mine ? "items-end" : "items-start"}`}>
        {!m.mine && m.username && named && (
          <p className="flex items-center gap-2 pb-1 pt-2 text-sm font-medium text-muted">
            <Avatar user={{ username: m.username, avatar: m.avatar ?? null, avatarUrl: null }} size={24} />@{m.username}
          </p>
        )}
        <div className={`flex max-w-[88%] items-center ${m.mine || menu ? "" : "pr-6"}`}>
          {m.mine && (
            <button
              type="button"
              aria-label="Delete this message"
              aria-expanded={asking}
              onClick={() => setAsking(!asking)}
              className="grid size-11 shrink-0 place-items-center rounded-xl text-subtle hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
            >
              <MoreIcon width={16} height={16} />
            </button>
          )}
          <div className="min-w-0">
            <span className="sr-only">{m.mine ? "You:" : m.username ? `@${m.username}:` : "Them:"}</span>
            <Bubble mine={m.mine} body={m.body} car={m.car} />
          </div>
          {menu}
        </div>
        {m.hidden && <p className="px-1 pt-0.5 text-xs text-danger">Hidden from others: it was reported and we&apos;re checking it</p>}
        {when && (
          <time dateTime={m.at} className="px-1 pb-1.5 pt-0.5 text-xs text-subtle">
            {when}
          </time>
        )}
        {asking && (
          <div className="flex flex-wrap items-center justify-end gap-2 py-1.5">
            <span className="text-sm text-muted">Delete for everyone here?</span>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() =>
                start(async () => {
                  const r = await onDelete(m.id).catch(() => ({ ok: false, error: "Couldn't delete. Check your connection." }));
                  if (r.ok) onDeleted();
                  else setError(r.error ?? "Couldn't delete that.");
                })
              }
            >
              Delete
            </button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAsking(false)}>
              Keep
            </button>
          </div>
        )}
        <p role="alert" className="text-sm text-danger empty:hidden">
          {asking && error}
        </p>
      </div>
    </li>
  );
}

function Composer({
  label,
  max,
  cars,
  busy,
  offline,
  onSend,
}: {
  label: string;
  max: number;
  cars?: OfferedCar[];
  busy: boolean;
  offline: boolean;
  onSend: Send;
}) {
  const [text, setText] = useState("");
  const [car, setCar] = useState<OfferedCar | null>(null);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const ready = !busy && (text.trim() !== "" || car !== null);

  // Grows with what you write, up to about five lines
  useLayoutEffect(() => {
    const el = input.current!;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, 140)}px`;
  }, [text]);

  async function submit() {
    if (!ready) return;
    setError(null);
    setText("");
    setCar(null);
    input.current?.focus();
    const r = await onSend(text, car);
    if (r.ok) return;
    // Give it back, unless they're already writing the next one
    setError(r.error ?? "Couldn't send that.");
    setText((now) => now || text);
    setCar((now) => now ?? car);
  }

  return (
    <form
      className="border-t border-line p-2"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <p role="alert" className="px-2 pb-2 text-sm text-danger empty:hidden">
        {error ?? (offline ? "Can't reach the chat right now. Trying again…" : null)}
      </p>
      {car && (
        <div className="mb-2 flex items-center gap-3 rounded-xl bg-raised p-2">
          <CarImage src={car.photo_url} alt="" className="h-10 w-14 shrink-0 rounded-lg" />
          <CarName name={car.name} className="min-w-0 flex-1 text-sm font-medium" />
          <button type="button" className="btn btn-ghost" onClick={() => setCar(null)}>
            Remove
          </button>
        </div>
      )}
      <div className="flex items-end gap-1.5">
        {cars && (
          <button type="button" className="icon-btn shrink-0" aria-label="Add a car from your garage" onClick={() => setPicking(true)}>
            <PlusIcon />
          </button>
        )}
        <textarea
          ref={input}
          rows={1}
          className="field min-h-11 flex-1 resize-none"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            // Enter sends when there's a real keyboard; on phones it starts a new line
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || matchMedia("(pointer: coarse)").matches) return;
            e.preventDefault();
            void submit();
          }}
          maxLength={max}
          placeholder="Message"
          aria-label={label}
        />
        <button type="submit" className="btn btn-primary w-11 shrink-0 px-0" aria-label="Send" disabled={!ready}>
          <SendIcon />
        </button>
      </div>
      {cars && picking && (
        <Sheet label="Which car?" onClose={() => setPicking(false)}>
          <CarPicker
            text="They see its details and photo, never what you paid or your notes."
            cars={cars}
            busy={false}
            onPick={(c) => {
              setCar(c);
              setPicking(false);
              input.current?.focus();
            }}
          />
        </Sheet>
      )}
    </form>
  );
}
