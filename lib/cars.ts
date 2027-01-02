// Shared types, labels and helpers for cars and the wishlist (match supabase/schema.sql)

export const CAR_TYPES = [
  "mainline",
  "treasure_hunt",
  "super_treasure_hunt",
  "premium",
  "rlc",
  "other",
] as const;
export const CONDITIONS = ["carded", "loose", "damaged_card"] as const;
export const STATUSES = ["in_collection", "for_trade", "for_sale", "sold"] as const;
export const PRIORITIES = ["low", "medium", "high"] as const;

export type CarType = (typeof CAR_TYPES)[number];
export type Condition = (typeof CONDITIONS)[number];
export type Status = (typeof STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];

export type Car = {
  id: string;
  name: string;
  series: string | null;
  year: number | null;
  toy_number: string | null;
  case_letter: string | null; // mainline case (A, B, C…), when known
  colour: string | null;
  type: CarType;
  condition: Condition;
  quantity: number;
  purchase_price: number | null;
  notes: string | null;
  photo_url: string | null;
  image_source: "upload" | "wiki" | "none";
  wiki_url: string | null;
  status: Status;
  asking_price: number | null;
  sold_price: number | null;
  sold_at: string | null;
  created_at: string;
  updated_at: string;
};

export type WishlistItem = {
  id: string;
  name: string;
  series: string | null;
  year: number | null;
  type: CarType;
  priority: Priority;
  found: boolean;
  notes: string | null;
  photo_url?: string | null; // null: not looked up yet, "": the wiki has none, missing: migration 015 not run
  created_at: string;
};

export const TYPE_LABEL: Record<CarType, string> = {
  mainline: "Mainline",
  treasure_hunt: "TH",
  super_treasure_hunt: "STH",
  premium: "Premium",
  rlc: "RLC",
  other: "Other",
};

export const CONDITION_LABEL: Record<Condition, string> = {
  carded: "Carded",
  loose: "Loose",
  damaged_card: "Damaged card",
};

export const STATUS_LABEL: Record<Status, string> = {
  in_collection: "In collection",
  for_trade: "For trade",
  for_sale: "For sale",
  sold: "Sold",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

// Currencies a user can pick on the Profile page (saved per user in profiles.currency).
// Prices are stored as plain numbers: switching currency changes the label, it doesn't convert.
export const CURRENCIES = [
  ["USD", "US dollar"],
  ["CAD", "Canadian dollar"],
  ["INR", "Indian rupee"],
  ["EUR", "Euro"],
  ["GBP", "British pound"],
  ["AUD", "Australian dollar"],
  ["NZD", "New Zealand dollar"],
  ["JPY", "Japanese yen"],
  ["CNY", "Chinese yuan"],
  ["HKD", "Hong Kong dollar"],
  ["SGD", "Singapore dollar"],
  ["MYR", "Malaysian ringgit"],
  ["IDR", "Indonesian rupiah"],
  ["PHP", "Philippine peso"],
  ["THB", "Thai baht"],
  ["KRW", "South Korean won"],
  ["PKR", "Pakistani rupee"],
  ["BDT", "Bangladeshi taka"],
  ["LKR", "Sri Lankan rupee"],
  ["NPR", "Nepalese rupee"],
  ["AED", "UAE dirham"],
  ["SAR", "Saudi riyal"],
  ["ZAR", "South African rand"],
  ["BRL", "Brazilian real"],
  ["MXN", "Mexican peso"],
  ["CHF", "Swiss franc"],
  ["SEK", "Swedish krona"],
  ["NOK", "Norwegian krone"],
  ["DKK", "Danish krone"],
  ["PLN", "Polish zloty"],
  ["TRY", "Turkish lira"],
] as const;

export type Currency = (typeof CURRENCIES)[number][0];
export const DEFAULT_CURRENCY: Currency = "USD";
export const isCurrency = (v: unknown): v is Currency => CURRENCIES.some(([code]) => code === v);

// Fixed locales so the server and the browser print the same text (rupees get lakh grouping)
const formatters = new Map<string, Intl.NumberFormat>();
function formatter(currency: Currency) {
  let f = formatters.get(currency);
  if (!f) {
    f = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency });
    formatters.set(currency, f);
  }
  return f;
}

export function formatMoney(value: number | null | undefined, currency: Currency = DEFAULT_CURRENCY) {
  return value == null ? "—" : formatter(currency).format(Number(value));
}

export function subtitle(c: { series: string | null; year: number | null; case_letter?: string | null }) {
  return [c.series, c.year, c.case_letter && `Case ${c.case_letter}`].filter(Boolean).join(" · ");
}

// Row ids are Postgres UUIDs; checking the shape first avoids a pointless database error
export const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

// A case letter as stored: one capital letter, or null
export const toCaseLetter = (v: unknown) => {
  const l = typeof v === "string" ? v.trim().toUpperCase() : "";
  return /^[A-Z]$/.test(l) ? l : null;
};
