"use client";

import { useRef, useState } from "react";
import { catalogDefaults, type CatalogCar, type OwnedCounts, type WishIds } from "@/lib/catalog-lines";
import type { Currency } from "@/lib/cars";
import type { DefaultPrices } from "@/lib/prices";
import { CatalogPicker } from "./catalog-picker";
import { CarForm, type CarDefaults } from "./car-form";
import { BackIcon } from "./icons";
import { CarImage, CarName, TypeBadge, WikiLink } from "./ui";

// Add-car flow: add straight from the wall of catalog cars, or open one (or an empty form) to fill in the details
export function AddCar({
  defaults,
  currency,
  prices,
  owned,
  wished,
}: {
  defaults: CarDefaults;
  currency: Currency;
  prices: DefaultPrices;
  owned: OwnedCounts;
  wished: WishIds;
}) {
  const [picked, setPicked] = useState<CatalogCar | null>(null);
  // From the wishlist, the form already knows the car
  const [form, setForm] = useState(!!defaults.name);
  const scrolled = useRef(0);

  function openForm(car: CatalogCar | null) {
    scrolled.current = window.scrollY;
    setPicked(car);
    setForm(true);
    requestAnimationFrame(() => window.scrollTo(0, 0));
  }
  function back() {
    setForm(false);
    requestAnimationFrame(() => window.scrollTo(0, scrolled.current));
  }

  return (
    <>
      {/* Only hidden while the form is open, so the search and your place in the list are kept */}
      <div hidden={form}>
        <CatalogPicker initialYear={defaults.year ?? undefined} initialQuery={defaults.name ?? ""} onPick={openForm} owned={owned} wished={wished} />
      </div>

      {form && (
        <div className="fade-in mx-auto max-w-2xl space-y-4">
          <button type="button" onClick={back} className="btn btn-ghost">
            <BackIcon width={18} height={18} /> {picked ? "Back to the cars" : "Find it in the catalog"}
          </button>
          {picked && (
            <div className="card flex items-center gap-3 p-3 sm:p-4">
              <CarImage src={picked.thumb} alt="" className="h-12 w-20 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <CarName name={picked.name} className="font-medium" />
                <p className="truncate text-sm text-muted">
                  {[picked.line, picked.year, picked.caseLetter && `Case ${picked.caseLetter}`, picked.series, picked.collectorNumber && `#${picked.collectorNumber}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {picked.photoSource === "model" && <p className="truncate text-xs text-subtle">Photo of this model, colour may differ</p>}
              </div>
              <TypeBadge type={picked.type} />
              <WikiLink name={picked.name} href={picked.wikiUrl} compact />
            </div>
          )}
          <CarForm defaults={picked ? catalogDefaults(picked) : defaults} currency={currency} prices={prices} line={picked?.line} />
        </div>
      )}
    </>
  );
}
