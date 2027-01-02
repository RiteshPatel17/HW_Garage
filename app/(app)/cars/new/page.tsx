import { Suspense } from "react";
import { AddCar } from "@/components/add-car";
import type { CarDefaults } from "@/components/car-form";
import { BackLink, PageHeader } from "@/components/ui";
import { AddCarBodySkeleton } from "@/components/skeletons";
import { CAR_TYPES, type CarType } from "@/lib/cars";
import { getSettings } from "@/lib/currency";
import { getOwnedCounts, getWishIds } from "@/lib/data";

type SearchParams = PageProps<"/cars/new">["searchParams"];

export default function NewCarPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <BackLink href="/collection">Collection</BackLink>
      <PageHeader title="Add a car" subtitle="Tap Add for the ones you have, or the heart for the ones you want" />
      <Suspense fallback={<AddCarBodySkeleton />}>
        <NewCarForm searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 120) || undefined;

// The wishlist's "Add to collection" link passes name/series/year/type/photo in the URL.
// They pre-fill the form and the catalog search; saveCar validates everything again on submit.
async function NewCarForm({ searchParams }: { searchParams: SearchParams }) {
  const [sp, { currency, prices }, owned, wished] = await Promise.all([searchParams, getSettings(), getOwnedCounts(), getWishIds()]);
  const type = one(sp.type);
  const year = Number(one(sp.year));
  const photo = typeof sp.photo === "string" && sp.photo.startsWith("https://static.wikia.nocookie.net/") ? sp.photo : undefined;
  const defaults: CarDefaults = {
    name: one(sp.name),
    series: one(sp.series),
    year: Number.isInteger(year) && year >= 1968 && year <= 2100 ? year : undefined,
    type: type && (CAR_TYPES as readonly string[]).includes(type) ? (type as CarType) : undefined,
    photo_url: photo,
  };
  return <AddCar defaults={defaults} currency={currency} prices={prices} owned={owned} wished={wished} />;
}
