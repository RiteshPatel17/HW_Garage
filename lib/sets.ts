// "Finish the set": every set you've started, and which cars each one is missing
import { fetchLineYear } from "./catalog";
import { LINES, catalogDefaults, ownedCount, ownedKey, wishKey, type CatalogCar, type OwnedCounts, type WishIds } from "./catalog-lines";
import type { Car, CarType } from "./cars";

export type SetSlot = {
  car: { name: string; series: string | null; year: number | null; type: CarType; photo_url: string | null }; // as it would go on the wishlist
  photo: string | null;
  owned: boolean;
  wishId: string | null;
};
export type CarSet = { title: string; line: string | null; year: number; slots: SetSlot[] };

const MAINLINE = ["mainline", "treasure_hunt", "super_treasure_hunt"];
const MIN = 3;
const MAX = 20; // bigger than this isn't a set to finish
const PAGES = 12; // catalog pages to read (one line and year each); they're kept for a day
const AT_ONCE = 3; // go easy on the wiki

// Saved cars remember "Car Culture · Fast Wagons"; mainline cars just "HW Dirt"
function setOf(car: Car) {
  if (!car.series || !car.year || car.status === "sold") return null;
  if (MAINLINE.includes(car.type)) return { line: LINES[0], sub: car.series, year: car.year };
  const [lineName, ...rest] = car.series.split(" · ");
  const line = LINES.find((l) => l.name === lineName);
  return line && rest.length ? { line, sub: rest.join(" · "), year: car.year } : null;
}

type Group = NonNullable<ReturnType<typeof setOf>> & { have: number };

export async function findSets(cars: Car[], wished: WishIds): Promise<CarSet[]> {
  const groups = new Map<string, Group>();
  const owned: OwnedCounts = {};
  for (const car of cars) {
    if (car.status === "sold" || car.quantity < 1) continue;
    owned[ownedKey({ name: car.name, year: car.year, toyNumber: car.toy_number })] = car.quantity;
    const set = setOf(car);
    if (!set) continue;
    const key = [set.line.id, set.year, set.sub].join("|");
    const group = groups.get(key);
    if (group) group.have++;
    else groups.set(key, { ...set, have: 1 });
  }

  // Sets of the same line and year share one catalog page; the pages holding most of your cars go first
  const pages = new Map<string, Group[]>();
  for (const g of groups.values()) {
    const key = `${g.line.id}|${g.year}`;
    pages.set(key, [...(pages.get(key) ?? []), g]);
  }
  const count = (gs: Group[]) => gs.reduce((n, g) => n + g.have, 0);
  const queue = [...pages.values()].sort((a, b) => count(b) - count(a)).slice(0, PAGES);

  const found: CarSet[] = [];
  const read = async () => {
    for (let gs = queue.shift(); gs; gs = queue.shift()) {
      const list = await fetchLineYear(gs[0].line, gs[0].year).catch(() => []);
      for (const g of gs) {
        const set = build(list.filter((c) => c.series === g.sub), g, owned, wished);
        if (set && have(set) > 0) found.push(set);
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, read));

  // Closest to complete first, finished ones last
  const rank = (s: CarSet) => (have(s) === s.slots.length ? -1 : have(s) / s.slots.length);
  return found.sort((a, b) => rank(b) - rank(a) || b.year - a.year || a.title.localeCompare(b.title));
}

const have = (s: CarSet) => s.slots.filter((x) => x.owned).length;

function build(list: CatalogCar[], g: { line: { id: string; name: string }; sub: string; year: number }, owned: OwnedCounts, wished: WishIds): CarSet | null {
  // One slot per number in the set ("3/10"): recolours and Treasure Hunt versions fill the same slot
  const numbers = new Map<string, CatalogCar[]>();
  for (const c of list) {
    const key = c.seriesNumber ?? c.name;
    numbers.set(key, [...(numbers.get(key) ?? []), c]);
  }
  if (numbers.size < MIN || numbers.size > MAX) return null;

  const slots = [...numbers.entries()]
    .sort(([a], [b]) => (parseInt(a) || 0) - (parseInt(b) || 0))
    .map(([, versions]): SetSlot => {
      const mine = versions.find((c) => ownedCount(owned, c) > 0);
      const wanted = versions.find((c) => wishKey(catalogDefaults(c)) in wished);
      const c = mine ?? wanted ?? versions.find((v) => v.type === "mainline") ?? versions[0];
      const { name, series, year, type } = catalogDefaults(c);
      return { car: { name, series, year, type, photo_url: c.photo }, photo: c.thumb ?? c.photo, owned: !!mine, wishId: wanted ? wished[wishKey(catalogDefaults(wanted))] : null };
    });
  return { title: g.sub, line: g.line.id === "mainline" ? null : g.line.name, year: g.year, slots };
}
