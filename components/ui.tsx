// Small presentational pieces shared by every page (no hooks, so they work in server and client components)
import Link from "next/link";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { BackIcon, CarSilhouette, ExternalIcon, LogoutIcon } from "./icons";
import { CAR_TYPES, STATUS_LABEL, TYPE_LABEL, type CarType, type Status } from "@/lib/cars";
import { parseAvatar } from "@/lib/avatars";
import { splitPhotos } from "@/lib/catalog-lines";
import { CarAvatar } from "./car-avatar";

export type NavUser = {
  name: string;
  email: string; // only ever shown to the user themself
  avatarUrl: string | null; // Google photo
  username: string | null;
  avatar: string | null; // car avatar, "coupe.orange"
  usernameChangedAt: string | null;
  isNew: boolean; // signed up in the last two weeks
  needsUsername: boolean; // signed in but hasn't picked a username yet
};

// J-Hook mark: a blister card on its peg hole, with an empty car-shaped bubble (the car you're still hunting).
// One path, holes cut out, so the page background shows through in light and dark mode.
export const LOGO_PATH =
  "M72 24H184A24 24 0 0 1 208 48V208A24 24 0 0 1 184 232H72A24 24 0 0 1 48 208V48A24 24 0 0 1 72 24Z" +
  "M115.35 48A14 14 0 0 1 140.65 48H150A6 6 0 0 1 150 60H140.65A14 14 0 0 1 115.35 60H106A6 6 0 0 1 106 48Z" +
  "M62 178H75A13 13 0 0 0 101 178H153A13 13 0 0 0 179 178H196V168Q196 162 190 161L154 154L134 140Q130 137 124 137H108Q102 137 97 140L70 154Q62 158 62 164Z";

export function LogoMark({ className = "h-8 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="48 24 160 208" className={className} aria-hidden="true">
      <path fill="currentColor" fillRule="evenodd" d={LOGO_PATH} />
    </svg>
  );
}

// "HW Garage" lockup. Pass href to make it a link (navbar); leave it out on the landing page.
// On hover the card swings on its peg.
export function Logo({ href }: { href?: string }) {
  const body = (
    <>
      <LogoMark className="logo-swing h-8 w-auto text-accent" />
      <span className="text-[1.05rem] leading-none">
        <span className="mr-0.5 font-black italic tracking-tight text-accent">HW</span>{" "}
        <span className="font-semibold tracking-tight">Garage</span>
      </span>
    </>
  );
  const cls = "logo group flex items-center gap-2";
  return href ? (
    <Link href={href} className={cls} aria-label="HW Garage home">
      {body}
    </Link>
  ) : (
    <span className={cls}>{body}</span>
  );
}

// Google photo, or the first letter of the name when there is none
// Anyone's avatar: their car avatar, else their Google photo, else their initial
export type AvatarUser = Pick<NavUser, "avatar" | "avatarUrl" | "username"> & { name?: string | null };

export function Avatar({ user, size = 32 }: { user: AvatarUser | null; size?: number }) {
  const style = { width: size, height: size };
  if (user?.avatar && parseAvatar(user.avatar)) return <CarAvatar value={user.avatar} size={size} />;
  if (user?.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- Google avatar URL
      <img src={user.avatarUrl} alt="" width={size} height={size} referrerPolicy="no-referrer" className="shrink-0 rounded-full" style={style} />
    );
  }
  const initial = (user?.name || user?.username || "?").charAt(0).toUpperCase();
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
        <h1 className="font-display text-3xl font-bold leading-none [overflow-wrap:anywhere] sm:text-4xl">{title}</h1>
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
  for_trade: "bg-accent-soft text-accent",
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
  // 2-packs without a photo of the package: both cars' photos, one above the other
  const photos = real ? splitPhotos(real) : [];
  // Wiki photos are shot on white: show the whole car on white instead of cropping its nose and tail
  const wiki = real?.startsWith("https://static.wikia.nocookie.net/");
  return (
    <div className={`flex items-center justify-center overflow-hidden ${wiki ? "bg-white" : "bg-raised"} ${className}`}>
      {photos.length === 2 ? (
        <div className="flex size-full flex-col p-[4%]">
          {photos.map((p, i) => (
            <div key={i} className="flex min-h-0 flex-1 items-center justify-center">
              {p ? (
                // eslint-disable-next-line @next/next/no-img-element -- same as below
                <img src={p} alt={i === 0 ? alt : ""} loading="lazy" referrerPolicy="no-referrer" className="size-full object-contain" />
              ) : (
                <CarSilhouette className="h-3/4 max-w-full text-neutral-400" />
              )}
            </div>
          ))}
        </div>
      ) : photos[0] ? (
        // no-referrer: the wiki CDN refuses images requested from other sites (returns a placeholder)
        // eslint-disable-next-line @next/next/no-img-element -- photos come from Storage or the wiki CDN
        <img src={photos[0]} alt={alt} loading="lazy" referrerPolicy="no-referrer" className={`size-full ${wiki ? "object-contain p-[4%]" : "object-cover"}`} />
      ) : (
        <CarSilhouette className="w-3/5 max-w-28 text-subtle" />
      )}
    </div>
  );
}

// A car's name on one line, or a 2-pack's two names on a line each, so a long first name can't hide the second
// wrap: a single name may use two lines before it's cut off.
export function CarName({ name, className = "", wrap }: { name: string; className?: string; wrap?: boolean }) {
  const i = name.indexOf(" & ");
  const lines = i < 0 ? [name] : [name.slice(0, i), name.slice(i + 1)];
  return (
    <span className={`block min-w-0 ${className}`} title={name}>
      {lines.map((l, n) => (
        <span key={n} className={wrap && lines.length === 1 ? "line-clamp-2" : "block truncate"}>
          {l}{n < lines.length - 1 && " "}
        </span>
      ))}
    </span>
  );
}

// The car's own wiki page when we know it, otherwise a wiki search for its name
export function wikiHref(name: string, wikiUrl?: string | null) {
  // Only ever the wiki: a car you got in a trade brings its link from someone else
  return wikiUrl?.startsWith("https://hotwheels.fandom.com/") ? wikiUrl : `https://hotwheels.fandom.com/wiki/Special:Search?query=${encodeURIComponent(name)}`;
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
export const CAR_GRID = "grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4";
// The pegboard behind that grid: edge to edge on phones, a panel on bigger screens
export const PEG_WALL = "pegboard -mx-4 px-4 pb-8 pt-5 sm:mx-0 sm:rounded-2xl sm:border sm:border-line sm:p-6 sm:pb-8";
