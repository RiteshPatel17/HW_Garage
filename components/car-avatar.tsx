import { parseAvatar } from "@/lib/avatars";

// A car avatar badge ("coupe.orange"): the car on a round backdrop in a deep shade of its paint
export function CarAvatar({ value, size = 32, className = "" }: { value: string; size?: number; className?: string }) {
  const parsed = parseAvatar(value);
  if (!parsed) return null;
  const { car, colour } = parsed;
  // Same id for the same avatar is fine: the gradient is identical. No hook, so it works in server components.
  const shine = `shine-${car.id}-${colour.id}`;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={`shrink-0 rounded-full ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={shine} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill={colour.backdrop} />
      {/* soft glow behind the car */}
      <circle cx="32" cy="30" r="22" fill={colour.paint} opacity="0.16" />
      {/* the car, a bit larger and centred in the badge */}
      <g transform="translate(32 33) scale(1.1) translate(-32 -34)">
      <ellipse cx="32" cy="49" rx="27" ry="2" fill="#000" opacity="0.35" />
      <path d={car.body} fill={colour.paint} />
      {/* shine along the top of the paint */}
      <path d={car.body} fill={`url(#${shine})`} />
      <path d={car.glass} fill={colour.glass ?? "#0b1220"} opacity="0.88" />
      {car.extra && <path d={car.extra} fill={colour.glass ?? "#0d0d10"} fillRule="evenodd" />}
      {car.wheels.map(({ x, y = 43, r = 5 }, i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={r} fill="#0d0d10" stroke={colour.backdrop} strokeWidth="1.6" />
          <circle cx={x} cy={y} r={r * 0.42} fill="#d4d4d8" />
        </g>
      ))}
      </g>
    </svg>
  );
}
