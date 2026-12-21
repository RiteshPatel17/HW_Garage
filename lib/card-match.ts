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

// Best matches first. A name match counts most; series name, series number and collector number help.
export function matchCard(card: CardText, cars: CatalogCar[], limit = 6): CatalogCar[] {
  const scored: [CatalogCar, number][] = [];
  for (const c of cars) {
    const name = Math.max(phraseScore(c.name, card.seen), cutOff(c.name, card.lines));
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
