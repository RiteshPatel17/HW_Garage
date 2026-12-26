"use client";

import { useRef, useState } from "react";
import { catalogDefaults, type CatalogCar, type OwnedCounts, type WishIds } from "@/lib/catalog-lines";
import type { Currency } from "@/lib/cars";
import type { DefaultPrices } from "@/lib/prices";
import { CatalogPicker } from "./catalog-picker";
import { CarForm, type CarDefaults } from "./car-form";
import { CarImage, CarName, TypeBadge, WikiLink } from "./ui";

// Add-car flow: pick from the wiki catalog (fills the form) or just type the details in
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
  const [browsing, setBrowsing] = useState(true);
  const formRef = useRef<HTMLDivElement>(null);

  function pick(car: CatalogCar) {
    setPicked(car);
    setBrowsing(false);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const formDefaults: CarDefaults = picked ? catalogDefaults(picked) : defaults;

  return (
    <div className="space-y-4">
      {browsing ? (
        <CatalogPicker initialYear={defaults.year ?? undefined} initialQuery={defaults.name ?? ""} onPick={pick} owned={owned} wished={wished} />
      ) : (
        picked && (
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
            <button type="button" onClick={() => setBrowsing(true)} className="btn btn-ghost shrink-0">
              Change
            </button>
          </div>
        )
      )}

      <div ref={formRef} className="scroll-mt-20">
        {browsing && (
          <p className="mb-3 px-1 text-sm text-muted">Can&apos;t find it? Fill in the details yourself:</p>
        )}
        {/* key: remount so the uncontrolled fields pick up the new car */}
        <CarForm key={picked ? `${picked.toyNumber}-${picked.name}` : "manual"} defaults={formDefaults} currency={currency} prices={prices} line={picked?.line} />
      </div>
    </div>
  );
}
