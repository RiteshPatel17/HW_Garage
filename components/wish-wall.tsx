"use client";

// The wishlist as a wall: a car you're hunting is an empty peg with a ghost of its photo.
// Found it? The card fills in and drops onto its hook. Styles: "Wish wall" in globals.css.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { deleteWish, findWishPhotos, updateWish } from "@/app/(app)/actions";
import { PRIORITIES, PRIORITY_LABEL, subtitle, type Priority, type WishlistItem } from "@/lib/cars";
import type { WishMatch, WishMatches } from "@/lib/trades";
import { askToSignUp, useGuest } from "./guest";
import { CheckIcon, PlusIcon } from "./icons";
import { PegStrip } from "./peg-card";
import { HoldButton } from "./peg-wall";
import { Roll } from "./roll";
import { Road } from "./set-track";
import { Sheet, useCloseSheet } from "./sheet";
import { toast } from "./toaster";
import { Avatar, CAR_GRID, CarImage, CarName, PEG_WALL } from "./ui";
import { useUndoRemove } from "./undo-remove";

type Change = Partial<Pick<WishlistItem, "found" | "priority">>;

const DOT: Record<Priority, string> = { high: "bg-accent", medium: "bg-info", low: "bg-subtle" };
const rank = (w: WishlistItem) => (w.found ? 3 : PRIORITIES.toReversed().indexOf(w.priority)); // high first, found last

// The Add a car form, already filled in with what we know
function garageHref(w: WishlistItem) {
  const p = new URLSearchParams({ name: w.name, type: w.type });
  if (w.series) p.set("series", w.series);
  if (w.year) p.set("year", String(w.year));
  if (w.photo_url) p.set("photo", w.photo_url);
  return `/cars/new?${p}`;
}

export function WishWall({ items, matches }: { items: WishlistItem[]; matches: WishMatches }) {
  const guest = useGuest();
  const router = useRouter();
  const [, start] = useTransition();
  const [wishes, change] = useOptimistic(items, (old, { id, ...c }: Change & { id: string }) => old.map((w) => (w.id === id ? { ...w, ...c } : w)));
  const { gone, remove } = useUndoRemove(deleteWish);
  const [open, setOpen] = useState<{ id: string; from: DOMRect } | null>(null);
  const [dropped, setDropped] = useState<string | null>(null);
  // Cards keep their place while you're here, whatever you change; new ones go first
  const [order] = useState(() => new Map(items.toSorted((a, b) => rank(a) - rank(b)).map((w, i) => [w.id, i])));
  const shown = wishes.filter((w) => !gone.includes(w.id)).sort((a, b) => (order.get(a.id) ?? -1) - (order.get(b.id) ?? -1));
  const found = shown.filter((w) => w.found).length;
  const wish = open && shown.find((w) => w.id === open.id);

  // Wishes typed by hand, or from before wishes had photos. Runs again until every wish has been looked up
  const missing = items.filter((w) => w.photo_url === null).map((w) => w.id).join();
  useEffect(() => {
    if (missing && !guest) findWishPhotos().catch(() => {});
  }, [missing, guest]);

  function save(w: WishlistItem, c: Change) {
    if (guest) return askToSignUp({ title: "Sign up to hunt for your own cars" });
    if (c.found) {
      setDropped(w.id);
      toast({ text: `You found ${w.name}!`, ms: 8000, action: { label: "Add to garage", run: () => router.push(garageHref(w)) } });
    }
    start(async () => {
      change({ id: w.id, ...c });
      const { ok } = await updateWish(w.id, c).catch(() => ({ ok: false }));
      if (!ok) toast({ text: `Couldn't save ${w.name}. Please try again.` });
    });
  }

  return (
    <>
      {shown.length > 0 && (
        <>
          <p className="text-right font-display text-3xl font-bold leading-none tabular-nums">
            <Roll value={found} /> of <Roll value={shown.length} /> found
          </p>
          <Road share={found / shown.length} />
        </>
      )}
      <div className={PEG_WALL}>
        <ul className={`${CAR_GRID} stagger`}>
          {shown.map((w) => (
            <WishCard
              key={w.id}
              w={w}
              friends={matches[w.id]}
              dropped={dropped === w.id}
              onOpen={(from) => setOpen({ id: w.id, from })}
              onFound={() => save(w, { found: true })}
            />
          ))}
        </ul>
      </div>
      {wish && (
        <Sheet label={wish.name} from={open!.from} onClose={() => setOpen(null)}>
          <OpenWish
            w={wish}
            friends={matches[wish.id]}
            onChange={(c) => save(wish, c)}
            onRemove={() => {
              setOpen(null);
              if (guest) askToSignUp({ title: "Sign up to hunt for your own cars" });
              else remove(wish);
            }}
          />
        </Sheet>
      )}
    </>
  );
}

function WishCard({
  w,
  friends = [],
  dropped,
  onOpen,
  onFound,
}: {
  w: WishlistItem;
  friends?: WishMatch[];
  dropped: boolean;
  onOpen: (from: DOMRect) => void;
  onFound: () => void;
}) {
  return (
    <li className="peg">
      <div className={`peg-hang ${dropped && w.found ? "peg-drop" : ""}`}>
        <div data-theme={w.found ? "light" : undefined} data-found={w.found || undefined} className="peg-face wish">
          <PegStrip type={w.type} />
          <CarImage src={w.photo_url || null} alt="" className="wish-photo aspect-[4/3] w-full" />
          <div className="flex flex-1 flex-col p-3 sm:p-4">
            {/* The whole card opens; Found it sits on top of that */}
            <button type="button" className="card-open" aria-haspopup="dialog" onClick={(e) => onOpen(e.currentTarget.closest(".peg-hang")!.getBoundingClientRect())}>
              <CarName name={w.name} wrap className="font-semibold leading-snug" />
            </button>
            <p className="mt-0.5 truncate text-sm text-muted">{subtitle(w)}</p>
            {!w.found && (
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
                <span className={`size-2 rounded-full ${DOT[w.priority]}`} /> {PRIORITY_LABEL[w.priority]}
                <span className="sr-only"> priority</span>
              </p>
            )}
            {!w.found && friends.length > 0 && (
              <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-accent">
                <Avatar user={friends[0].other} size={20} />
                <span className="truncate">{friends.length > 1 ? `${friends.length} friends have it` : `@${friends[0].other.username} has it`}</span>
              </p>
            )}
            <div className="relative mt-auto pt-3">
              {w.found ? (
                <span className="flex h-10 items-center gap-1.5 font-medium text-ok">
                  <CheckIcon width={18} height={18} strokeWidth={2.4} className={dropped ? "check-in" : ""} /> Found
                </span>
              ) : (
                <button type="button" className="btn btn-ghost h-10 w-full px-2" onClick={onFound}>
                  Found it<span className="sr-only">: {w.name}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

function OpenWish({ w, friends = [], onChange, onRemove }: { w: WishlistItem; friends?: WishMatch[]; onChange: (c: Change) => void; onRemove: () => void }) {
  const guest = useGuest();
  const close = useCloseSheet();
  const setFound = (found: boolean) => {
    close();
    onChange({ found });
  };
  return (
    <>
      <PegStrip type={w.type} className="!h-[52px] !px-5 !pb-3 !text-[15px]" />
      <CarImage src={w.photo_url || null} alt={w.name} className="h-52 w-full sm:h-60" />
      <div className="px-5 pb-5 pt-4">
        <h2 className="font-display text-3xl font-bold leading-none">
          <CarName name={w.name} wrap />
        </h2>
        <p className="mt-1.5 text-muted">{subtitle(w)}</p>

        {!w.found && (
          <fieldset className="mt-5">
            <legend className="text-sm font-medium">How much do you want it?</legend>
            <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-raised p-1">
              {PRIORITIES.map((p) => (
                <label key={p} className="wish-priority">
                  <input type="radio" name="priority" className="sr-only" checked={w.priority === p} onChange={() => onChange({ priority: p })} />
                  <span className={`size-2 rounded-full ${DOT[p]}`} /> {PRIORITY_LABEL[p]}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {!w.found && friends.length > 0 && (
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {friends.map(({ car, other }) => (
              <li key={other.username} className="flex items-center gap-3 py-3">
                <Avatar user={other} size={36} />
                <span className="min-w-0 flex-1 truncate">
                  <b className="font-semibold">@{other.username}</b> has it
                </span>
                {guest ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      close();
                      askToSignUp({ title: "Trade with your friends" });
                    }}
                  >
                    Offer trade
                  </button>
                ) : (
                  <Link href={`/trades/new?${new URLSearchParams({ with: other.username, get: car })}`} className="btn btn-ghost">
                    Offer trade
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2">
          {w.found && !guest && (
            <Link href={garageHref(w)} className="btn btn-primary col-span-2 h-12">
              <PlusIcon width={18} height={18} /> Add to my garage
            </Link>
          )}
          <HoldButton name={w.name} onDone={onRemove} />
          <button type="button" className={`btn h-12 ${w.found ? "btn-ghost" : "btn-primary"}`} onClick={() => setFound(!w.found)}>
            {w.found ? "Still hunting" : "I found it"}
          </button>
        </div>
      </div>
    </>
  );
}
