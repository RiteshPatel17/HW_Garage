import Link from "next/link";
import { changeQuantity } from "@/app/(app)/actions";
import { CONDITION_LABEL, formatMoney, subtitle, type Car, type Currency } from "@/lib/cars";
import { CAR_GRID, CarImage, CarName, StatusBadge, TypeBadge } from "./ui";
import { MinusIcon, PlusIcon } from "./icons";
import { PendingButton } from "./pending-button";

function priceLine(c: Car, currency: Currency) {
  if (c.status === "for_sale" && c.asking_price != null) return `Asking ${formatMoney(c.asking_price, currency)}`;
  if (c.status === "sold" && c.sold_price != null) return `Sold for ${formatMoney(c.sold_price, currency)}`;
  if (c.purchase_price != null) return `Paid ${formatMoney(c.purchase_price, currency)}`;
  return null;
}

export function CarGrid({ cars, currency }: { cars: Car[]; currency: Currency }) {
  return (
    <ul className={`${CAR_GRID} stagger`}>
      {cars.map((c) => {
        // Sellers want the asking / sold price at a glance; collectors don't need "Paid" on every card
        const price = c.status === "in_collection" ? null : priceLine(c, currency);
        return (
          <li key={c.id}>
            <Link
              href={`/cars/${c.id}`}
              className="card card-hover group block h-full overflow-hidden"
            >
              <div className="relative">
                <div className="overflow-hidden">
                  <CarImage src={c.photo_url} alt={c.name} className="aspect-[4/3] w-full transition-transform duration-500 ease-out group-hover:scale-105" />
                </div>
                {c.quantity > 1 && (
                  <span className="absolute right-2 top-2 rounded-full bg-bg/85 px-2 py-0.5 text-xs font-medium tabular-nums backdrop-blur">
                    ×{c.quantity}
                  </span>
                )}
              </div>
              <div className="p-3 sm:p-4">
                <CarName name={c.name} className="font-medium" />
                <p className="truncate text-sm text-muted">{subtitle(c) || CONDITION_LABEL[c.condition]}</p>
                {price && <p className="mt-1 truncate text-sm font-medium tabular-nums">{price}</p>}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {c.status !== "in_collection" && <StatusBadge status={c.status} />}
                  <TypeBadge type={c.type} />
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function CarRows({ cars, currency }: { cars: Car[]; currency: Currency }) {
  return (
    <ul className="card stagger divide-y divide-line overflow-hidden">
      {cars.map((c) => {
        const price = priceLine(c, currency);
        return (
          <li key={c.id} className="flex items-center gap-4 p-3 sm:p-4">
            <Link href={`/cars/${c.id}`} className="flex min-w-0 flex-1 items-center gap-4">
              <CarImage src={c.photo_url} alt={c.name} className="size-16 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <CarName name={c.name} className="font-medium" />
                <p className="truncate text-sm text-muted">
                  {[subtitle(c), CONDITION_LABEL[c.condition]].filter(Boolean).join(" · ")}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={c.status} />
                  <TypeBadge type={c.type} />
                  {price && <span className="text-xs text-subtle">{price}</span>}
                </div>
              </div>
            </Link>
            <QuantityStepper id={c.id} quantity={c.quantity} />
          </li>
        );
      })}
    </ul>
  );
}

// +/- buttons that work without JavaScript (plain form posts to server actions)
export function QuantityStepper({ id, quantity }: { id: string; quantity: number }) {
  return (
    <div className="flex shrink-0 items-center rounded-xl border border-line">
      <form action={changeQuantity.bind(null, id, -1)}>
        <PendingButton className="icon-btn size-11" aria-label="Decrease quantity" disabled={quantity <= 0}>
          <MinusIcon width={16} height={16} />
        </PendingButton>
      </form>
      <span className="w-7 text-center text-sm font-medium tabular-nums" aria-live="polite">
        <span className="sr-only">Quantity </span>
        {quantity}
      </span>
      <form action={changeQuantity.bind(null, id, 1)}>
        <PendingButton className="icon-btn size-11" aria-label="Increase quantity" disabled={quantity >= 9999}>
          <PlusIcon width={16} height={16} />
        </PendingButton>
      </form>
    </div>
  );
}
