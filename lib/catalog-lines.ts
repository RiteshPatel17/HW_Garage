// Product lines the catalog can browse, and the shared catalog types.
// Safe to import from client components (no fetching here; see lib/catalog.ts for that).

import type { CarType } from "./cars";

export const FIRST_YEAR = 1968;
// Mattel reveals next year's cars months ahead (the wiki had 2027 by late 2026), so the catalog
// always goes one year past today. Years the wiki has no list for yet show a "no list yet" note.
export const latestYear = () => new Date().getFullYear() + 1;
// Year the catalog opens on: next year's from July (when its cases start appearing), else this year's
export const defaultYear = () => {
  const now = new Date();
  return now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
};

export type CatalogCar = {
  name: string;
  line: string | null; // product line name for non-mainline cars ("Car Culture")
  series: string | null; // mainline: the mini collection; other lines: the sub-series or mix ("Fast Wagons", "Mix 3")
  seriesNumber: string | null;
  collectorNumber: string | null; // mainline only
  toyNumber: string | null;
  year: number;
  type: CarType;
  caseLetter: string | null; // mainline: the case (mix) the car first shipped in, when known
  colour: string | null;
  detail: string | null; // "Theme: …", "Film: …", "Driver: …" or "Property: …", when the line has one
  thumb: string | null; // small image for the result list
  photo: string | null; // larger image saved as the car's photo
  // release: this exact car, loose · model: the casting's main photo (colour may differ) · card: still in its blister pack
  photoSource: "release" | "model" | "card" | null;
  wikiUrl: string | null;
  pair?: [CatalogCar, CatalogCar]; // the two cars of a 2-pack; the entry itself is the whole package
  inPack?: boolean; // one car of a bigger multipack: its toy number is the package's, not its own
};

// Two photos kept in one photo URL, the second after the "#" (browsers ignore that part when loading
// the first). "none" / "none-first": the second or first car has no photo, so its place stays visible.
export const pairPhotos = (a: string | null, b: string | null) =>
  a ? `${a}#${b ?? "none"}` : b ? `${b}#none-first` : null;
// One photo, or a 2-pack's two (null = that car has none)
export function splitPhotos(url: string): (string | null)[] {
  const i = url.indexOf("#");
  if (i < 0) return [url];
  const first = url.slice(0, i);
  const rest = url.slice(i + 1);
  if (rest === "none") return [first, null];
  if (rest === "none-first") return [null, first];
  return rest.startsWith("https://static.wikia.nocookie.net/") ? [first, rest] : [first];
}

export type CatalogLine = {
  id: string;
  name: string;
  // Hot Wheels Wiki page titles for one year of this line; {y} is the year. The first that exists wins.
  pages: readonly string[];
  // Lines split into themed sub-series pages (Silver Series): the wiki pages that link them all.
  // Each linked page titled "… Series (YEAR)" is one sub-series of that year.
  index?: readonly string[];
  since: number; // earliest year worth checking
  type: CarType;
};

export const LINES = [
  { id: "mainline", name: "Mainline", pages: ["List of {y} Hot Wheels"], since: FIRST_YEAR, type: "mainline" },
  { id: "car-culture", name: "Car Culture", pages: ["{y} Car Culture"], since: 2013, type: "premium" },
  { id: "boulevard", name: "Boulevard", pages: ["{y} Hot Wheels Boulevard"], since: 2009, type: "premium" },
  { id: "pop-culture", name: "Pop Culture", pages: ["{y} Pop Culture"], since: 2010, type: "premium" },
  { id: "team-transport", name: "Team Transport", pages: ["{y} Car Culture: Team Transport"], since: 2016, type: "premium" },
  {
    id: "fast-furious",
    name: "Fast & Furious",
    pages: ["{y} Fast & Furious Premium Series", "{y} Fast & Furious"],
    since: 2011,
    type: "premium",
  },
  { id: "cc-2-packs", name: "Car Culture 2-Packs", pages: ["{y} Car Culture 2-Packs"], since: 2016, type: "premium" },
  { id: "f1", name: "Formula 1", pages: ["{y} Formula One Collection", "{y} F1"], since: 2022, type: "premium" },
  { id: "rlc", name: "Red Line Club", pages: ["{y} HWC/RLC Releases"], since: 2000, type: "rlc" },
  // Silver label themed series (J-Imports, Pantone, anniversary colours…): above mainline, below premium
  { id: "silver-series", name: "Silver Series", pages: [], index: ["Themed assortment", "Fast & Furious Series"], since: 2013, type: "other" },
  // Change colour in warm/cold water
  { id: "color-shifters", name: "Color Shifters", pages: ["{y} Color Shifters"], since: 2009, type: "other" },
  { id: "racerverse", name: "RacerVerse", pages: ["{y} Hot Wheels RacerVerse"], since: 2022, type: "other" },
  { id: "monster-trucks", name: "Monster Trucks", pages: ["{y} Hot Wheels Monster Trucks"], since: 2009, type: "other" },
] as const satisfies readonly CatalogLine[];

export type LineId = (typeof LINES)[number]["id"];

export const findLine = (id: string | null | undefined): CatalogLine | undefined => LINES.find((l) => l.id === id);

// What a catalog car saves as, clamped to the car form's field limits.
// Shared by the "Add a car" form and the one-tap Quick add.
export function catalogDefaults(car: CatalogCar) {
  return {
    name: car.name.slice(0, 120),
    // premium sub-series read better with their line: "Car Culture · Fast Wagons", "Boulevard · Mix 2"
    series: (car.line ? [car.line, car.series].filter(Boolean).join(" · ") : car.series)?.slice(0, 120) || null,
    year: car.year,
    toy_number: car.inPack ? null : (car.toyNumber?.slice(0, 20) ?? null),
    case_letter: car.caseLetter,
    colour: car.colour?.slice(0, 60) ?? null,
    notes: car.detail,
    type: car.type,
    photo_url: car.photo,
    wiki_url: car.wikiUrl,
  };
}

// How many of each car the user already has: by toy number (unique per release, so two colours of
// the same casting stay apart), or by name + year for cars saved without a toy number.
export type OwnedCounts = Record<string, number>;
type OwnedCar = { name: string; year: number | null; toyNumber?: string | null; inPack?: boolean };
const toyKey = (car: OwnedCar) => {
  const toy = car.inPack ? null : car.toyNumber?.replace(/\s+/g, "").toUpperCase();
  return toy ? `t:${toy}` : null;
};
const nameKey = (car: OwnedCar) => `n:${car.name.trim().toLowerCase()}|${car.year ?? ""}`;
export const ownedKey = (car: OwnedCar) => toyKey(car) ?? nameKey(car);
export function ownedCount(counts: OwnedCounts, car: OwnedCar) {
  const toy = toyKey(car);
  return (toy && counts[toy]) || counts[nameKey(car)] || 0;
}

// Wishlist items by car. They have no toy number, so series and type tell releases apart (STH or regular). Value: the item's id.
export type WishIds = Record<string, string>;
export const wishKey = (w: { name: string; year: number | null; series: string | null; type: CarType }) =>
  [w.name, w.year ?? "", w.series ?? "", w.type].join("|").trim().toLowerCase();
