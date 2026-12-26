import { Suspense, type CSSProperties } from "react";
import { DriftCar } from "@/components/drift-car";
import { SignInButton } from "@/components/sign-in-button";
import { ThemeToggle } from "@/components/theme";
import { Logo } from "@/components/ui";
import { SiteFooter } from "@/components/legal";

const features = [
  { title: "Add in seconds", text: "Find the car in the catalog and add it with one tap." },
  { title: "Track inventory", text: "Quantity, condition, price and notes for every car." },
  { title: "Ready to sell", text: "Mark cars for sale and keep track of what sold." },
];

// Speed streaks behind the hero: [top %, delay s, speed s]
const STREAKS = [
  [22, 0, 2.4],
  [34, 1.1, 3.1],
  [58, 0.5, 2.2],
  [71, 1.7, 2.8],
  [83, 0.9, 3.4],
] as const;

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

// Server component: only the sign-in button and theme toggle need JavaScript
export default function Home() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      {/* Decoration: glow and streaks (hidden from screen readers, off with reduced motion) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="hero-glow" />
        {STREAKS.map(([top, d, speed]) => (
          <span key={top} className="streak" style={{ top: `${top}%`, "--delay": `${d}s`, "--speed": `${speed}s` } as CSSProperties} />
        ))}
      </div>

      <header className="anim-rise mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <ThemeToggle />
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
        <div className="anim-drive-in mb-6 w-full max-w-md sm:max-w-lg">
          <DriftCar className="w-full" />
        </div>
        <h1 className="max-w-2xl font-display text-5xl font-bold leading-none sm:text-7xl">
          <span className="anim-rise inline-block" style={delay(350)}>
            Your Hot Wheels,
          </span>
          <br />
          <span className="anim-rise inline-block pb-[0.15em] bg-gradient-to-r from-muted via-fg to-muted bg-clip-text text-transparent" style={delay(480)}>
            all in one garage.
          </span>
        </h1>
        <p className="anim-rise mt-5 max-w-md text-base text-muted sm:text-lg" style={delay(620)}>
          Track your collection, manage inventory and keep notes on every car.
        </p>

        {/* useSearchParams needs a Suspense boundary; the fallback keeps the button's space */}
        <div className="anim-rise" style={delay(760)}>
          <Suspense fallback={<div className="mt-10 h-12" />}>
            <SignInButton />
          </Suspense>
        </div>

        <ul className="mt-16 grid w-full max-w-3xl gap-3 text-left sm:grid-cols-3">
          {features.map((f, i) => (
            <li key={f.title} className="card card-hover anim-rise p-5" style={delay(900 + i * 90)}>
              <p className="font-medium">{f.title}</p>
              <p className="mt-1 text-sm text-muted">{f.text}</p>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </div>
  );
}
