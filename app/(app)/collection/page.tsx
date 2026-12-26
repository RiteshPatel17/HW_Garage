import { Suspense } from "react";
import { after } from "next/server";
import { fillMissingCaseLetters, getCarFacets, getCars } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { FilterBar } from "@/components/filter-bar";
import { CarRows } from "@/components/car-list";
import { PegWall } from "@/components/peg-wall";
import { isGuest } from "@/lib/guest";
import { getCurrency } from "@/lib/currency";
import { EmptyState, PageHeader } from "@/components/ui";
import { CarGridSkeleton, FilterBarSkeleton } from "@/components/skeletons";

type Params = Promise<{ [key: string]: string | string[] | undefined }>;

export default function CollectionPage({ searchParams }: { searchParams: Params }) {
  return (
    <>
      <PageHeader title="Collection" subtitle="Every car in your garage" />
      <Suspense fallback={<FilterBarSkeleton />}>
        <Filters />
      </Suspense>
      <Suspense fallback={<CarGridSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Filters() {
  const [facets, supabase, guest] = await Promise.all([getCarFacets(), createClient(), isGuest()]);
  // Older mainline cars learn their case letter from the catalog, after this page is sent
  if (!guest) after(() => fillMissingCaseLetters(supabase).catch((e) => console.error("fillMissingCaseLetters:", e)));
  return <FilterBar facets={facets} />;
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Results({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const filters = {
    q: first(sp.q),
    status: first(sp.status),
    type: first(sp.type),
    year: first(sp.year),
    case: first(sp.case),
  };
  const [cars, currency, guest] = await Promise.all([getCars(filters), getCurrency(), isGuest()]);
  const filtered = Object.values(filters).some(Boolean);

  if (cars.length === 0) {
    return filtered ? (
      <EmptyState title="No matches" text="Try a different search or clear the filters." href="/collection" cta="Clear filters" />
    ) : (
      <EmptyState
        title="No cars yet"
        text="Add your first car — type its name or snap a photo."
        href="/cars/new"
        cta="Add a car"
      />
    );
  }

  return (
    <>
      <p className="mb-3 text-sm text-subtle">
        {cars.length} {cars.length === 1 ? "model" : "models"}
      </p>
      {first(sp.view) === "list" ? <CarRows cars={cars} currency={currency} guest={guest} /> : <PegWall cars={cars} currency={currency} />}
    </>
  );
}
