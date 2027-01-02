// Landing page: what the app does, shown with the sample garage (lib/demo.ts) and the app's own parts.
// The previews are pictures, not controls: hidden from screen readers, which get the text.
import type { ReactNode } from "react";
import { formatMoney, subtitle } from "@/lib/cars";
import { DEMO_SET, DEMO_TRADES, demoCars } from "@/lib/demo";
import { Bubble } from "./chat-room";
import { CheckIcon, HeartIcon, PlusIcon, TradeIcon } from "./icons";
import { PegCard } from "./peg-card";
import { CAR_GRID, CarImage, StatusBadge } from "./ui";

const CARS = demoCars();
const WALL = [CARS[1], CARS[2], CARS[3], CARS[5]];
const CATALOG = [CARS[6], CARS[7], CARS[0]];
const TRADE = DEMO_TRADES[0];

export function Showcase() {
  return (
    <section aria-labelledby="showcase" className="mt-20 w-full text-left sm:mt-28">
      <h2 id="showcase" className="text-center font-display text-4xl font-bold leading-none sm:text-5xl">
        What&apos;s in the garage
      </h2>
      <ul className="mt-8 grid gap-4 sm:mt-10 md:grid-cols-2">
        <Feature wide title="Hang every car on your wall" text="Keep count, condition, price and notes, and mark cars for sale or trade.">
          <ul className={`${CAR_GRID} pegboard p-4 pb-8 sm:p-6 sm:pb-8 md:grid-cols-4`}>
            {WALL.map((c) => (
              <PegCard key={c.id} car={c} details={c.series ?? ""}>
                {c.status !== "in_collection" && (
                  <span className="mt-2 flex items-center gap-2 text-sm font-medium">
                    <StatusBadge status={c.status} /> {c.asking_price && formatMoney(c.asking_price, "USD")}
                  </span>
                )}
              </PegCard>
            ))}
          </ul>
        </Feature>

        <Feature title="Add a car in one tap" text="Find it in the catalog, or snap a photo of the card. The details fill in for you.">
          <ul className="space-y-3 p-4 sm:p-6">
            {CATALOG.map((c, i) => (
              <li key={c.id} className="flex items-center gap-3">
                <CarImage src={c.photo_url} alt="" className="h-12 w-16 shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="block truncate text-sm text-muted">{subtitle(c)}</span>
                </span>
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${i === 0 ? "bg-ok-soft text-ok" : "bg-accent-soft text-accent"}`}>
                  {i === 0 ? <CheckIcon width={18} height={18} /> : <PlusIcon width={18} height={18} />}
                </span>
              </li>
            ))}
          </ul>
        </Feature>

        <Feature title="Finish the set" text="See which cars are missing, and put them on your wishlist to hunt for.">
          <div className="p-4 sm:p-6">
            <p className="flex items-end justify-between gap-4 font-display text-2xl font-bold leading-none">
              {DEMO_SET.title}
              <span className="shrink-0 tabular-nums">
                {DEMO_SET.slots.filter((s) => s.owned).length} of {DEMO_SET.slots.length}
              </span>
            </p>
            <ul className="mt-5 grid grid-cols-5 gap-2">
              {DEMO_SET.slots.map((s) => (
                <li key={s.car.name} className="slot text-accent">
                  {s.owned ? (
                    <CarImage src={s.photo} alt="" className="slot-face bg-white" />
                  ) : (
                    <span className="slot-face slot-empty">
                      <HeartIcon fill="currentColor" />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </Feature>

        <Feature title="Trade with friends" text="See who has what you want, make an offer, then meet up and swap.">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 p-4 text-sm sm:p-6">
            {[TRADE.give[0], TRADE.get[0]].map((c, i) => (
              <div key={c.name} className={i ? "order-3 min-w-0" : "min-w-0"}>
                <p className="mb-2 text-muted">{i ? "You get" : "You give"}</p>
                <CarImage src={c.photo_url} alt="" className="aspect-[4/3] w-full rounded-xl" />
                <p className="mt-2 truncate font-medium">{c.name}</p>
              </div>
            ))}
            <TradeIcon className="order-2 text-accent" />
          </div>
        </Feature>

        <Feature title="Talk cars" text="Message friends privately, or join the community room. You can block and report.">
          <div className="space-y-2 p-4 sm:p-6">
            <Bubble mine={false} body="Anyone seen the new Silver Series yet?" />
            <Bubble mine={false} body="Two left on the pegs here!" />
            <div className="flex justify-end">
              <Bubble mine body="On my way 🏁" />
            </div>
          </div>
        </Feature>
      </ul>
    </section>
  );
}

function Feature({ title, text, wide, children }: { title: string; text: string; wide?: boolean; children: ReactNode }) {
  return (
    <li className={`card flex flex-col overflow-hidden ${wide ? "md:col-span-2" : ""}`}>
      <div className="p-4 pb-0 sm:p-6 sm:pb-0">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="mt-1 text-muted">{text}</p>
      </div>
      <div aria-hidden="true" className={wide ? "mt-4 sm:mt-6" : "flex flex-1 flex-col justify-center"}>
        {children}
      </div>
    </li>
  );
}
