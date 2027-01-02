import Link from "next/link";
import { Suspense } from "react";
import { getWishlist } from "@/lib/data";
import { deleteWish, toggleWishFound } from "../actions";
import { PRIORITY_LABEL, subtitle, type Priority, type WishlistItem } from "@/lib/cars";
import { WishForm } from "@/components/wish-form";
import { CarName, EmptyState, PageHeader, TypeBadge } from "@/components/ui";
import { WishlistRowsSkeleton } from "@/components/skeletons";
import { PendingButton } from "@/components/pending-button";
import { CheckIcon, HeartIcon, PlusIcon, TrashIcon } from "@/components/icons";

export default function WishlistPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Wishlist" subtitle="Cars you're still hunting for" />
      <div data-tour="wishlist">
        <WishForm />
      </div>
      <Suspense fallback={<WishlistRowsSkeleton />}>
        <List />
      </Suspense>
    </div>
  );
}

const priorityDot: Record<Priority, string> = {
  high: "bg-accent",
  medium: "bg-info",
  low: "bg-subtle",
};

async function List() {
  const items = await getWishlist();

  if (items.length === 0) {
    return (
      <EmptyState
        icon={HeartIcon}
        title="Nothing on your list yet"
        text="Add the cars you want and tick them off when you find them."
      />
    );
  }

  return (
    <ul className="card stagger divide-y divide-line overflow-hidden">
      {items.map((w) => (
        <WishRow key={w.id} w={w} />
      ))}
    </ul>
  );
}

// Found it? Open the Add car form already filled in with what we know
function addToCollectionHref(w: WishlistItem) {
  const p = new URLSearchParams({ name: w.name, type: w.type });
  if (w.series) p.set("series", w.series);
  if (w.year) p.set("year", String(w.year));
  return `/cars/new?${p}`;
}

function WishRow({ w }: { w: WishlistItem }) {
  return (
    <li className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
      <form action={toggleWishFound.bind(null, w.id, !w.found)}>
        <PendingButton
          aria-label={`Found ${w.name}`}
          aria-pressed={w.found}
          className={`flex size-11 items-center justify-center rounded-full border transition-colors ${
            w.found ? "border-ok bg-ok text-bg" : "border-line text-transparent hover:border-subtle hover:text-subtle"
          }`}
        >
          <CheckIcon width={18} height={18} strokeWidth={2.4} />
        </PendingButton>
      </form>
      <div className={`min-w-0 flex-1 ${w.found ? "text-subtle" : ""}`}>
        <CarName name={w.name} className={`font-medium ${w.found ? "line-through" : ""}`} />
        <div className={`mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm ${w.found ? "" : "text-muted"}`}>
          {subtitle(w) && <span>{subtitle(w)}</span>}
          <span className="inline-flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${priorityDot[w.priority]}`} />
            {PRIORITY_LABEL[w.priority]}
          </span>
          <TypeBadge type={w.type} />
        </div>
      </div>
      {w.found && (
        <Link href={addToCollectionHref(w)} className="btn btn-ghost h-10 shrink-0 px-3" aria-label={`Add ${w.name} to collection`}>
          <PlusIcon width={18} height={18} />
          <span className="hidden sm:inline">Add to collection</span>
        </Link>
      )}
      <form action={deleteWish.bind(null, w.id)}>
        <PendingButton className="icon-btn" aria-label={`Remove ${w.name}`}>
          <TrashIcon width={18} height={18} />
        </PendingButton>
      </form>
    </li>
  );
}
