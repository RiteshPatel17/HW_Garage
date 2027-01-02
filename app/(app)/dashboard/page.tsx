import { Suspense } from "react";
import { ask } from "@/lib/ask";
import { getCars, getWishIds, getWishlist } from "@/lib/data";
import { getFriends } from "@/lib/friends";
import { DEMO_SET } from "@/lib/demo";
import { isGuest } from "@/lib/guest";
import { findSets } from "@/lib/sets";
import { getNavUser } from "@/lib/user";
import { formatMoney, type Car, type Currency } from "@/lib/cars";
import { chartData } from "@/lib/charts";
import { getCurrency } from "@/lib/currency";
import { CollectionCharts } from "@/components/collection-charts";
import { EmptyState, PageHeader } from "@/components/ui";
import { GetStarted } from "@/components/get-started";
import { NewestTrack } from "@/components/newest-track";
import { SetTrack } from "@/components/set-track";
import { OfferTour } from "@/components/tour";
import { DashboardSkeleton, SetSkeleton } from "@/components/skeletons";
import { StatsPanel, type Stat } from "@/components/stats-panel";

export default function Dashboard() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const [user, cars, currency, guest] = await Promise.all([getNavUser(), getCars(), getCurrency(), isGuest()]);
  const owned = cars.filter((c) => c.status !== "sold");
  const firstName = user?.name.split(" ")[0] ?? "";

  const start = user?.isNew && (
    <Suspense>
      <Start hasCar={cars.length > 0} />
    </Suspense>
  );

  return (
    <>
      <PageHeader
        title={guest ? "A sample garage" : firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        subtitle={guest ? "This is what yours could look like." : "Here's how your garage looks today."}
      />
      {(guest || cars.length === 0) && <OfferTour />}

      {cars.length === 0 ? (
        <>
          <EmptyState
            title="Your garage is empty"
            text="Add your first car to start tracking your collection."
            href="/cars/new"
            cta="Add your first car"
          />
          {start}
        </>
      ) : (
        <>
          <NewestTrack cars={(owned.length ? owned : cars).slice(0, 6)} />
          {start}
          <Stats cars={cars} currency={currency} />
          {/* The sample garage stands still in time: its charts end at its newest car */}
          {owned.length > 0 && (
            <CollectionCharts data={chartData(owned, guest ? Date.parse(owned[0].created_at) : undefined)} currency={currency} />
          )}
          <Suspense fallback={<SetSkeleton />}>
            <Finish cars={cars} guest={guest} />
          </Suspense>
        </>
      )}
    </>
  );
}

async function Start({ hasCar }: { hasCar: boolean }) {
  const [wishes, friends, posts] = await Promise.all([getWishlist(), getFriends(), ask<unknown[]>("my_community")]);
  return (
    <GetStarted
      steps={[
        { title: "Add your first car", text: "From the catalog, or a photo of the card", href: "/cars/new", done: hasCar },
        { title: "Make a wish", text: "Tap the heart on a car you're hunting for", href: "/cars/new", done: wishes.length > 0 },
        { title: "Add a friend", text: "To trade cars and chat", href: "/friends", done: !!friends?.some((f) => f.relation !== "incoming") },
        { title: "Say hi in the community", text: "Ask something or show off a find", href: "/community", done: !!posts?.length },
      ]}
    />
  );
}

function Stats({ cars, currency }: { cars: Car[]; currency: Currency }) {
  const owned = cars.filter((c) => c.status !== "sold");
  const totalCars = owned.reduce((n, c) => n + c.quantity, 0);
  const forSale = cars.filter((c) => c.status === "for_sale").reduce((n, c) => n + c.quantity, 0);
  const forTrade = cars.filter((c) => c.status === "for_trade").reduce((n, c) => n + c.quantity, 0);
  const spent = owned.reduce((n, c) => n + (Number(c.purchase_price) || 0) * c.quantity, 0);
  const earned = cars.reduce((n, c) => n + (c.status === "sold" ? Number(c.sold_price) || 0 : 0), 0);

  const stats: Stat[] = [
    { label: "Cars", value: totalCars.toLocaleString(), hint: `${owned.length} models`, href: "/collection" },
    { label: "For sale", value: forSale.toLocaleString(), hint: forTrade ? `${forTrade.toLocaleString()} more for trade` : "listed", href: "/collection?status=for_sale" },
    { label: "Spent", value: formatMoney(spent, currency), hint: "on owned cars", money: true },
    { label: "Sold", value: formatMoney(earned, currency), hint: "total sales", href: "/collection?status=sold", money: true },
  ];

  return (
    <div className="mt-8">
      <StatsPanel stats={stats} />
    </div>
  );
}

// Reading the sets from the catalog can take a moment, so they arrive after the rest
async function Finish({ cars, guest }: { cars: Car[]; guest: boolean }) {
  const sets = guest ? [DEMO_SET] : await findSets(cars, await getWishIds());
  return sets.length > 0 && <SetTrack sets={sets} />;
}
