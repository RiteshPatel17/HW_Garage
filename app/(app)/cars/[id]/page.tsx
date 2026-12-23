import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCar, getCarValues } from "@/lib/data";
import { ebayReady } from "@/lib/ebay";
import { ebaySearchUrl } from "@/lib/ebay-links";
import { PriceTracker } from "@/components/price-tracker";
import { getCurrency } from "@/lib/currency";
import { deleteCar } from "../../actions";
import { CarForm } from "@/components/car-form";
import { DeleteButton } from "@/components/delete-button";
import { BackLink, PageHeader, WikiLink } from "@/components/ui";
import { EditCarBodySkeleton } from "@/components/skeletons";

export default function EditCarPage({ params }: PageProps<"/cars/[id]">) {
  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href="/collection">Collection</BackLink>
      <Suspense fallback={<EditCarBodySkeleton />}>
        <EditCar params={params} />
      </Suspense>
    </div>
  );
}

async function EditCar({ params }: { params: PageProps<"/cars/[id]">["params"] }) {
  const { id } = await params;
  const [car, currency] = await Promise.all([getCar(id), getCurrency()]);
  if (!car) notFound();
  const values = await getCarValues(car.id);

  return (
    <>
      <PageHeader
        title={car.name}
        action={
          <div className="flex gap-2">
            <WikiLink name={car.name} href={car.wiki_url} />
            <DeleteButton action={deleteCar.bind(null, car.id)} label={car.name} />
          </div>
        }
      />
      <PriceTracker
        carId={car.id}
        values={values}
        paid={car.purchase_price == null ? null : Number(car.purchase_price)}
        currency={currency}
        live={ebayReady()}
        soldUrl={ebaySearchUrl(car, currency, true)}
        listedUrl={ebaySearchUrl(car, currency)}
      />
      <CarForm car={car} currency={currency} />
    </>
  );
}
