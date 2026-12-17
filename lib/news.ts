// Hot Wheels news from public RSS feeds, merged newest first. Server-only, cached for 30 minutes.
import { decodeEntities, textLines } from "./html";

export type NewsItem = {
  id: string;
  title: string;
  link: string;
  date: string | null; // ISO
  source: string;
  sourceId: string;
  image: string | null;
  excerpt: string | null;
};

export const NEWS_SOURCES = [
  { id: "otd", name: "Orange Track Diecast", url: "https://orangetrackdiecast.com/feed/", limit: 20 },
  { id: "diecastsociety", name: "Diecast Society", url: "https://diecastsociety.com/category/hot-wheels/feed/", limit: 20 },
  // Mainstream coverage; capped so it doesn't bury the collector sites
  { id: "google", name: "In the news", url: "https://news.google.com/rss/search?q=%22Hot+Wheels%22&hl=en-US&gl=US&ceid=US:en", limit: 12 },
] as const;

export type NewsSourceId = (typeof NEWS_SOURCES)[number]["id"];

// Text inside <tag>…</tag>, with CDATA unwrapped
function tag(xml: string, name: string) {
  const m = xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return m ? m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1").trim() : null;
}

function httpsUrl(v: string | null | undefined) {
  if (!v) return null;
  try {
    const u = new URL(decodeEntities(v.trim()));
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

function image(item: string) {
  const media = item.match(/<media:(?:thumbnail|content)\b[^>]*\burl="([^"]+)"[^>]*>/i);
  // Skip author avatars that WordPress also lists as media
  if (media && !/gravatar\.com/.test(media[1])) return httpsUrl(media[1]);
  const enclosure = item.match(/<enclosure\b[^>]*\burl="([^"]+)"[^>]*type="image/i);
  if (enclosure) return httpsUrl(enclosure[1]);
  const html = tag(item, "content:encoded") ?? tag(item, "description") ?? "";
  return httpsUrl(html.match(/<img\b[^>]*\bsrc="([^"]+)"/i)?.[1]);
}

function excerpt(item: string) {
  const text = textLines(decodeEntities(tag(item, "description") ?? "")).join(" ");
  const clean = text.replace(/\s*\[(?:…|&#8230;|\.\.\.)\]\s*$/, "…").replace(/The post .* appeared first on .*$/, "").trim();
  if (!clean) return null;
  return clean.length > 220 ? `${clean.slice(0, 219).trimEnd()}…` : clean;
}

export function parseFeed(xml: string, source: (typeof NEWS_SOURCES)[number]): NewsItem[] {
  const items: NewsItem[] = [];
  for (const item of (xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? []).slice(0, source.limit)) {
    let title = textLines(decodeEntities(tag(item, "title") ?? "")).join(" ");
    const link = httpsUrl(tag(item, "link"));
    if (!title || !link) continue;

    let sourceName: string = source.name;
    let text = excerpt(item);
    if (source.id === "google") {
      // Google News titles end with " - Publisher"; the description only repeats the title
      const publisher = tag(item, "source");
      if (publisher) {
        sourceName = textLines(decodeEntities(publisher)).join(" ");
        title = title.replace(new RegExp(`\\s+-\\s+${sourceName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), "");
      }
      text = null;
    }

    const date = new Date(tag(item, "pubDate") ?? tag(item, "dc:date") ?? "");
    items.push({
      id: `${source.id}:${link}`,
      title,
      link,
      date: Number.isNaN(date.getTime()) ? null : date.toISOString(),
      source: sourceName,
      sourceId: source.id,
      image: source.id === "google" ? null : image(item),
      excerpt: text,
    });
  }
  return items;
}

export async function getNews(): Promise<{ items: NewsItem[]; failed: string[] }> {
  const results = await Promise.allSettled(
    NEWS_SOURCES.map(async (source) => {
      const res = await fetch(source.url, {
        headers: { "User-Agent": "HotWheelsGarage/1.0 (personal collection app)", Accept: "application/rss+xml, application/xml" },
        next: { revalidate: 60 * 30 },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`${source.name} responded ${res.status}`);
      return parseFeed(await res.text(), source);
    }),
  );

  const failed: string[] = [];
  const seen = new Set<string>();
  const items = results
    .flatMap((r, i) => {
      if (r.status === "fulfilled") return r.value;
      console.error("news:", NEWS_SOURCES[i].name, r.reason);
      failed.push(NEWS_SOURCES[i].name);
      return [];
    })
    // the same story can appear in two feeds
    .filter((n) => {
      const k = n.title.toLowerCase().replace(/[^a-z0-9]+/g, "");
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));

  return { items, failed };
}
