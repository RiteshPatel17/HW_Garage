// Landing hero: a muscle car drifting with flames bursting from the wheels.
// Body uses the theme colours (fg/bg), so it's a light car on dark and a dark car on light.
// Flames and smoke animate with CSS (see .flame / .smoke in globals.css); motion stops
// for people who turn on "reduce motion".

const WHEELS = [120, 300];

export function DriftCar({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 380 165" fill="none" role="img" aria-label="Muscle car drifting with flaming wheels" className={className}>
      <defs>
        <linearGradient id="flameOuter" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#facc15" />
          <stop offset="0.4" stopColor="#f97316" />
          <stop offset="1" stopColor="#dc2626" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="flameInner" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#fffbeb" />
          <stop offset="0.45" stopColor="#fde047" />
          <stop offset="1" stopColor="#f97316" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#f97316" stopOpacity="0.6" />
          <stop offset="1" stopColor="#f97316" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ground: skid marks */}
      <g stroke="var(--line)" strokeWidth="3" strokeLinecap="round">
        <path d="M4 147 C40 145 80 147 118 146" />
        <path d="M30 154 C100 152 180 154 300 151" opacity="0.6" />
      </g>

      {/* Tyre smoke */}
      <g fill="var(--subtle)">
        <circle className="smoke" cx="70" cy="122" r="16" />
        <circle className="smoke smoke-2" cx="42" cy="112" r="22" />
        <circle className="smoke smoke-3" cx="92" cy="134" r="12" />
        <circle className="smoke smoke-4" cx="18" cy="128" r="14" />
      </g>

      {/* Glow on the road */}
      <ellipse cx="110" cy="146" rx="80" ry="13" fill="url(#glow)" />
      <ellipse cx="292" cy="146" rx="46" ry="8" fill="url(#glow)" />

      <g transform="rotate(-2 120 144)">
        {/* Body: long hood, hood scoop, fastback roof, ducktail */}
        <path
          d="M52 118 L50 98 Q50 90 58 88 L96 84 L92 77 L106 80 L118 80
             Q150 60 182 56 L214 56 Q232 58 250 76 L268 80
             L290 80 L294 74 L318 74 L322 80
             L350 84 Q362 86 364 96 L364 112 Q364 118 358 118
             L326 118 A26 26 0 0 0 274 118
             L146 118 A26 26 0 0 0 94 118 Z"
          fill="var(--fg)"
        />
        {/* Windows */}
        <path d="M132 80 Q156 66 184 63 L200 63 L200 80 Z" fill="var(--bg)" />
        <path d="M208 63 L214 63 Q228 64 242 78 L208 80 Z" fill="var(--bg)" />
        {/* Shoulder highlight + door line */}
        <path d="M58 92 L348 88" stroke="var(--bg)" strokeWidth="1.2" opacity="0.35" />
        <path d="M204 84 L203 116" stroke="var(--bg)" strokeWidth="1.2" opacity="0.5" />
        {/* Twin racing stripes */}
        <path d="M56 102 L362 100" stroke="var(--accent)" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M56 108 L362 106" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
        {/* Lights */}
        <rect x="356" y="90" width="9" height="6" rx="2" fill="#fde047" />
        <rect x="49" y="91" width="7" height="6" rx="2" fill="#ef4444" />

        {/* Rear-wheel flames: big tongues blasting back and up */}
        <g className="flame" style={{ transformOrigin: "120px 144px" }}>
          <path d="M118 141 C100 120 78 102 36 90 C64 110 70 120 56 128 C82 134 102 138 118 143 Z" fill="url(#flameOuter)" />
          <path d="M122 146 C96 132 68 136 12 110 C40 134 46 140 24 149 C66 151 100 150 122 148 Z" fill="url(#flameOuter)" />
          <path d="M122 146 C102 137 82 136 50 124 C72 140 74 143 60 148 C86 149 106 148 122 147 Z" fill="url(#flameInner)" />
        </g>

        {/* Front-wheel flames (smaller) */}
        <g className="flame flame-2" style={{ transformOrigin: "300px 144px" }}>
          <path d="M302 146 C282 136 262 138 222 122 C244 140 248 143 234 149 C262 150 284 149 302 148 Z" fill="url(#flameOuter)" />
          <path d="M302 146 C288 141 274 141 254 135 C266 144 268 146 260 148 C276 149 290 148 302 147 Z" fill="url(#flameInner)" />
        </g>

        {/* Wheels */}
        {WHEELS.map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="122" r="22" fill="var(--fg)" stroke="var(--bg)" strokeWidth="3" />
            <circle cx={cx} cy="122" r="13" fill="var(--bg)" />
            <circle cx={cx} cy="122" r="13" stroke="var(--accent)" strokeWidth="2" />
            <circle cx={cx} cy="122" r="4" fill="var(--fg)" />
          </g>
        ))}
      </g>
    </svg>
  );
}
