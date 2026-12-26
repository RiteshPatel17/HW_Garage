"use client";

// A car hanging on the pegboard: hook, coloured strip for its type, photo and name.
// Used by your collection, friends' garages and trades. Styles: "Peg wall" in globals.css.
import Link from "next/link";
import type { ReactNode } from "react";
import { TYPE_LABEL, type CarType } from "@/lib/cars";
import { CarImage, CarName } from "./ui";

// Dark enough for white text, and the same in both themes
const STRIP: Record<CarType, string> = {
  mainline: "#1f5fbf",
  treasure_hunt: "#2d7a3a",
  super_treasure_hunt: "#8a6100",
  premium: "#17191a",
  rlc: "#a5281b",
  other: "#53656b",
};

export function PegStrip({ type, className = "", children }: { type: CarType; className?: string; children?: ReactNode }) {
  return (
    <span className={`peg-strip ${className}`} style={{ background: STRIP[type] }}>
      <span>{TYPE_LABEL[type]}</span>
      {children}
    </span>
  );
}

type PegCar = { name: string; type: CarType; quantity: number; photo_url: string | null };

// href: the car's page. onOpen: open it right here instead (new-tab clicks still use the link).
export function PegCard({
  car,
  details,
  children,
  href,
  onOpen,
  drop,
}: {
  car: PegCar;
  details: string;
  children?: ReactNode;
  href?: string;
  onOpen?: (from: DOMRect) => void;
  drop?: boolean; // arrives by dropping onto its hook
}) {
  const body = (
    <>
      {car.quantity > 1 && <span className="peg-spare" />}
      {car.quantity > 2 && <span className="peg-spare" />}
      {/* Cards are white in both themes, like real ones, so everything on them uses the light colours */}
      <div data-theme="light" className="peg-face">
        <PegStrip type={car.type}>
          {car.quantity > 1 && (
            <span className="tabular-nums">
              <span className="sr-only">Quantity </span>×{car.quantity}
            </span>
          )}
        </PegStrip>
        <CarImage src={car.photo_url} alt={car.name} className="aspect-[4/3] w-full" />
        <span className="flex flex-1 flex-col p-3 sm:p-4">
          <CarName name={car.name} wrap className="font-semibold leading-snug" />
          <span className="mt-0.5 block truncate text-sm text-muted">{details}</span>
          {children}
        </span>
      </div>
    </>
  );
  return (
    <li className="peg">
      {href ? (
        <Link
          href={href}
          className="peg-hang"
          prefetch={onOpen ? false : undefined}
          onClick={(e) => {
            if (!onOpen || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onOpen(e.currentTarget.getBoundingClientRect());
          }}
        >
          {body}
        </Link>
      ) : (
        <div className={`peg-hang ${drop ? "peg-drop" : ""}`}>{body}</div>
      )}
    </li>
  );
}
