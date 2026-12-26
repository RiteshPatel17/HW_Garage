// Loading placeholders shaped like the real pages, so nothing jumps when the data arrives.
// Used by each route's loading.tsx (shown instantly on tap) and by in-page <Suspense> fallbacks.
import type { ReactNode } from "react";
import { CAR_GRID, PEG_WALL } from "./ui";

// One grey bar; size and shape come from className
export function Bar({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-raised motion-reduce:animate-none ${className}`} />;
}

// Announces loading once to screen readers; the bars themselves are hidden from them
function Loading({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">Loading {label}…</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

export function HeaderSkeleton({ subtitle = true, action = false }: { subtitle?: boolean; action?: boolean }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="min-w-0 flex-1">
        <Bar className="h-8 w-48 max-w-full sm:h-9" />
        {subtitle && <Bar className="mt-2 h-4 w-64 max-w-full" />}
      </div>
      {action && <Bar className="h-11 w-24 rounded-xl" />}
    </div>
  );
}

// A list row: picture, two lines of text, something on the right
function RowSkeleton({ thumb = "size-14 rounded-xl", round = false }: { thumb?: string; round?: boolean }) {
  return (
    <div className="flex items-center gap-4 p-3 sm:p-4">
      <Bar className={`shrink-0 ${round ? "size-11 rounded-full" : thumb}`} />
      <div className="min-w-0 flex-1 space-y-2">
        <Bar className="h-4 w-2/3" />
        <Bar className="h-3.5 w-1/2" />
      </div>
      <Bar className="hidden h-6 w-20 rounded-full sm:block" />
    </div>
  );
}

function RowsCard({ rows = 5, round = false }: { rows?: number; round?: boolean }) {
  return (
    <div className="card divide-y divide-line overflow-hidden">
      {Array.from({ length: rows }, (_, i) => (
        <RowSkeleton key={i} round={round} />
      ))}
    </div>
  );
}

// ---------- pages ----------

export function DashboardSkeleton() {
  return (
    <Loading label="your garage">
      <HeaderSkeleton />
      <Bar className="showroom h-[19rem] rounded-none sm:h-[21rem] sm:rounded-2xl" />
      <div className="mt-20 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card p-4 sm:p-5">
            <Bar className="h-4 w-16" />
            <Bar className="mt-3 h-8 w-20" />
            <Bar className="mt-2 h-3 w-24" />
          </div>
        ))}
      </div>
      <SetSkeleton />
    </Loading>
  );
}

export function SetSkeleton() {
  return (
    <div className="mt-10" aria-hidden="true">
      <Bar className="h-8 w-56" />
      <Bar className="mt-12 h-4 w-full" />
      <div className="mt-6 grid grid-cols-5 gap-2 sm:gap-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <Bar key={i} className="h-16 sm:h-28" />
        ))}
      </div>
    </div>
  );
}

export function CarGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <Loading label="cars">
      <div className={PEG_WALL}>
        <div className={CAR_GRID}>
          {Array.from({ length: count }, (_, i) => (
            <div key={i} className="peg">
              <div data-theme="light" className="peg-face">
                <Bar className="h-[38px] w-full rounded-none" />
                <div className="aspect-[4/3] w-full" />
                <div className="space-y-2 p-3 sm:p-4">
                  <Bar className="h-4 w-4/5" />
                  <Bar className="h-3.5 w-3/5" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}

export function FilterBarSkeleton() {
  return (
    <div className="mb-6 space-y-3" aria-hidden="true">
      <div className="flex gap-2">
        <Bar className="h-11 flex-1 rounded-xl" />
        <Bar className="h-11 w-28 rounded-xl" />
        <Bar className="h-11 w-24 rounded-xl" />
      </div>
      <div className="flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Bar key={i} className="h-9 w-24 rounded-full" />
        ))}
      </div>
    </div>
  );
}

export function CollectionSkeleton() {
  return (
    <>
      <HeaderSkeleton />
      <FilterBarSkeleton />
      <CarGridSkeleton />
    </>
  );
}

export function WishlistRowsSkeleton() {
  return (
    <Loading label="your wishlist">
      <RowsCard rows={4} round />
    </Loading>
  );
}

export function WishlistSkeleton() {
  return (
    <div className="mx-auto max-w-3xl">
      <HeaderSkeleton />
      <div className="card mb-6 flex gap-2 p-3 sm:p-4" aria-hidden="true">
        <Bar className="h-11 flex-1 rounded-xl" />
        <Bar className="h-11 w-24 rounded-xl" />
      </div>
      <WishlistRowsSkeleton />
    </div>
  );
}

export function NewsListSkeleton() {
  return (
    <Loading label="news">
      <div className="mb-4 flex w-max max-w-full gap-1 overflow-hidden rounded-xl border border-line bg-surface p-1">
        {["w-12", "w-40", "w-32", "w-24"].map((w) => (
          <Bar key={w} className={`h-9 rounded-lg ${w}`} />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="card flex gap-4 p-3 sm:p-4">
            <Bar className="aspect-[4/3] w-24 shrink-0 rounded-xl sm:w-40" />
            <div className="min-w-0 flex-1 space-y-2 py-1">
              <Bar className="h-3 w-32" />
              <Bar className="h-4 w-full" />
              <Bar className="h-4 w-3/4" />
              <Bar className="hidden h-3.5 w-5/6 sm:block" />
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}

export function NewsSkeleton() {
  return (
    <div className="mx-auto max-w-3xl">
      <HeaderSkeleton />
      <NewsListSkeleton />
    </div>
  );
}

export function AccountSkeleton() {
  return (
    <Loading label="your account">
      <div className="card flex items-center gap-4 p-4 sm:p-6">
        <Bar className="size-14 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <Bar className="h-5 w-40" />
          <Bar className="h-4 w-56 max-w-full" />
        </div>
      </div>
    </Loading>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-2xl">
      <HeaderSkeleton subtitle={false} />
      <div className="space-y-4">
        <AccountSkeleton />
        {[0, 1, 2].map((i) => (
          <div key={i} className="card flex items-center justify-between gap-4 p-4 sm:p-6" aria-hidden="true">
            <div className="flex-1 space-y-2">
              <Bar className="h-5 w-28" />
              <Bar className="h-4 w-56 max-w-full" />
            </div>
            <Bar className="h-11 w-28 rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

// The car form: photo card, the four collapsed sections, save button
export function CarFormSkeleton() {
  return (
    <Loading label="the car" className="space-y-4">
      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-6">
        <Bar className="aspect-[4/3] w-full shrink-0 rounded-xl sm:w-48" />
        <div className="flex-1 space-y-2">
          <Bar className="h-5 w-16" />
          <Bar className="h-4 w-64 max-w-full" />
          <Bar className="mt-4 h-11 w-32 rounded-xl" />
        </div>
      </div>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="card flex items-center gap-3 p-4 sm:px-6">
          <div className="flex-1 space-y-2">
            <Bar className="h-5 w-24" />
            <Bar className="h-4 w-48 max-w-full" />
          </div>
          <Bar className="size-5 rounded" />
        </div>
      ))}
      <Bar className="h-11 w-full rounded-xl sm:w-48" />
    </Loading>
  );
}

// "Find your car" while the line/year list loads
export function CatalogResultsSkeleton() {
  return (
    <div className="space-y-1" aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 p-2">
          <Bar className="h-12 w-16 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Bar className="h-4 w-3/5" />
            <Bar className="h-3.5 w-2/5" />
          </div>
          <Bar className="size-9 rounded-xl" />
        </div>
      ))}
    </div>
  );
}

export function AddCarBodySkeleton() {
  return (
    <div className="space-y-4">
      <div className="card p-4 sm:p-6" aria-hidden="true">
        <Bar className="h-5 w-28" />
        <Bar className="mt-2 h-4 w-72 max-w-full" />
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Bar key={i} className="h-11 rounded-xl" />
          ))}
        </div>
        <div className="mt-4">
          <CatalogResultsSkeleton />
        </div>
      </div>
      <CarFormSkeleton />
    </div>
  );
}

export function AddCarSkeleton() {
  return (
    <div className="mx-auto max-w-2xl">
      <Bar className="mb-4 h-5 w-24" />
      <HeaderSkeleton subtitle={false} />
      <AddCarBodySkeleton />
    </div>
  );
}

export function EditCarBodySkeleton() {
  return (
    <>
      <HeaderSkeleton subtitle={false} action />
      <CarFormSkeleton />
    </>
  );
}

export function EditCarSkeleton() {
  return (
    <div className="mx-auto max-w-2xl">
      <Bar className="mb-4 h-5 w-24" />
      <EditCarBodySkeleton />
    </div>
  );
}
