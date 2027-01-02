import type { Metadata } from "next";
import { Suspense } from "react";
import { HeartIcon } from "@/components/icons";
import { CarGridSkeleton } from "@/components/skeletons";
import { EmptyState, PageHeader } from "@/components/ui";
import { WishForm } from "@/components/wish-form";
import { WishWall } from "@/components/wish-wall";
import { getWishlist } from "@/lib/data";
import { getWishMatches } from "@/lib/trades";

export const metadata: Metadata = { title: "Wishlist" };

export default function WishlistPage() {
  return (
    <>
      <PageHeader title="Wishlist" subtitle="Every car you're hunting for has an empty peg waiting" />
      <div data-tour="wishlist">
        <WishForm />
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
    return <EmptyState icon={HeartIcon} title="Nothing on your list yet" text="Add a car above, or tap the heart on any car in the catalog." href="/cars/new" cta="Browse the catalog" />;
  return <WishWall items={items} matches={matches} />;
}
