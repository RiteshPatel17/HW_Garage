import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HeartIcon } from "@/components/icons";
import { CarGridSkeleton } from "@/components/skeletons";
import { EmptyState, PageHeader } from "@/components/ui";
import { WishWall } from "@/components/wish-wall";
import { getWishlist } from "@/lib/data";
import { getWishMatches } from "@/lib/trades";

export const metadata: Metadata = { title: "Wishlist" };

export default function WishlistPage() {
  return (
    <>
      <div data-tour="wishlist">
        <PageHeader
          title="Wishlist"
          subtitle="Every car you're hunting for has an empty peg waiting"
          action={
            <Link href="/cars/new" className="btn btn-ghost">
              <HeartIcon width={18} height={18} /> Find a car
            </Link>
          }
        />
      </div>
      <Suspense fallback={<CarGridSkeleton count={4} />}>
        <Wall />
      </Suspense>
    </>
  );
}

async function Wall() {
  const [items, matches] = await Promise.all([getWishlist(), getWishMatches()]);
  if (items.length === 0)
    return <EmptyState icon={HeartIcon} title="Nothing on your list yet" text="Tap the heart on any car in Add car, and it gets an empty peg here." />;
  return <WishWall items={items} matches={matches} />;
}
