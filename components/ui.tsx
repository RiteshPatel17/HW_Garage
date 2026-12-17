// Small presentational pieces shared by every page (no hooks, so they work in server and client components)
import Link from "next/link";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { BackIcon, CarSilhouette, ExternalIcon, LogoutIcon } from "./icons";
import { CAR_TYPES, STATUS_LABEL, TYPE_LABEL, type CarType, type Status } from "@/lib/cars";

export type NavUser = { name: string; email: string; avatarUrl: string | null };

// "HW Garage" mark. Pass href to make it a link (navbar); leave it out on the landing page.
export function Logo({ href }: { href?: string }) {
  const body = (
    <>
      <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-fg">
        HW
      </span>
      <span>Garage</span>
    </>
  );
  const cls = "flex items-center gap-2 font-semibold tracking-tight";
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <span className={cls}>{body}</span>
  );
}

// Google photo, or the first letter of the name when there is none
export function Avatar({ user, size = 32 }: { user: NavUser | null; size?: number }) {
  const style = { width: size, height: size };
  if (user?.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- Google avatar URL
      <img src={user.avatarUrl} alt="" width={size} height={size} referrerPolicy="no-referrer" className="shrink-0 rounded-full" style={style} />
    );
  }
  const initial = (user?.name || user?.email || "?").charAt(0).toUpperCase();
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-raised font-medium text-muted"
      style={{ ...style, fontSize: size * 0.42 }}
    >
      {initial}
    </span>
  );
}

// Plain form post, so sign-out works before JavaScript loads
export function SignOutButton({ className = "btn btn-ghost h-10", icon = true }: { className?: string; icon?: boolean }) {
  return (
    <form action="/auth/signout" method="post">
      <button className={className}>
        {icon && <LogoutIcon width={18} height={18} />} Sign out
      </button>
    </form>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="mb-4 inline-flex h-11 items-center gap-1 text-sm text-muted hover:text-fg">
      <BackIcon width={16} height={16} /> {children}
    </Link>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

// <option>s for every car type; used by the car form, the wishlist form and the filter bar
export function TypeOptions() {
  return CAR_TYPES.map((t) => (
    <option key={t} value={t}>
      {TYPE_LABEL[t]}
    </option>
  ));
}

const statusStyle: Record<Status, string> = {
  in_collection: "bg-raised text-muted",
  for_sale: "bg-info-soft text-info",
  sold: "bg-ok-soft text-ok",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium ${statusStyle[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

// Only "special" types get a badge; mainline stays quiet to keep cards clean
export function TypeBadge({ type }: { type: CarType }) {
  if (type === "mainline" || type === "other") return null;
  return (
    <span className="inline-flex h-6 items-center rounded-full bg-accent-soft px-2.5 text-xs font-medium text-accent">
      {TYPE_LABEL[type]}
    </span>
  );
}

export function CarImage({
  src,
  alt,
  className = "",
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  // The wiki's "Image Not Available" stand-in counts as no photo
  const real = src && !/image[_ ]?not[_ ]?available/i.test(src) ? src : null;
  // Wiki photos are shot on white: show the whole car on white instead of cropping its nose and tail
  const wiki = real?.startsWith("https://static.wikia.nocookie.net/");
  return (
    <div className={`flex items-center justify-center overflow-hidden ${wiki ? "bg-white" : "bg-raised"} ${className}`}>
      {real ? (
        // no-referrer: the wiki CDN refuses images requested from other sites (returns a placeholder)
        // eslint-disable-next-line @next/next/no-img-element -- photos come from Storage or the wiki CDN
        <img src={real} alt={alt} loading="lazy" referrerPolicy="no-referrer" className={`size-full ${wiki ? "object-contain p-[4%]" : "object-cover"}`} />
      ) : (
        <CarSilhouette className="w-3/5 max-w-28 text-subtle" />
      )}
    </div>
  );
}

// The car's own wiki page when we know it, otherwise a wiki search for its name
export function wikiHref(name: string, wikiUrl?: string | null) {
  return wikiUrl || `https://hotwheels.fandom.com/wiki/Special:Search?query=${encodeURIComponent(name)}`;
}

// Opens the Hot Wheels Wiki in a new tab for more details and photos.
// compact: icon only (for tight list rows); the full label stays available to screen readers.
export function WikiLink({ name, href, compact, className = "" }: { name: string; href?: string | null; compact?: boolean; className?: string }) {
  return (
    <a
      href={wikiHref(name, href)}
      target="_blank"
      rel="noreferrer"
      title={compact ? "More info and photos on the Hot Wheels Wiki" : undefined}
      className={`${compact ? "icon-btn" : "btn btn-ghost"} shrink-0 ${className}`}
    >
      <ExternalIcon width={18} height={18} />
      {!compact && "More info"}
      <span className="sr-only">
        {compact ? "More info" : ""} about {name} on the Hot Wheels Wiki (opens in a new tab)
      </span>
    </a>
  );
}

export function EmptyState({
  title,
  text,
  href,
  cta,
  icon: Icon,
}: {
  title: string;
  text: string;
  href?: string;
  cta?: string;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      {Icon ? <Icon width={36} height={36} className="mb-3 text-subtle" /> : <CarSilhouette className="mb-4 w-24 text-subtle" />}
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>
      {href && cta && (
        <Link href={href} className="btn btn-primary mt-6">
          {cta}
        </Link>
      )}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-raised ${className}`} />;
}

// Same grid for the collection and its loading skeleton
export const CAR_GRID = "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4";
