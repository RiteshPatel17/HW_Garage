// "Finish the set": the set you're closest to completing, and which cars it's missing
import { fetchLineYear } from "./catalog";
import { LINES, catalogDefaults, ownedCount, ownedKey, wishKey, type CatalogCar, type OwnedCounts, type WishIds } from "./catalog-lines";
import type { Car, CarType } from "./cars";

export type SetSlot = {
  car: { name: string; series: string | null; year: number | null; type: CarType }; // as it would go on the wishlist
  photo: string | null;
  owned: boolean;
  wishId: string | null;
};
export type CarSet = { title: string; line: string | null; year: number; slots: SetSlot[] };

const MAINLINE = ["mainline", "treasure_hunt", "super_treasure_hunt"];
const MIN = 3;
const MAX = 12; // bigger than this isn't a set to finish, and wouldn't fit on a phone
const TRIES = 3; // each try may read a catalog page

// Saved cars remember "Car Culture · Fast Wagons"; mainline cars just "HW Dirt"
function setOf(car: Car) {
  if (!car.series || !car.year || car.status === "sold") return null;
  if (MAINLINE.includes(car.type)) return { line: LINES[0], sub: car.series, year: car.year };
  const [lineName, ...rest] = car.series.split(" · ");
  const line = LINES.find((l) => l.name === lineName);
  return line && rest.length ? { line, sub: rest.join(" · "), year: car.year } : null;
}

export async function findSet(cars: Car[], wished: WishIds): Promise<CarSet | null> {
  const groups = new Map<string, NonNullable<ReturnType<typeof setOf>> & { have: number }>();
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

  // Cars arrive newest first, so equally full sets keep the one you added to last
  const candidates = [...groups.values()].sort((a, b) => b.have - a.have).slice(0, TRIES);
  const sets = await Promise.all(
    candidates.map(async (g) => {
      const list = await fetchLineYear(g.line, g.year).catch(() => []);
      return build(list.filter((c) => c.series === g.sub), g, owned, wished);
    }),
  );
  const full = (s: CarSet) => s.slots.filter((x) => x.owned).length / s.slots.length;
  const found = sets.filter((s) => s !== null && full(s) > 0) as CarSet[];
  const open = found.filter((s) => full(s) < 1).sort((a, b) => full(b) - full(a));
  return open[0] ?? found[0] ?? null;
}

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
      return { car: { name, series, year, type }, photo: c.thumb ?? c.photo, owned: !!mine, wishId: wanted ? wished[wishKey(catalogDefaults(wanted))] : null };
    });
  return { title: g.sub, line: g.line.id === "mainline" ? null : g.line.name, year: g.year, slots };
}
