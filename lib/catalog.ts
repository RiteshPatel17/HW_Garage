// Hot Wheels catalog lookup.
// - Cars, photos and toy numbers: Hot Wheels Fandom wiki ("List of <year> Hot Wheels", "<year> Car Culture", …)
// - Mainline case letters (A, B, C…): 164custom.com case pages, plus the wiki's "<year> Treasure Hunts Series"
// The browser calls /api/catalog/…; the server fetches, parses and caches for a day.

import type { CarType } from "./cars";
import { FIRST_YEAR, LINES, latestYear, pairPhotos, type CatalogCar, type CatalogLine } from "./catalog-lines";
import { textLines } from "./html";
import { matchCard, matchRead, matchVersions, nameLikeness, readCardText, type CastingVersion } from "./card-match";
import type { CardCar } from "./card-vision";

export { FIRST_YEAR, latestYear, type CatalogCar };

const WIKI = "https://hotwheels.fandom.com";
const IMAGE_HOST = "static.wikia.nocookie.net";

const text = textLines;

const cells = (row: string) => [...row.matchAll(/<t([hd])\b[^>]*>([\s\S]*?)(?=<t[hd]\b|<\/tr>|$)/gi)].map((m) => m[2]);
const rowspans = (row: string) => [...row.matchAll(/<t[hd]\b[^>]*>/gi)].map((m) => Number(m[0].match(/\browspan="?(\d+)/i)?.[1] ?? 1));

// Cars sold in one package share a toy number cell (rowspan) on the wiki: how many rows it covers
type Pack = { size: number };

// A table's rows with cells that span several rows filled in on each of them, so columns line up.
// spans: this row's column -> the multi-row cell it belongs to.
function* fullRows(rows: string[]) {
  const open = new Map<number, { html: string; left: number; pack: Pack }>();
  for (const row of rows) {
    const own = cells(row);
    const spans = rowspans(row);
    const c: string[] = [];
    const packs = new Map<number, Pack>();
    for (let i = 0; own.length || open.has(c.length); ) {
      const col = c.length;
      const held = open.get(col);
      if (held) {
        c.push(held.html);
        packs.set(col, held.pack);
        if (--held.left === 0) open.delete(col);
        continue;
      }
      if (i >= own.length) break;
      const size = spans[i] ?? 1;
      if (size > 1) {
        const pack = { size };
        open.set(col, { html: own[i], left: size - 1, pack });
        packs.set(col, pack);
      }
      c.push(own[i++]);
    }
    yield { c, spans: packs };
  }
}

// Columns differ by era ("Model Name" vs "Casting", "Series #" vs "Series Name / #"), so find them by header text
function columns(headers: string[]) {
  const h = headers.map((c) => text(c).join(" ").toLowerCase());
  const find = (test: (s: string) => boolean) => h.findIndex(test);
  return {
    toy: find((s) => s.startsWith("toy")),
    col: find((s) => s.startsWith("col")),
    name: find((s) => s.includes("model name") || s.includes("casting") || s === "name"),
    series: find((s) => s.startsWith("series") && !s.startsWith("series #")),
    seriesNumber: find((s) => s.startsWith("series #")),
    setNumber: find((s) => s.startsWith("set #")),
    // "Photo", or "Photo Loose" then "Photo Carded" on premium pages
    photos: h.flatMap((s, i) => (s.startsWith("photo") ? [i] : [])),
    caseLetter: find((s) => s.startsWith("case")),
    colour: find((s) => s === "color" || s === "colour" || s.startsWith("body color")),
    // Color Shifters list the colour in cold and in warm water
    cold: find((s) => s === "cold"),
    warm: find((s) => s === "warm"),
    detail: find((s) => ["theme", "film", "driver", "property"].includes(s)),
    labels: h,
  };
}

// Wiki image links look like .../images/a/ab/File.jpg/revision/latest?cb=...; ask the CDN for a resized copy
function sized(href: string) {
  return { thumb: `${href}/scale-to-width-down/160`, photo: `${href}/scale-to-width-down/600` };
}

// Not a photo of the car: the wiki's stand-in for missing photos, or a designer's sketch
export const isPlaceholderImage = (name: string) =>
  /image[_ ]?not[_ ]?available|no[_ ]?image|noimage|placeholder|sketch|drawing|blueprint/i.test(name);

// Best photo from the photo cells: a loose (landscape) photo first, else a carded (portrait) one.
// Placeholders don't count; cars left without any photo get their casting's photo later.
function images(...cellsToTry: (string | undefined)[]) {
  let card: string | null = null;
  for (const cell of cellsToTry) {
    for (const m of cell?.matchAll(/<a\b[^>]*href="(https:\/\/static\.wikia\.nocookie\.net\/[^"]+?\/revision\/latest)[^"]*"[^>]*>\s*(<img\b[^>]*>)/gi) ?? []) {
      const [, href, img] = m;
      if (new URL(href).host !== IMAGE_HOST || isPlaceholderImage(href)) continue;
      const w = Number(img.match(/\bwidth="(\d+)"/)?.[1]);
      const h = Number(img.match(/\bheight="(\d+)"/)?.[1]);
      if (w && h && h > w) {
        card ??= href;
        continue;
      }
      return { ...sized(href), photoSource: "release" as const };
    }
  }
  return card ? { ...sized(card), photoSource: "card" as const } : { thumb: null, photo: null, photoSource: null };
}

// Cars with no photo of their own, loose or carded (a carded one has the right colour): use the main photo of the casting's wiki page
// ("Geoterra", "Mod Rod"). One batched query per 50 cars; a failure just leaves them as they were.
async function fillModelPhotos(list: CatalogCar[]) {
  // 2-packs without a photo of the package: look up each car, then show the two together
  const packs = list.filter((c) => c.pair && c.photoSource !== "release");
  const cars = [...list.filter((c) => !c.pair), ...packs.flatMap((c) => c.pair!)];
  const titleOf = (c: CatalogCar) => (c.wikiUrl ? decodeURIComponent(c.wikiUrl.split("/wiki/")[1] ?? "").replace(/_/g, " ") : "");
  const need = cars.filter((c) => !c.photoSource && titleOf(c));
  const titles = [...new Set(need.map(titleOf))];
  const found = new Map<string, string>();
  try {
    for (let i = 0; i < titles.length; i += 50) {
      const url = new URL(`${WIKI}/api.php`);
      url.search = new URLSearchParams({
        action: "query",
        prop: "pageimages",
        piprop: "original",
        titles: titles.slice(i, i + 50).join("|"),
        redirects: "1",
        format: "json",
        formatversion: "2",
      }).toString();
      const data = (await get(url, "json")) as {
        query?: {
          normalized?: { from: string; to: string }[];
          redirects?: { from: string; to: string }[];
          pages?: { title: string; original?: { source: string; width: number; height: number } }[];
        };
      };
      const q = data.query ?? {};
      const resolve = (t: string) => {
        const n = q.normalized?.find((x) => x.from === t)?.to ?? t;
        return q.redirects?.find((x) => x.from === n)?.to ?? n;
      };
      for (const t of titles.slice(i, i + 50)) {
        const o = q.pages?.find((p) => p.title === resolve(t))?.original;
        const href = o?.source.match(/^(https:\/\/static\.wikia\.nocookie\.net\/[^?]+?\/revision\/latest)/)?.[1];
        // loose photos only (wider than tall), and never the placeholder
        if (href && o && o.width > o.height && !isPlaceholderImage(href)) found.set(t, href);
      }
    }
  } catch (e) {
    console.error("catalog model photos:", e);
  }
  for (const c of need) {
    const href = found.get(titleOf(c));
    if (href) Object.assign(c, sized(href), { photoSource: "model" });
  }
  for (const c of packs) {
    const [a, b] = c.pair!;
    c.thumb = pairPhotos(a.thumb, b.thumb);
    c.photo = pairPhotos(a.photo, b.photo);
    c.photoSource = [a, b].some((x) => x.photoSource === "model") ? "model" : (a.photoSource ?? b.photoSource);
  }
  return list;
}

function typeFrom(lines: string[]): CarType {
  const s = lines.join(" ").toLowerCase();
  if (s.includes("super treasure hunt")) return "super_treasure_hunt";
  if (s.includes("treasure hunt")) return "treasure_hunt";
  return "mainline";
}

const SKIP_SECTIONS = /^(contents|gallery|see also|references|notes)$/i;

// Every row of every wiki table that has a toy number column, with its columns located by header
// and the heading of the section the table sits in (premium lines name their sub-series that way)
const YEAR_HEADING = /^(19|20)\d\d$/;

// Table rows with the heading they sit under. Pages that run for several years (Neon Speeders)
// put each year under a "2024" heading: that is reported as yearHeading, not as the section.
function* wikiRows(html: string) {
  let section: string | null = null;
  let yearHeading: number | null = null;
  let yearLevel = 0;
  for (const m of html.matchAll(/<h([234])\b[^>]*>([\s\S]*?)<\/h\1>|<table[\s\S]*?<\/table>/gi)) {
    if (m[1]) {
      const level = Number(m[1]);
      const heading = text(m[2]).join(" ").replace(/\s*\[\s*(edit)?\s*\]\s*$/i, "").trim();
      if (yearHeading && level <= yearLevel) yearHeading = null; // left that year's part of the page
      if (YEAR_HEADING.test(heading)) {
        yearHeading = Number(heading);
        yearLevel = level;
        section = null;
      } else {
        section = heading && !SKIP_SECTIONS.test(heading) ? heading : null;
      }
      continue;
    }
    const rows = m[0].split(/<tr\b[^>]*>/i).slice(1);
    if (rows.length < 2) continue;
    const col = columns(cells(rows[0]));
    if (col.toy < 0) continue;
    for (const { c, spans } of fullRows(rows.slice(1))) yield { col, c, spans, section, yearHeading };
  }
}

// "Black → Purple" for Color Shifters (cold → warm), skipping N/A
const shiftColours = (cold: string | null, warm: string | null) =>
  [cold, warm].filter((v) => v && !/^n\/?a$/i.test(v)).join(" → ") || null;

const pickText = (c: string[], i: number) => (i >= 0 ? (text(c[i] ?? "")[0] ?? null) : null);

// Cars in page order. Mainline pages have a Series column and collector numbers;
// premium pages group cars under section headings ("Fast Wagons", "Mix 3") with a Series # column.
// pageYear: for a page covering several years (titled with its first year), keep only `year`'s cars
export function parseYearPage(html: string, year: number, line: CatalogLine = LINES[0], pageYear?: number): CatalogCar[] {
  const mainline = line.id === "mainline";
  const cars: CatalogCar[] = [];
  let first = null as { pack: Pack; car: CatalogCar } | null; // first car of a 2-pack, waiting for the second
  for (const { col, c, spans, section, yearHeading } of wikiRows(html)) {
    if (col.name < 0) continue; // not a car list
    if (pageYear !== undefined && (yearHeading ?? pageYear) !== year) continue;
    const name = text(c[col.name] ?? "")[0];
    if (!name) continue;
    const seriesLines = col.series >= 0 ? text(c[col.series] ?? "") : [];
    const link = c[col.name]?.match(/href="(\/wiki\/[^"#]+)"/)?.[1];
    const photoCols = col.photos.length ? col.photos : [c.length - 1];
    const pack = spans.get(col.toy);
    const toy = pickText(c, col.toy);
    const twoPack = pack?.size === 2 && !!toy && !!toToyNumber(toy);
    // In a 2-pack the photo cell shared by both rows shows the whole package, not this car
    const photoCells = photoCols.filter((i) => !(twoPack && spans.has(i))).map((i) => c[i]);
    const detail = pickText(c, col.detail);
    const label = col.labels[col.detail] ?? "";
    const car: CatalogCar = {
      name,
      line: mainline ? null : line.name,
      series: mainline ? (seriesLines[0] ?? null) : (section ?? seriesLines[0] ?? null),
      seriesNumber: mainline
        ? pickText(c, col.seriesNumber)
        : (pickText(c, col.seriesNumber) ?? pickText(c, col.col) ?? pickText(c, col.setNumber)),
      collectorNumber: mainline ? pickText(c, col.col) : null,
      toyNumber: toy,
      year,
      type: mainline ? typeFrom([...seriesLines, name]) : line.type,
      caseLetter: null,
      colour: pickText(c, col.colour) ?? shiftColours(pickText(c, col.cold), pickText(c, col.warm)),
      detail: detail && `${label.charAt(0).toUpperCase()}${label.slice(1)}: ${detail}`,
      ...images(...photoCells),
      wikiUrl: link ? WIKI + link : null,
      ...(pack && !twoPack && { inPack: true }),
    };
    if (!twoPack) {
      cars.push(car);
    } else if (first?.pack !== pack) {
      first = { pack, car };
    } else {
      const shot = images(...photoCols.filter((i) => spans.has(i)).map((i) => c[i]));
      const page = line.pages[0]?.replace("{y}", String(year)).replace(/ /g, "_");
      cars.push(twoPackOf(first.car, car, shot, page ? `${WIKI}/wiki/${encodeURIComponent(page)}` : null));
      first = null;
    }
  }
  return cars;
}

// One entry for a 2-pack: it's bought, owned and traded as one item with one toy number
function twoPackOf(a: CatalogCar, b: CatalogCar, shot: ReturnType<typeof images>, page: string | null): CatalogCar {
  return {
    ...a,
    name: a.name === b.name ? `2× ${a.name}` : `${a.name} & ${b.name}`,
    colour: [a.colour, b.colour].filter(Boolean).join(" / ") || null,
    // The photo of the package, else (see fillModelPhotos) the two cars' own photos together
    ...(shot.photo
      ? { ...shot, photoSource: "release" as const }
      : { thumb: pairPhotos(a.thumb, b.thumb), photo: pairPhotos(a.photo, b.photo), photoSource: null }),
    wikiUrl: page ?? a.wikiUrl,
    pair: [a, b],
  };
}

// Super Treasure Hunts, then Treasure Hunts, then everything else; each group in collector-number order
const RANK: Partial<Record<CarType, number>> = { super_treasure_hunt: 0, treasure_hunt: 1 };
export function sortCars(cars: CatalogCar[]) {
  const num = (c: CatalogCar) => {
    const n = parseInt(c.collectorNumber ?? "", 10);
    return Number.isFinite(n) ? n : Infinity;
  };
  return cars
    .map((c, i) => ({ c, i }))
    .sort((a, b) => (RANK[a.c.type] ?? 2) - (RANK[b.c.type] ?? 2) || num(a.c) - num(b.c) || a.i - b.i)
    .map(({ c }) => c);
}

const key = (toy: string) => toy.replace(/\s+/g, "").toUpperCase();
const isCase = (v: string | null | undefined): v is string => !!v && /^[A-Z]$/.test(v);

async function get(url: string | URL, accept: "json" | "text") {
  let res: Response;
  for (let attempt = 0; ; attempt++) {
    res = await fetch(url, {
      headers: { "User-Agent": "HotWheelsGarage/1.0 (personal collection app)" },
      next: { revalidate: 60 * 60 * 24 }, // these lists change slowly; refresh once a day
      signal: AbortSignal.timeout(15_000),
    });
    // Too many requests: wait as asked (at most a few seconds) and try again, twice
    if (res.status !== 429 || attempt === 2) break;
    const wait = Math.min(Number(res.headers.get("retry-after")) || 1 + attempt * 2, 5);
    await new Promise((r) => setTimeout(r, wait * 1000));
  }
  if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`);
  return accept === "json" ? res.json() : res.text();
}

async function wikiPage(page: string): Promise<string | null> {
  const url = new URL(`${WIKI}/api.php`);
  url.search = new URLSearchParams({
    action: "parse",
    page,
    prop: "text",
    format: "json",
    formatversion: "2",
    disablelimitreport: "1",
    redirects: "1",
  }).toString();
  const data = (await get(url, "json")) as { parse?: { text?: string }; error?: { code: string } };
  if (data.error?.code === "missingtitle") return null;
  if (!data.parse?.text) throw new Error(`wiki error ${data.error?.code ?? "unknown"}`);
  return data.parse.text;
}

// toy number -> case letter, from 164custom.com/hot-wheels/case-<letter>/<year>.html
async function casesFrom164(year: number) {
  const map = new Map<string, string>();
  const page = (l: string) => get(`https://164custom.com/hot-wheels/case-${l}/${year}.html`, "text") as Promise<string>;
  const first = await page("a");
  const letters = new Set([...first.matchAll(new RegExp(`/hot-wheels/case-([a-z])/${year}\\.html`, "g"))].map((m) => m[1]));
  letters.delete("a");
  const pages = [first, ...(await Promise.allSettled([...letters].map(page))).flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))];

  for (const html of pages) {
    for (const table of html.match(/<table[\s\S]*?<\/table>/gi) ?? []) {
      const rows = table.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];
      // cells() splits on opening tags: this site closes some <th> with </td>
      const head = cells(rows[0] ?? "").map((h) => text(h).join(" ").toLowerCase());
      const part = head.indexOf("part");
      const letter = head.indexOf("case");
      if (part < 0 || letter < 0) continue;
      for (const row of rows.slice(1)) {
        const td = cells(row).map((c) => text(c).join(" "));
        const toy = td[part];
        const l = td[letter]?.toUpperCase();
        if (toy && isCase(l)) map.set(key(toy), l);
      }
    }
  }
  return map;
}

// toy number -> case letter for Treasure Hunts / Super Treasure Hunts, from the wiki ("Case (Wave)" column)
async function casesFromWikiTH(year: number) {
  const map = new Map<string, string>();
  const html = await wikiPage(`${year} Treasure Hunts Series`);
  for (const { col, c } of html ? wikiRows(html) : []) {
    const toy = pickText(c, col.toy);
    const l = pickText(c, col.caseLetter)?.toUpperCase();
    if (toy && isCase(l)) map.set(key(toy), l);
  }
  return map;
}

// Which of these page titles exist on the wiki (one query per 50 titles, following renames and redirects)
async function existingTitles(titles: string[]) {
  const found = new Set<string>();
  for (let i = 0; i < titles.length; i += 50) {
    const url = new URL(`${WIKI}/api.php`);
    url.search = new URLSearchParams({
      action: "query",
      titles: titles.slice(i, i + 50).join("|"),
      redirects: "1",
      format: "json",
      formatversion: "2",
    }).toString();
    const data = (await get(url, "json")) as {
      query?: {
        normalized?: { from: string; to: string }[];
        redirects?: { from: string; to: string }[];
        pages?: { title: string; missing?: boolean }[];
      };
    };
    const q = data.query ?? {};
    const exists = new Set(q.pages?.filter((p) => !p.missing).map((p) => p.title));
    // follow the title the way MediaWiki did: normalized -> redirected -> page
    const resolve = (t: string) => {
      const n = q.normalized?.find((x) => x.from === t)?.to ?? t;
      return q.redirects?.find((x) => x.from === n)?.to ?? n;
    };
    for (const t of titles.slice(i, i + 50)) if (exists.has(resolve(t))) found.add(t);
  }
  return found;
}

// Years the wiki has a page for, for one line (one batched query per 50 titles)
export async function availableYears(line: CatalogLine): Promise<number[]> {
  const years = Array.from({ length: latestYear() - line.since + 1 }, (_, i) => latestYear() - i);
  if (line.id === "mainline") return years;
  if (line.index) {
    const found = await subSeriesYears(line.index, line.since);
    return years.filter((y) => found.has(y));
  }
  const titleYear = new Map(years.flatMap((y) => line.pages.map((p) => [p.replace("{y}", String(y)), y] as const)));
  const titles = [...titleYear.keys()];
  const found = new Set<number>();

  const exists = await existingTitles(titles);
  for (const t of titles) if (exists.has(t)) found.add(titleYear.get(t)!);
  return years.filter((y) => found.has(y));
}

// One year of a non-mainline line: the first of its page titles that exists
// photos: false skips looking up the casting photo for cars that have none (faster, for matching)
export async function fetchLineYear(line: CatalogLine, year: number, photos = true): Promise<CatalogCar[]> {
  const fill = (cars: CatalogCar[]) => (photos ? fillModelPhotos(cars) : cars);
  if (line.id === "mainline") return fetchYear(year, photos);
  if (line.index) return fill(await fetchSubSeriesYear(line, year));
  for (const page of line.pages) {
    const html = await wikiPage(page.replace("{y}", String(year)));
    if (html) return fill(parseYearPage(html, year, line));
  }
  return [];
}

export async function fetchYear(year: number, photos = true): Promise<CatalogCar[]> {
  // Case letters are a bonus: if either source fails, the cars still load
  const [html, ...caseMaps] = await Promise.all([
    wikiPage(`List of ${year} Hot Wheels`),
    casesFrom164(year).catch((e) => (console.error("catalog cases (164custom):", year, e), new Map<string, string>())),
    casesFromWikiTH(year).catch((e) => (console.error("catalog cases (wiki TH):", year, e), new Map<string, string>())),
  ]);
  if (!html) return [];
  const cars = parseYearPage(html, year);
  for (const car of cars) {
    const toy = car.toyNumber && key(car.toyNumber);
    car.caseLetter = (toy && caseMaps.map((m) => m.get(toy)).find(Boolean)) || null;
  }
  return sortCars(photos ? await fillModelPhotos(cars) : cars);
}

// The photo of the exact release with this toy number, or null
export async function findReleasePhoto(code: string, name: string): Promise<string | null> {
  const cars = await findByToyNumber(code);
  const same = cars.find((c) => c.name.toLowerCase() === name.toLowerCase());
  return (same ?? cars[0])?.photo ?? null;
}

// A loose photo for a car typed in by hand: the main photo of the best-matching wiki page
export async function findModelPhoto(name: string): Promise<string | null> {
  const url = new URL(`${WIKI}/api.php`);
  url.search = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: name,
    gsrnamespace: "0",
    gsrlimit: "5",
    prop: "pageimages",
    piprop: "original",
    format: "json",
    formatversion: "2",
  }).toString();
  const data = (await get(url, "json")) as {
    query?: { pages?: { index: number; title: string; original?: { source: string; width: number; height: number } }[] };
  };
  const pages = [...(data.query?.pages ?? [])].sort((a, b) => a.index - b.index);
  // The search also finds pages that only mention a word: at least half the words must be in the title
  const words = name.toLowerCase().match(/[\p{L}\d]{2,}/gu) ?? [];
  for (const p of pages) {
    const title: string[] = p.title.toLowerCase().match(/[\p{L}\d]{2,}/gu) ?? [];
    if (words.filter((w) => title.includes(w)).length * 2 < words.length) continue;
    const o = p.original;
    const href = o?.source.match(/^(https:\/\/static\.wikia\.nocookie\.net\/[^?]+?\/revision\/latest)/)?.[1];
    if (href && o && o.width > o.height && !isPlaceholderImage(href)) return sized(href).photo;
  }
  return null;
}

// Case letters for one mainline year, looked up by toy number and by name (lists are cached for a day)
export async function caseLettersFor(year: number) {
  const byToy = new Map<string, string>();
  const byName = new Map<string, string>();
  for (const car of await fetchYear(year)) {
    if (!car.caseLetter) continue;
    if (car.toyNumber) byToy.set(key(car.toyNumber), car.caseLetter);
    byName.set(car.name.toLowerCase(), car.caseLetter);
  }
  return { byToy, byName, key };
}

// Sub-series pages linked from a line's index pages: "Pantone Series (2026)" -> { title, name: "Pantone", year: 2026 }.
// Index pages only link some years of a recurring set (Batman, Halloween…), so every set found is also
// looked up in the other years since `since`.
async function subSeries(index: readonly string[], since: number) {
  const pages = await Promise.all(index.map((p) => wikiPage(p).catch((e) => (console.error("catalog index:", p, e), null))));
  const seen = new Map<string, { title: string; name: string; year: number; ongoing: boolean }>();
  for (const html of pages) {
    // Links above "Past segments" are series still running: their page may carry later years too
    const past = html?.search(/<h\d[^>]*>[\s\S]{0,200}?Past segments/i) ?? -1;
    for (const m of html?.matchAll(/href="\/wiki\/([^"#?]+)"/g) ?? []) {
      const ongoing = past < 0 ? false : (m.index ?? 0) < past;
    let title: string;
    try {
      title = decodeURIComponent(m[1]).replace(/_/g, " ");
    } catch {
      continue;
    }
    const y = title.match(/^(.+?) \((\d{4})\)$/);
    // Index pages also link single castings ("Nissan Z (2006)"): keep only series pages
    if (!y || seen.has(title) || !/Series|Hot Ones/.test(y[1])) continue;
    const name = y[1].replace(/ Series$/, "").replace(/^Hot Wheels (?=\S)/, "HW ");
    seen.set(title, { title, name, year: Number(y[2]), ongoing });
    }
  }

  const bases = new Map([...seen.values()].map((s) => [s.title.replace(/ \(\d{4}\)$/, ""), s.name]));
  const guesses: { title: string; name: string; year: number }[] = [];
  for (const [base, name] of bases) {
    for (let year = since; year <= latestYear(); year++) {
      const title = `${base} (${year})`;
      if (!seen.has(title)) guesses.push({ title, name, year });
    }
  }
  const exists = await existingTitles(guesses.map((g) => g.title)).catch(
    (e) => (console.error("catalog sub-series years:", e), new Set<string>()),
  );
  for (const g of guesses) if (exists.has(g.title)) seen.set(g.title, { ...g, ongoing: false });
  return [...seen.values()];
}

// Years covered by a running series' page, from its year headings (pages are cached for a day)
async function pageYears(title: string, firstYear: number) {
  const html = await wikiPage(title).catch(() => null);
  const years = new Set([firstYear]);
  for (const m of html?.matchAll(/<h[234]\b[^>]*>([\s\S]*?)<\/h[234]>/gi) ?? []) {
    const h = text(m[1]).join(" ").replace(/\s*\[\s*(edit)?\s*\]\s*$/i, "").trim();
    if (YEAR_HEADING.test(h)) years.add(Number(h));
  }
  return [...years];
}

async function subSeriesYears(index: readonly string[], since: number) {
  const all = await subSeries(index, since);
  const years = new Set(all.map((s) => s.year));
  for (const ys of await Promise.all(all.filter((s) => s.ongoing).map((s) => pageYears(s.title, s.year)))) {
    ys.forEach((y) => years.add(y));
  }
  return years;
}

// Every car of one year's sub-series, each labelled with its sub-series ("Pantone · Mix 1")
async function fetchSubSeriesYear(line: CatalogLine, year: number) {
  const pages = (await subSeries(line.index ?? [], line.since)).filter((s) => s.year === year || (s.ongoing && s.year < year));
  const lists = await Promise.all(
    pages.map(async (s) => {
      const html = await wikiPage(s.title).catch((e) => (console.error("catalog sub-series:", s.title, e), null));
      return (html ? parseYearPage(html, year, line, s.year) : []).map((car) => {
        const mix = car.series && !/^(vehicles?|cars?|models?|releases?|versions?)$/i.test(car.series) ? car.series : null;
        return { ...car, series: [s.name, mix].filter(Boolean).join(" · ") };
      });
    }),
  );
  return lists.flat();
}

// A toy number as printed on the card ("HRW33-4B10" -> "HRW33"), or null if it doesn't look like one
export function toToyNumber(raw: string) {
  const m = raw.toUpperCase().match(/\b([A-Z]{3}\d{2})(?:\b|-)/) ?? raw.toUpperCase().replace(/\s+/g, "").match(/^([A-Z]{3}\d{2})$/);
  return m ? m[1] : null;
}

// Find the release(s) with this toy number in any year or line: the wiki search says which list pages
// mention it, and those lists (already cached for the catalog) give the full car.
// Which catalog list each wiki search hit is: [line, year]
function listsForTitles(titles: string[]): [CatalogLine, number][] {
  const silver = (LINES as readonly CatalogLine[]).find((l) => l.index);
  const lists: [CatalogLine, number][] = [];
  for (const title of titles) {
    const mainline = title.match(/^List of (\d{4}) Hot Wheels$/);
    if (mainline) {
      lists.push([LINES[0], Number(mainline[1])]);
      continue;
    }
    const line = LINES.find((l) => l.pages.some((p) => new RegExp(`^${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace("\\{y\\}", "(\\d{4})")}$`).test(title)));
    const y = title.match(/(\d{4})/);
    if (line && y) {
      lists.push([line, Number(y[1])]);
      continue;
    }
    const series = title.match(/^(.+?(?:Series|Hot Ones)) \((\d{4})\)$/);
    if (silver && series) {
      // A running series' page may hold later years too
      for (let year = Number(series[2]); year <= latestYear(); year++) lists.push([silver, year]);
    }
  }

  return lists;
}

async function wikiSearch(query: string, limit = 10): Promise<string[]> {
  const url = new URL(`${WIKI}/api.php`);
  url.search = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: query,
    srwhat: "text",
    srlimit: String(limit),
    format: "json",
    formatversion: "2",
  }).toString();
  const data = (await get(url, "json")) as { query?: { search?: { title: string }[] } };
  return data.query?.search?.map((r) => r.title) ?? [];
}

// Run tasks a few at a time (the wiki rate-limits bursts)
async function inBatches<T, R>(items: T[], size: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(run))));
  return out;
}

// Cars matching the text read off the FRONT of a card (name under the blister, series, "18/20").
// Looks through every line for the last few years, plus any older list the wiki search points to.
export async function findByCardText(text: string): Promise<CatalogCar[]> {
  const card = readCardText(text);
  const lists: [CatalogLine, number][] = [];
  for (let year = latestYear(); year >= latestYear() - 3; year--)
    for (const line of LINES as readonly CatalogLine[]) if (year >= line.since) lists.push([line, year]);

  // The clearest lines of text (real words, not logo noise) as wiki searches, for older cards
  const phrases = text
    .split("\n")
    .map((l) => l.replace(/[^A-Za-z0-9&' ]+/g, " ").replace(/\s+/g, " ").trim())
    .filter((l) => (l.match(/[A-Za-z]{3,}/g) ?? []).length >= 2)
    .sort((a, b) => b.length - a.length)
    .slice(0, 3);
  const searched = await Promise.all(phrases.map((p) => wikiSearch(p, 5).catch(() => [])));
  lists.push(...listsForTitles(searched.flat()).slice(0, 6));

  const seen = new Set<string>();
  const unique = lists.filter(([l, y]) => !seen.has(`${l.id}:${y}`) && seen.add(`${l.id}:${y}`));
  const cars = (await inBatches(unique, 4, ([l, y]) => fetchLineYear(l, y, false).catch(() => []))).flat();
  return fillModelPhotos(matchCard(card, cars));
}

// Every release in a car's own wiki page (its versions table): year, series and number, colour, toy number
async function castingVersions(title: string): Promise<CastingVersion[]> {
  const html = await wikiPage(title);
  if (!html) return [];
  const out: CastingVersion[] = [];
  for (const { col, c } of wikiRows(html)) {
    const yearCol = col.labels.indexOf("year");
    const year = Number(pickText(c, yearCol));
    const toyNumber = toToyNumber(pickText(c, col.toy) ?? "");
    if (yearCol < 0 || !year || !toyNumber) continue;
    out.push({
      year,
      series: col.series >= 0 ? text(c[col.series] ?? "").join(" ") : "",
      colour: pickText(c, col.colour),
      toyNumber,
      collectorNumber: pickText(c, col.col),
    });
  }
  return out;
}

// The exact release of one car the card reader saw: find the car's own wiki page, pick the release whose
// series, number, year and colour fit the card, and look that release up by its toy number.
async function findReadCar(car: CardCar): Promise<{ cars: CatalogCar[]; sure: boolean }> {
  const titles = await wikiSearch(`"${car.name}"`, 10).catch(() => [] as string[]);
  const casting = titles
    .map((t) => ({ t, like: nameLikeness(car.name, t) }))
    .filter((x) => x.like >= 0.85)
    .sort((a, b) => b.like - a.like)[0]?.t;
  if (casting) {
    const versions = await castingVersions(casting).catch(() => []);
    const picked = matchVersions(car, versions);
    const found = (await inBatches(picked.versions, 2, (v) => findByToyNumber(v.toyNumber).catch(() => []))).flat();
    if (found.length) return { cars: found, sure: picked.sure && found.length === 1 };
  }

  // No page or no toy numbers on it: compare against the catalog lists the search points to, plus the
  // mainline (and any named line) for the printed year or the last two years
  const lists: [CatalogLine, number][] = listsForTitles(titles).slice(0, 10);
  const named = car.line ? (LINES as readonly CatalogLine[]).find((l) => l.name.toLowerCase() === car.line!.toLowerCase()) : undefined;
  for (const year of car.year ? [car.year, car.year + 1] : [latestYear(), latestYear() - 1]) {
    if (year > latestYear()) continue;
    for (const line of named && named !== LINES[0] ? [LINES[0], named] : [LINES[0]]) if (year >= line.since) lists.push([line, year]);
  }
  const tried = new Set<string>();
  const unique = lists.filter(([l, y]) => !tried.has(`${l.id}:${y}`) && tried.add(`${l.id}:${y}`));
  const cars = (await inBatches(unique, 4, ([l, y]) => fetchLineYear(l, y, false).catch(() => []))).flat();
  return matchRead(car, cars);
}

// The exact release(s) for the car(s) the card reader saw (several in a multipack)
export async function findByCardRead(read: CardCar[]): Promise<{ cars: CatalogCar[]; sure: boolean }> {
  const results = await inBatches(read.slice(0, 5), 2, findReadCar);
  const seen = new Set<string>();
  const cars = results
    .flatMap((r) => r.cars)
    .filter((c) => {
      const k = `${c.toyNumber}|${c.name}|${c.year}|${c.line}|${c.series}|${c.seriesNumber}`;
      return !seen.has(k) && seen.add(k);
    });
  return { cars: await fillModelPhotos(cars), sure: results.length > 0 && results.every((r) => r.sure) };
}

export async function findByToyNumber(code: string): Promise<CatalogCar[]> {
  const titles = await wikiSearch(code);
  const lists = listsForTitles(titles);

  const want = key(code);
  const tried = new Set<string>();
  for (const [line, year] of lists) {
    if (tried.has(`${line.id}:${year}`)) continue;
    tried.add(`${line.id}:${year}`);
    const cars = await fetchLineYear(line, year).catch(() => []);
    const hits = cars.filter((c) => c.toyNumber && key(c.toyNumber) === want);
    if (hits.length) return hits;
  }
  return [];
}
