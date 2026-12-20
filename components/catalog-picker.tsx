"use client";

import { useDeferredValue, useEffect, useMemo, useState, useTransition } from "react";
import { FIRST_YEAR, LINES, catalogDefaults, defaultYear, findLine, latestYear, ownedCount, ownedKey, type CatalogCar, type OwnedCounts } from "@/lib/catalog-lines";
import { quickAddCar } from "@/app/(app)/actions";
import { CheckIcon, PlusIcon, SearchIcon } from "./icons";
import { CarImage, TypeBadge, WikiLink } from "./ui";
import { CatalogResultsSkeleton } from "./skeletons";

const PAGE = 60;
// Bump when the catalog data changes, so browsers skip their cached copy of the lists
const CATALOG_VERSION = 6;

type Load<T> = { status: "idle" | "loading" } | { status: "error"; message: string } | { status: "done"; data: T };

// API answers are kept for the visit, so switching back to a line or year is instant
const apiCache = new Map<string, unknown>();

// GET a JSON field from our API (null url = nothing to load). attempt > 0 retries after an error.
function useApi<T>(url: string | null, field: "cars" | "years", attempt: number): Load<T> {
  const [result, setResult] = useState<{ key: string; load: Load<T> } | null>(null);
  const key = `${url}#${attempt}`;

  useEffect(() => {
    if (!url || apiCache.has(url)) return;
    const controller = new AbortController();
    const done = (load: Load<T>) => setResult({ key, load });
    fetch(url, { signal: controller.signal })
      .then(async (res) => {
        const body = (await res.json()) as Record<string, unknown> & { error?: string };
        if (!res.ok || body[field] === undefined) throw new Error(body.error ?? "Couldn't load the list.");
        apiCache.set(url, body[field]);
        done({ status: "done", data: body[field] as T });
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) done({ status: "error", message: e.message });
      });
    return () => controller.abort();
  }, [url, key, field]);

  if (!url) return { status: "idle" };
  if (apiCache.has(url)) return { status: "done", data: apiCache.get(url) as T };
  return result?.key === key ? result.load : { status: "loading" };
}

const carsUrl = (lineId: string, year: number) => `/api/catalog/${year}?line=${lineId}&v=${CATALOG_VERSION}`;

// "All years": load every year of a line, newest first, a few at a time, showing results as they arrive.
// Uses the same per-year lists (and cache) as picking one year.
function useAllYears(lineId: string, years: number[], enabled: boolean, attempt: number) {
  const [, setTick] = useState(0);
  const [failed, setFailed] = useState<{ key: string; years: number[] }>({ key: "", years: [] });
  const key = `${lineId}#${years.join(",")}#${attempt}`;

  useEffect(() => {
    if (!enabled) return;
    const queue = years.filter((y) => !apiCache.has(carsUrl(lineId, y)));
    if (!queue.length) return;
    const controller = new AbortController();
    const errors: number[] = [];
    const worker = async () => {
      for (let y = queue.shift(); y !== undefined; y = queue.shift()) {
        try {
          const res = await fetch(carsUrl(lineId, y), { signal: controller.signal });
          const body = (await res.json()) as { cars?: CatalogCar[] };
          if (!res.ok || !body.cars) throw new Error();
          apiCache.set(carsUrl(lineId, y), body.cars);
        } catch {
          if (controller.signal.aborted) return;
          errors.push(y);
          setFailed({ key, years: [...errors] });
        }
        if (!controller.signal.aborted) setTick((t) => t + 1);
      }
    };
    void Promise.all([worker(), worker(), worker()]);
    return () => controller.abort();
  }, [enabled, lineId, years, key]);

  const loaded = years.filter((y) => apiCache.has(carsUrl(lineId, y)));
  const errors = failed.key === key ? failed.years : [];
  return {
    cars: loaded.flatMap((y) => apiCache.get(carsUrl(lineId, y)) as CatalogCar[]),
    loaded: loaded.length,
    total: years.length,
    errors,
    finished: loaded.length + errors.length >= years.length,
  };
}

const ALL = 0; // year menu value for "All years"

const ALL_YEARS = Array.from({ length: latestYear() - FIRST_YEAR + 1 }, (_, i) => latestYear() - i);

const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’`]/g, "");

// One tap: save the car straight to the collection (carded, qty 1). Tapping again counts one more.
// count: how many the user has (shown as a bubble on the photo); onAdded bumps it after each quick add
function QuickAdd({ car, count, onAdded }: { car: CatalogCar; count: number; onAdded: () => void }) {
  const [pending, start] = useTransition();
  const [added, setAdded] = useState(0);
  const [error, setError] = useState("");
  const saved = added > 0;

  function add() {
    setError("");
    start(async () => {
      const res = await quickAddCar({ ...catalogDefaults(car), line: car.line });
      if (res.ok) {
        setAdded((n) => n + 1);
        onAdded();
      } else setError(res.error);
    });
  }

  const label = error
    ? `Couldn't add ${car.name}. Tap to try again.`
    : count
      ? `You have ${count} ${car.name} in your collection. Tap to add one more.`
      : `Quick add ${car.name} to your collection`;

  return (
    <span className="relative shrink-0">
      <button
        type="button"
        onClick={add}
        disabled={pending}
        title={error || (count ? `You have ${count} in your collection. Tap to add one more` : "Quick add to collection")}
        className={`icon-btn disabled:cursor-wait ${
          error ? "text-danger" : saved ? "bg-ok-soft text-ok hover:bg-ok-soft hover:text-ok" : "hover:text-accent"
        }`}
      >
        {pending ? (
          <span className="size-[18px] animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
        ) : saved ? (
          // key: pops again each time one more is added
          <span key={added} className="anim-pop inline-flex">
            <CheckIcon width={18} height={18} />
          </span>
        ) : (
          <PlusIcon width={18} height={18} />
        )}
        <span className="sr-only">{label}</span>
      </button>
    </span>
  );
}

export function CatalogPicker({
  initialYear,
  initialQuery = "",
  onPick,
  owned = {},
}: {
  initialYear?: number;
  initialQuery?: string;
  onPick: (car: CatalogCar) => void;
  owned?: OwnedCounts;
}) {
  const [lineId, setLineId] = useState<string>("mainline");
  const [year, setYear] = useState(initialYear ?? defaultYear());
  const [caseLetter, setCaseLetter] = useState(""); // mainline: "" = all cases
  const [series, setSeries] = useState(""); // other lines: "" = all series
  const [query, setQuery] = useState(initialQuery);
  const [shown, setShown] = useState(PAGE);
  const [attempt, setAttempt] = useState(0);
  const q = useDeferredValue(query);
  // Owned counts: what the page loaded with, plus quick adds made here. Saving refreshes the page,
  // so `owned` may already include those adds: take the larger, never both.
  const [ownedAtStart] = useState(owned);
  const [added, setAdded] = useState<Record<string, number>>({});
  const countOf = (c: CatalogCar) =>
    Math.max(ownedCount(owned, c), ownedCount(ownedAtStart, c) + (added[ownedKey(c)] ?? 0));

  const line = findLine(lineId) ?? LINES[0];
  const mainline = line.id === "mainline";

  // Mainline has a list for every year; other lines started later and skip some years
  const yearsLoad = useApi<number[]>(mainline ? null : `/api/catalog/years?line=${line.id}`, "years", attempt);
  const years = mainline ? ALL_YEARS : yearsLoad.status === "done" ? yearsLoad.data : [];
  const allYears = year === ALL && years.length > 0;
  const activeYear = allYears ? ALL : years.includes(year) ? year : years[0];

  const carsLoad = useApi<CatalogCar[]>(activeYear && !allYears ? carsUrl(line.id, activeYear) : null, "cars", attempt);
  const every = useAllYears(line.id, years, allYears, attempt);
  const everyLoad: Load<CatalogCar[]> =
    every.cars.length || every.finished ? { status: "done", data: every.cars } : { status: "loading" };
  const load: Load<CatalogCar[]> =
    !mainline && yearsLoad.status !== "done" ? (yearsLoad as Load<never>) : allYears ? everyLoad : carsLoad;
  const yearLabel = allYears ? "all years" : String(activeYear);
  const cars = load.status === "done" ? load.data : null;

  // Mainline: case letters this year has (Mattel skips I and O). Other lines: sub-series in release order.
  const cases = useMemo(() => [...new Set(cars?.map((c) => c.caseLetter).filter((l) => l !== null))].sort(), [cars]);
  const seriesList = useMemo(() => [...new Set(cars?.map((c) => c.series).filter((s) => s !== null))], [cars]);
  const activeCase = mainline && cases.includes(caseLetter) ? caseLetter : "";
  const activeSeries = !mainline && seriesList.includes(series) ? series : "";

  // Mainline arrives sorted: Super Treasure Hunts, Treasure Hunts, then collector number. Others: release order.
  const matches = useMemo(() => {
    if (!cars) return [];
    const words = normalize(q).split(/\s+/).filter(Boolean);
    return cars.filter((c) => {
      if (activeCase && c.caseLetter !== activeCase) return false;
      if (activeSeries && c.series !== activeSeries) return false;
      const hay = normalize([c.name, c.series, c.toyNumber, c.collectorNumber, c.seriesNumber, c.colour, c.detail].join(" "));
      return words.every((w) => hay.includes(w));
    });
  }, [cars, q, activeCase, activeSeries]);

  const reset = () => setShown(PAGE);
  const filterLabel = activeCase ? `case ${activeCase}` : activeSeries;

  return (
    <section aria-labelledby="catalog-title" className="card p-4 sm:p-6">
      <h2 id="catalog-title" className="font-semibold">
        Find your car
      </h2>
      <p className="mt-1 text-sm text-muted">Pick the line and year, find the car, and the details fill in for you.</p>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,11rem)_auto_minmax(0,13rem)_minmax(0,1fr)]">
        <select
          value={line.id}
          onChange={(e) => {
            setLineId(e.target.value);
            setCaseLetter("");
            setSeries("");
            reset();
          }}
          aria-label="Line"
          className="field min-w-0"
        >
          {LINES.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>

        <select
          value={activeYear ?? ""}
          onChange={(e) => {
            setYear(Number(e.target.value));
            setSeries("");
            reset();
          }}
          disabled={!years.length}
          aria-label="Year"
          className="field min-w-0 disabled:opacity-50"
        >
          {!years.length && <option value="">{yearsLoad.status === "loading" ? "Year…" : "No years"}</option>}
          {years.length > 1 && <option value={ALL}>All years</option>}
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        {mainline ? (
          <select
            value={activeCase}
            onChange={(e) => {
              setCaseLetter(e.target.value);
              reset();
            }}
            disabled={cases.length === 0}
            aria-label="Case"
            className="field min-w-0 disabled:opacity-50"
          >
            <option value="">{cases.length || load.status !== "done" ? "All cases" : "No case info"}</option>
            {cases.map((l) => (
              <option key={l} value={l}>
                Case {l}
              </option>
            ))}
          </select>
        ) : (
          <select
            value={activeSeries}
            onChange={(e) => {
              setSeries(e.target.value);
              reset();
            }}
            disabled={seriesList.length === 0}
            aria-label="Series"
            className="field min-w-0 disabled:opacity-50"
          >
            <option value="">All series</option>
            {seriesList.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}

        <label className="relative min-w-0">
          <span className="sr-only">Search this list</span>
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              reset();
            }}
            placeholder="Name, colour, toy #"
            enterKeyHint="search"
            autoComplete="off"
            className="field pl-10"
          />
        </label>
      </div>

      <div className="mt-4" aria-live="polite" aria-busy={load.status === "loading"}>
        {load.status === "loading" && (
          <CatalogResultsSkeleton />
        )}

        {load.status === "error" && (
          <div className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
            {load.message}{" "}
            <button type="button" onClick={() => setAttempt((a) => a + 1)} className="font-medium underline">
              Try again
            </button>
          </div>
        )}

        {load.status === "idle" && (
          <p className="py-6 text-center text-sm text-muted">The wiki has no {line.name} lists yet.</p>
        )}

        {load.status === "done" && (
          <>
            <p className="mb-2 text-xs text-subtle">
              {load.data.length === 0
                ? `The wiki has no ${line.name} list for ${yearLabel} yet.`
                : `${matches.length} of ${load.data.length} ${line.name} cars from ${yearLabel}${filterLabel ? `, ${filterLabel}` : ""} · ${
                    allYears ? "newest year first" : mainline ? "Treasure Hunts first, then by number" : "in release order"
                  }`}
            </p>
            {allYears && !every.finished && (
              <p className="mb-2 flex items-center gap-2 text-xs text-subtle" role="status">
                <span className="size-3 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
                Loading {every.loaded} of {every.total} years… results appear as they arrive.
              </p>
            )}
            {allYears && every.finished && every.errors.length > 0 && (
              <p className="mb-2 text-xs text-danger">
                Couldn&apos;t load {every.errors.length === 1 ? every.errors[0] : `${every.errors.length} years`}.{" "}
                <button type="button" onClick={() => setAttempt((a) => a + 1)} className="font-medium underline">
                  Try again
                </button>
              </p>
            )}
            {load.data.length > 0 && matches.length === 0 && (
              <p className="py-6 text-center text-sm text-muted">
                No match{filterLabel && ` in ${filterLabel}`}. Try fewer words{filterLabel ? " or clear the filter" : " or another year"}.
              </p>
            )}
            <ul className="max-h-[26rem] space-y-1 overflow-y-auto overscroll-contain rounded-xl">
              {matches.slice(0, shown).map((c, i) => (
                <li key={`${c.toyNumber}-${c.name}-${i}`} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onPick(c)}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-raised focus-visible:bg-raised"
                  >
                    <span className="relative shrink-0" title={c.photoSource === "model" ? "Photo of this model, colour may differ" : undefined}>
                      <CarImage src={c.thumb} alt="" className="h-12 w-20 rounded-lg" />
                      {countOf(c) > 0 && (
                        <span
                          key={countOf(c)}
                          title={`You have ${countOf(c)} in your collection`}
                          className="anim-pop absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-ok px-1.5 text-center text-[11px] font-semibold leading-5 text-bg tabular-nums shadow-sm ring-2 ring-surface"
                        >
                          {countOf(c)}
                          <span className="sr-only"> in your collection</span>
                        </span>
                      )}
                      {c.photoSource === "model" && (
                        <span className="absolute bottom-0.5 right-0.5 rounded bg-black/60 px-1 text-[9px] font-medium leading-3 text-white">Model</span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        {c.collectorNumber && (
                          <span className="shrink-0 text-xs font-medium tabular-nums text-subtle">#{c.collectorNumber}</span>
                        )}
                        <span className="truncate font-medium">{c.name}</span>
                      </span>
                      <span className="block truncate text-sm text-muted">
                        {(mainline
                          ? [allYears && c.year, c.series, c.seriesNumber, c.toyNumber]
                          : [allYears && c.year, activeSeries ? null : c.series, c.detail, c.colour, c.toyNumber]
                        )
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <TypeBadge type={c.type} />
                      {c.caseLetter && !activeCase && <span className="text-xs font-medium text-subtle">Case {c.caseLetter}</span>}
                    </span>
                  </button>
                  <WikiLink name={c.name} href={c.wikiUrl} compact />
                  <QuickAdd
                    car={c}
                    count={countOf(c)}
                    onAdded={() => setAdded((a) => ({ ...a, [ownedKey(c)]: (a[ownedKey(c)] ?? 0) + 1 }))}
                  />
                </li>
              ))}
            </ul>
            {matches.length > shown && (
              <button type="button" onClick={() => setShown((s) => s + PAGE)} className="btn btn-ghost mt-2 w-full">
                Show more ({matches.length - shown} left)
              </button>
            )}
          </>
        )}
      </div>

      <p className="mt-3 text-xs text-subtle">
        Data and photos from the{" "}
        <a href="https://hotwheels.fandom.com" target="_blank" rel="noreferrer" className="underline">
          Hot Wheels Wiki
        </a>{" "}
        (CC BY-SA). Mainline case letters from{" "}
        <a href="https://164custom.com/hot-wheels/case-a/2026.html" target="_blank" rel="noreferrer" className="underline">
          164custom
        </a>{" "}
        and the wiki.
      </p>
    </section>
  );
}
