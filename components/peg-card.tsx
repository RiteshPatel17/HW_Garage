// A car hanging on the pegboard: hook, coloured strip for its type, photo and name.
// Used by your collection and by friends' garages. Styles: "Peg wall" in globals.css.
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

type PegCar = { name: string; type: CarType; quantity: number; photo_url: string | null };

export function PegCard({ car, details, children, href }: { car: PegCar; details: string; children?: ReactNode; href?: string }) {
  const body = (
    <>
      {car.quantity > 1 && <span className="peg-spare" />}
      {car.quantity > 2 && <span className="peg-spare" />}
      {/* Cards are white in both themes, like real ones, so everything on them uses the light colours */}
      <div data-theme="light" className="peg-face">
        <span className="peg-strip" style={{ background: STRIP[car.type] }}>
          <span>{TYPE_LABEL[car.type]}</span>
          {car.quantity > 1 && (
            <span className="tabular-nums">
              <span className="sr-only">Quantity </span>×{car.quantity}
            </span>
          )}
        </span>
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
        <Link href={href} className="peg-hang">
          {body}
        </Link>
      ) : (
        <div className="peg-hang">{body}</div>
      )}
    </li>
  );
}
