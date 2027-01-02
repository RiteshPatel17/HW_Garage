// The sample garage visitors see before signing up. Real 2026 releases; the owner and prices are made up.
import { toCaseLetter, type Car, type WishlistItem } from "./cars";
import type { CarFilters } from "./data";
import type { CarSet } from "./sets";
import type { Requests } from "./requests";
import type { Trade, TradeCar, WishMatches } from "./trades";

const wiki = (path: string) => `https://static.wikia.nocookie.net/hotwheels/images/${path}/revision/latest/scale-to-width-down/600`;
const id = (n: number) => `00000000-0000-4000-8000-0000000d00${String(n).padStart(2, "0")}`;

const MONTHS = ["12", "12", "12", "11", "10", "10", "08", "07", "05"]; // when car n was added in 2026

const car = (n: number, name: string, series: string, toy: string, photo: string, more: Partial<Car> = {}): Car => ({
  id: id(n),
  name,
  series,
  year: 2026,
  toy_number: toy,
  case_letter: null,
  colour: null,
  type: "other",
  condition: "carded",
  quantity: 1,
  purchase_price: 5,
  notes: null,
  photo_url: wiki(photo),
  image_source: "wiki",
  wiki_url: null,
  status: "in_collection",
  asking_price: null,
  sold_price: null,
  sold_at: null,
  created_at: `2026-${MONTHS[n] ?? "12"}-${20 - Math.min(n, 9)}T12:00:00Z`,
  updated_at: "2026-12-19T12:00:00Z",
  ...more,
});

const VINTAGE = "Silver Series · Vintage Club · Mix 3";
const aston = car(1, "Aston Martin 1963 DB5", VINTAGE, "JKY21", "7/7b/JKY21.jpg");
const civic = car(3, "'73 Honda Civic Custom", VINTAGE, "JKY23", "1/1f/JKY23.jpg", { status: "for_trade" });
const mercedes = car(5, "Mercedes-Benz 300 SL", VINTAGE, "JKY25", "9/9c/JKY25.jpg");
const countach = car(20, "Lamborghini Countach LP 5000 QV", VINTAGE, "JKY20", "1/16/Silver_Series_2026_Vintage_Club_Mix_3_Lamborghini_Countach_LP_5000_QV_Indonesia_JKY20.jpg");
const corvette = car(19, "'69 COPO Corvette", VINTAGE, "JKY22", "5/50/JKY22.jpg");

const CARS: Car[] = [
  aston,
  car(2, "Drift-Ender", "HW Drift", "JJM15", "e/e2/STH_Drift-Ender.jpg", { type: "super_treasure_hunt", purchase_price: 2, status: "for_sale", asking_price: 45 }),
  civic,
  car(4, "Porsche 911 Carrera T", "Factory Fresh", "JJH33", "9/94/Porsche911CarreraT.jpg", { type: "mainline", purchase_price: 2, quantity: 3 }),
  mercedes,
  car(6, "Nissan Skyline 2000GT-R LBWK", "Car Culture · Japan Historics 5", "JKF11", "c/cf/1973NissanGT-R.jpg", { type: "premium", purchase_price: 8 }),
  car(7, "2018 Honda Civic Type R", "Nightspeed", "JJH88", "6/6a/2018FK8.jpg", { type: "mainline", purchase_price: 2, quantity: 2 }),
  car(8, "Porsche 914 Safari", "Car Culture · Thrill Climbers", "JKF22", "d/df/Rothmans914.jpg", { type: "premium", purchase_price: 8 }),
];

export function demoCars(f: CarFilters = {}): Car[] {
  const q = f.q?.trim().toLowerCase();
  return CARS.filter(
    (c) =>
      (!q || [c.name, c.series, c.toy_number].join(" ").toLowerCase().includes(q)) &&
      (!f.status || c.status === f.status) &&
      (!f.type || c.type === f.type) &&
      (!f.year || String(c.year) === f.year) &&
      (!f.case || c.case_letter === toCaseLetter(f.case)),
  );
}

const wish = (n: number, name: string, series: string, more: Partial<WishlistItem> = {}): WishlistItem => ({
  id: id(n),
  name,
  series,
  year: 2026,
  type: "other",
  priority: "medium",
  found: false,
  notes: null,
  created_at: "2026-12-10T12:00:00Z",
  ...more,
});

export const DEMO_WISHLIST: WishlistItem[] = [
  wish(40, corvette.name, VINTAGE, { priority: "high", photo_url: corvette.photo_url }),
  wish(41, "Ferrari F40 Competizione", "Ferrari", { type: "super_treasure_hunt", priority: "high", photo_url: wiki("6/66/FerrariF40Competizione.jpg") }),
  wish(42, "Datsun 510 Wagon", "Car Culture · Japan Historics 5", { type: "premium", priority: "low", photo_url: wiki("8/8f/HWB13-71DatsunBluebird510Wagon-SeaFoamGreen.jpg") }),
  wish(43, mercedes.name, VINTAGE, { found: true, photo_url: mercedes.photo_url }),
];

export const DEMO_SET: CarSet = {
  title: "Vintage Club · Mix 3",
  line: "Silver Series",
  year: 2026,
  slots: [countach, aston, corvette, civic, mercedes].map((c) => ({
    car: { name: c.name, series: c.series, year: c.year, type: c.type, photo_url: c.photo_url },
    photo: c.photo_url,
    owned: CARS.includes(c),
    wishId: DEMO_WISHLIST.find((w) => w.name === c.name)?.id ?? null,
  })),
};

const side = ({ id, name, series, year, case_letter, type, condition, photo_url }: Car): TradeCar => ({
  id,
  name,
  series,
  year,
  case_letter,
  type,
  condition,
  photo_url,
});

const SAM = { username: "sample_sam", avatar: "coupe.orange", avatarUrl: null };
export const DEMO_WISH_MATCHES: WishMatches = { [id(40)]: [{ car: id(19), other: SAM }] };

export const DEMO_TRADES: Trade[] = [
  {
    id: id(60),
    mine: false,
    status: "pending",
    message: "I have two of these. Want to swap at the next car meet?",
    isCounter: false,
    updatedAt: "2026-12-20T12:00:00Z",
    iDone: false,
    theyDone: false,
    other: SAM,
    give: [side(civic)],
    get: [side(corvette)],
  },
];

export const DEMO_REQUESTS: Requests = {
  mine: [],
  friends: [
    {
      id: id(61),
      name: "Porsche 911 Carrera T",
      series: null,
      year: null,
      note: "Any colour!",
      from: SAM,
      matches: [id(4)],
      offered: null,
    },
  ],
};
