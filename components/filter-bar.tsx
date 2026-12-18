"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { STATUS_LABEL, STATUSES } from "@/lib/cars";
import { CloseIcon, GridIcon, ListIcon, SearchIcon } from "./icons";
import { TypeOptions } from "./ui";
import type { CarFacets } from "@/lib/data";

// Search + filters for the collection. Everything lives in the URL, so it can be shared/bookmarked.
export function FilterBar({ facets }: { facets: CarFacets }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQ = params.get("q") ?? "";
  const [q, setQ] = useState(urlQ);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // If the URL's search changes from elsewhere (e.g. "Clear filters"), follow it
  const [lastUrlQ, setLastUrlQ] = useState(urlQ);
  if (urlQ !== lastUrlQ) {
    setLastUrlQ(urlQ);
    // Don't fight the user's own typing (e.g. a trailing space mid-word)
    if (urlQ !== q.trim()) setQ(urlQ);
  }

  const status = params.get("status") ?? "";
  const type = params.get("type") ?? "";
  const year = params.get("year") ?? "";
  const caseLetter = params.get("case") ?? "";
  const view = params.get("view") === "list" ? "list" : "grid";
  const filtered = Boolean(urlQ || status || type || year || caseLetter);
  // Keep a chosen value in the menu even if no car has it any more (e.g. after deleting the last one)
  const years = year && !facets.years.includes(Number(year)) ? [Number(year), ...facets.years] : facets.years;
  const cases = caseLetter && !facets.cases.includes(caseLetter) ? [...facets.cases, caseLetter].sort() : facets.cases;

  function navigate(next: URLSearchParams) {
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    navigate(next);
  }

  // Drop search and every filter but keep the chosen grid/list view
  function clearFilters() {
    clearTimeout(timer.current);
    setQ("");
    const next = new URLSearchParams();
    if (view === "list") next.set("view", "list");
    navigate(next);
  }

  // Search as you type (short delay so we don't reload on every key)
  function onSearch(value: string) {
    setQ(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => update("q", value.trim()), 300);
  }

  return (
    <div className="mb-6 space-y-3" aria-busy={pending}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search cars</span>
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
          <input
            type="search"
            value={q}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search name, series or toy #"
            enterKeyHint="search"
            className="field pl-10"
          />
        </label>
        <div className="flex gap-2">
          <select
            value={type}
            onChange={(e) => update("type", e.target.value)}
            aria-label="Filter by type"
            className="field min-w-0 flex-1 sm:w-auto sm:flex-none"
          >
            <option value="">All types</option>
            <TypeOptions />
          </select>
          <select
            value={year}
            onChange={(e) => update("year", e.target.value)}
            aria-label="Filter by year"
            disabled={!years.length}
            className="field min-w-0 flex-1 sm:w-auto sm:flex-none"
          >
            <option value="">All years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select
            value={caseLetter}
            onChange={(e) => update("case", e.target.value)}
            aria-label="Filter by case"
            disabled={!cases.length}
            title={cases.length ? undefined : "Cars added from the catalog remember their case"}
            className="field min-w-0 flex-1 sm:w-auto sm:flex-none"
          >
            <option value="">All cases</option>
            {cases.map((c) => (
              <option key={c} value={c}>
                Case {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]" role="group" aria-label="Filter by status">
          {[["", "All"] as const, ...STATUSES.map((s) => [s, STATUS_LABEL[s]] as const)].map(([value, label]) => (
            <button
              key={value || "all"}
              type="button"
              aria-pressed={status === value}
              onClick={() => update("status", value)}
              className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium transition-colors ${
                status === value ? "bg-fg text-bg" : "text-muted hover:bg-raised hover:text-fg"
              }`}
            >
              {label}
            </button>
          ))}
          {filtered && (
            <button
              type="button"
              onClick={clearFilters}
              className="flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-medium text-accent hover:bg-accent-soft"
            >
              <CloseIcon width={16} height={16} /> Clear
            </button>
          )}
        </div>

        {/* List view is the one with quick +/- quantity, so phones get the toggle too */}
        <div className="flex shrink-0 rounded-xl border border-line p-0.5" role="group" aria-label="View">
          {(["grid", "list"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              aria-label={`${v} view`}
              onClick={() => update("view", v === "grid" ? "" : v)}
              className={`flex size-9 items-center justify-center rounded-lg ${
                view === v ? "bg-raised text-fg" : "text-subtle hover:text-fg"
              }`}
            >
              {v === "grid" ? <GridIcon width={18} height={18} /> : <ListIcon width={18} height={18} />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
