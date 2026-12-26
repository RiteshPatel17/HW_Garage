// Match the text read off the FRONT of a card (car name under the blister, series name, "18/20")
// to catalog cars. OCR on packaging is messy ("VOLKSTAGE N JETTA"), so names are compared fuzzily.
import type { CatalogCar } from "./catalog-lines";

const words = (s: string) =>
  s
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[™®©'’]/g, "")
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);

// Packaging words that say nothing about which car it is
const NOISE = new Set(["HOT", "WHEELS", "MATTEL", "PREMIUM", "PERSONNALISE", "SERIES", "DC"]);
// Small words count a little, not nothing ("THE BAT")
const SMALL = new Set(["THE", "OF", "AND", "A"]);

function editDistance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

// How well one word of a name is found in the photo's words, 0..1
function wordScore(word: string, seen: string[]) {
  let best = 0;
  for (const s of seen) {
    if (s === word) return 1;
    // one or two misread letters in a long word: "VOLKSTAGEN"
    if (word.length >= 5 && s.length >= 4) best = Math.max(best, 1 - editDistance(word, s) / Math.max(word.length, s.length));
  }
  return best >= 0.75 ? best : 0;
}

// Share of a phrase found in the photo, weighted by word length (long words say more)
function phraseScore(phrase: string, seen: string[]) {
  const ws = words(phrase).filter((w) => !NOISE.has(w));
  if (!ws.length) return 0;
  let got = 0;
  let total = 0;
  for (const w of ws) {
    const weight = SMALL.has(w) ? 1 : Math.min(w.length, 8);
    total += weight;
    got += weight * wordScore(w, seen);
  }
  return got / total;
}

export type CardText = { seen: string[]; lines: string[]; fractions: Set<string> };

export function readCardText(text: string): CardText {
  const lines = text.split(/\n/);
  const seen = new Set<string>();
  for (const line of lines) {
    const ws = words(line);
    ws.forEach((w, i) => {
      seen.add(w);
      // OCR often splits a word: "VOLKSTAGE N" -> also try "VOLKSTAGEN"
      if (i > 0) seen.add(ws[i - 1] + w);
    });
  }
  const fractions = new Set([...text.matchAll(/(\d{1,3})\s*\/\s*(\d{1,3})/g)].map((m) => `${Number(m[1])}/${Number(m[2])}`));
  return { seen: [...seen], lines: lines.map((l) => words(l).join(" ")).filter(Boolean), fractions };
}

// A name cut off at the edge of the photo or the blister: "ACURA IN" for "ACURA INTEGRA SEDAN GSR",
// "THE B" for "THE BAT". Counts when a line ends with the start of the name.
function cutOff(name: string, lines: string[]) {
  const full = words(name).join(" ");
  let best = 0;
  for (const line of lines) {
    for (let n = full.length - 1; n >= Math.max(5, Math.ceil(full.length * 0.3)); n--) {
      if (line.endsWith(full.slice(0, n)) && (line.length === n || line[line.length - n - 1] === " ")) {
        best = Math.max(best, 0.6 + (0.3 * n) / full.length);
        break;
      }
    }
  }
  return best;
}

const fraction = (s: string | null) => {
  const m = s?.match(/(\d{1,3})\s*\/\s*(\d{1,3})/);
  return m ? `${Number(m[1])}/${Number(m[2])}` : null;
};

// A 2-pack matches on either of its cars
const namesOf = (c: CatalogCar) => [c.name, ...(c.pair?.map((p) => p.name) ?? [])];

// Best matches first. A name match counts most; series name, series number and collector number help.
export function matchCard(card: CardText, cars: CatalogCar[], limit = 6): CatalogCar[] {
  const scored: [CatalogCar, number][] = [];
  for (const c of cars) {
    const name = Math.max(...namesOf(c).map((n) => Math.max(phraseScore(n, card.seen), cutOff(n, card.lines))));
    const series = c.series || c.line ? phraseScore(`${c.series ?? ""} ${c.line ?? ""}`, card.seen) : 0;
    const sn = fraction(c.seriesNumber);
    const cn = fraction(c.collectorNumber);
    const numbers = (sn && card.fractions.has(sn) ? 1 : 0) + (cn && card.fractions.has(cn) ? 1.5 : 0);
    const score = name * 10 + series * 2 + numbers * 2.5;
    // Need a decent name match, or a series name and number that agree
    if (name >= 0.55 || (series >= 0.6 && numbers > 0)) scored.push([c, score]);
  }
  scored.sort((a, b) => b[1] - a[1]);
  if (!scored.length) return [];
  // Drop the long tail well behind the best match
  const top = scored[0][1];
  return scored.filter(([, s]) => s >= top * 0.6).slice(0, limit).map(([c]) => c);
}

// ---- Matching what the card reader (Claude) read: clean name, series, numbers, year, colour ----

type ReadCar = {
  name: string;
  line: string | null;
  series: string | null;
  seriesNumber: string | null;
  collectorNumber: string | null;
  year: number | null;
  colour: string | null;
};

// How alike two names are, 0..1, both ways round (extra words on either side lower it)
export function nameLikeness(a: string, b: string) {
  return (phraseScore(a, words(b)) + phraseScore(b, words(a))) / 2;
}

// Agreeing numbers count a lot; a clearly different number counts against
function numberScore(read: string | null, car: string | null, hit: number, miss: number) {
  const r = fraction(read);
  const c = fraction(car);
  if (!r || !c) return 0;
  return r === c ? hit : -miss;
}

function readScore(read: ReadCar, c: CatalogCar) {
  const name = Math.max(...namesOf(c).map((n) => nameLikeness(read.name, n)));
  if (name < 0.7) return null;
  let score = name * 10;
  score += numberScore(read.collectorNumber, c.collectorNumber, 5, 3);
  score += numberScore(read.seriesNumber, c.seriesNumber, 4, 2);
  const readSeries = [read.line, read.series].filter(Boolean).join(" ");
  const carSeries = [c.line, c.series].filter(Boolean).join(" ");
  if (readSeries && carSeries) score += 3 * phraseScore(readSeries, words(carSeries));
  if (read.year) score += read.year === c.year ? 2 : Math.abs(read.year - c.year) === 1 ? 0 : -2;
  if (read.colour && c.colour) score += phraseScore(read.colour, words(c.colour));
  return { score, name, numbers: numberScore(read.collectorNumber, c.collectorNumber, 1, 0) + numberScore(read.seriesNumber, c.seriesNumber, 1, 0) };
}

// The catalog release(s) for one car read off a card. `sure` when one release clearly wins:
// the name agrees and a printed number matches, well ahead of the next best.
export function matchRead(read: ReadCar, cars: CatalogCar[], limit = 6): { cars: CatalogCar[]; sure: boolean } {
  const scored = cars
    .flatMap((c) => {
      const s = readScore(read, c);
      return s ? [{ c, ...s }] : [];
    })
    .sort((a, b) => b.score - a.score);
  if (!scored.length) return { cars: [], sure: false };
  const [top, next] = scored;
  const sure = top.name >= 0.9 && top.numbers > 0 && (!next || top.score - next.score >= 3);
  if (sure) return { cars: [top.c], sure };
  return { cars: scored.filter((s) => s.score >= top.score - 4).slice(0, limit).map((s) => s.c), sure };
}

// One release listed on a car's own wiki page (its versions table)
export type CastingVersion = { year: number; series: string; colour: string | null; toyNumber: string; collectorNumber: string | null };

// The releases on the car's page that fit what's printed on the card, best first. `sure` when one
// clearly wins on a printed number (series "18/20" or collector "123/250").
export function matchVersions(read: ReadCar, versions: CastingVersion[]): { versions: CastingVersion[]; sure: boolean } {
  const readSeries = [read.line, read.series].filter(Boolean).join(" ");
  const scored = versions
    .map((v) => {
      const inSeries = fraction(v.series);
      let numbers = 0;
      let score = 0;
      const sn = fraction(read.seriesNumber);
      if (sn && inSeries) score += sn === inSeries ? (numbers++, 5) : -3;
      const cn = fraction(read.collectorNumber);
      const vcn = fraction(v.collectorNumber) ?? (/\d+\/\d+/.test(v.series) && read.collectorNumber ? inSeries : null);
      if (cn && vcn) score += cn === vcn ? (numbers++, 5) : -3;
      const seriesLike = readSeries ? phraseScore(readSeries, words(v.series)) : 0;
      score += 4 * seriesLike;
      if (read.year) score += read.year === v.year ? 3 : Math.abs(read.year - v.year) === 1 ? 0 : -3;
      if (read.colour && v.colour) score += 1.5 * phraseScore(read.colour, words(v.colour));
      return { v, score, numbers, seriesLike };
    })
    .sort((a, b) => b.score - a.score || b.v.year - a.v.year);
  if (!scored.length) return { versions: [], sure: false };
  const top = scored[0];
  const close = scored.filter((s) => s.score >= top.score - 2);
  // One release clearly ahead, backed by a printed number or the exact series name
  const sure = scored.length === 1 || (close.length === 1 && (top.numbers > 0 || top.seriesLike >= 0.9));
  return { versions: close.slice(0, 4).map((s) => s.v), sure };
}
