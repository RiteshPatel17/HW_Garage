import Link from "next/link";
import { Suspense } from "react";
import { getNews, NEWS_SOURCES, type NewsItem } from "@/lib/news";
import { EmptyState, PageHeader } from "@/components/ui";
import { NewsListSkeleton } from "@/components/skeletons";

export const metadata = { title: "News · Hot Wheels Garage" };

type SearchParams = PageProps<"/news">["searchParams"];

export default function NewsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="News" subtitle="The latest from Hot Wheels collector sites and the press" />
      <Suspense fallback={<NewsListSkeleton />}>
        <NewsList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewsList({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const wanted = Array.isArray(sp.source) ? sp.source[0] : sp.source;
  const source = NEWS_SOURCES.find((s) => s.id === wanted)?.id;
  const { items, failed } = await getNews();
  const shown = source ? items.filter((n) => n.sourceId === source) : items;

  return (
    <>
      <nav aria-label="News sources" className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-1 rounded-xl border border-line bg-surface p-1">
          {[{ id: undefined, name: "All" }, ...NEWS_SOURCES].map((s) => {
            const active = s.id === source;
            return (
              <li key={s.name}>
                <Link
                  href={s.id ? `/news?source=${s.id}` : "/news"}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-9 items-center rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors ${
                    active ? "bg-raised text-fg" : "text-muted hover:text-fg"
                  }`}
                >
                  {s.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {failed.length > 0 && items.length > 0 && (
        <p className="mb-4 text-sm text-subtle">Couldn&apos;t reach {failed.join(" and ")} right now.</p>
      )}

      {shown.length === 0 ? (
        <EmptyState
          title={items.length ? "Nothing new here" : "Couldn't load the news"}
          text={items.length ? "No recent posts from this source." : "The news sites didn't respond. Please try again in a minute."}
          href="/news"
          cta={items.length ? "Show all news" : "Try again"}
        />
      ) : (
        <ul className="stagger space-y-3">
          {shown.map((n) => (
            <li key={n.id}>
              <NewsCard item={n} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function NewsCard({ item }: { item: NewsItem }) {
  return (
    <a
      href={item.link}
      target="_blank"
      rel="noreferrer"
      className="card card-hover flex gap-4 p-3 hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-4"
    >
      {item.image && (
        // eslint-disable-next-line @next/next/no-img-element -- remote feed images from many hosts
        <img
          src={item.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="aspect-[4/3] w-24 shrink-0 rounded-xl bg-raised object-cover sm:w-40"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs text-subtle">
          {item.source}
          {item.date && (
            <>
              {" · "}
              <time dateTime={item.date}>{ago(item.date)}</time>
            </>
          )}
        </p>
        <h2 className="mt-1 line-clamp-3 font-semibold leading-snug">{item.title}</h2>
        {item.excerpt && <p className="mt-1 hidden text-sm text-muted sm:line-clamp-2">{item.excerpt}</p>}
        <span className="sr-only"> (opens in a new tab)</span>
      </div>
    </a>
  );
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const dateOnly = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });

function ago(iso: string) {
  const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
  if (minutes > -60) return relative.format(Math.min(minutes, 0), "minute");
  if (minutes > -60 * 24) return relative.format(Math.round(minutes / 60), "hour");
  if (minutes > -60 * 24 * 7) return relative.format(Math.round(minutes / 1440), "day");
  return dateOnly.format(new Date(iso));
}
