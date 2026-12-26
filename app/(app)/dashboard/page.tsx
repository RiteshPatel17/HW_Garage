import Link from "next/link";
import { Suspense } from "react";
import { getCars } from "@/lib/data";
import { getNavUser } from "@/lib/user";
import { formatMoney, subtitle, type Car, type Currency } from "@/lib/cars";
import { getCurrency } from "@/lib/currency";
import { CarImage, CarName, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { DashboardSkeleton } from "@/components/skeletons";
import { ChevronIcon } from "@/components/icons";
import { StatsPanel, type Stat } from "@/components/stats-panel";

export default function Dashboard() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const [user, cars, currency] = await Promise.all([getNavUser(), getCars(), getCurrency()]);
  const firstName = user?.name.split(" ")[0] ?? "";

  return (
    <>
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        subtitle="Here's how your garage looks today."
      />

      {cars.length === 0 ? (
        <EmptyState
          title="Your garage is empty"
          text="Add your first car to start tracking your collection."
          href="/cars/new"
          cta="Add your first car"
        />
      ) : (
        <>
          <Stats cars={cars} currency={currency} />
          <Recent cars={cars.slice(0, 5)} />
        </>
      )}
    </>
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

  return <StatsPanel stats={stats} />;
}

function Recent({ cars }: { cars: Car[] }) {
  return (
    <section className="mt-10">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Recently added</h2>
        <Link href="/collection" className="text-sm text-muted hover:text-fg">
          See all
        </Link>
      </div>
      <ul className="card stagger divide-y divide-line overflow-hidden">
        {cars.map((c) => (
          <li key={c.id}>
            <Link href={`/cars/${c.id}`} className="flex items-center gap-4 p-3 transition-colors hover:bg-raised sm:p-4">
              <CarImage src={c.photo_url} alt={c.name} className="size-14 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <CarName name={c.name} className="font-medium" />
                <p className="truncate text-sm text-muted">{subtitle(c) || "—"}</p>
              </div>
              <div className="hidden sm:block">
                <StatusBadge status={c.status} />
              </div>
              <ChevronIcon className="shrink-0 text-subtle" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
