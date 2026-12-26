"use client";

// Dashboard: your newest cars, big, on a strip of orange track
import Link from "next/link";
import { useRef, useState } from "react";
import { splitPhotos } from "@/lib/catalog-lines";
import { subtitle, type Car } from "@/lib/cars";
import { useGuest } from "./guest";
import { BackIcon, ChevronIcon } from "./icons";
import { calm } from "./sheet";
import { CarImage, CarName } from "./ui";

export function NewestTrack({ cars }: { cars: Car[] }) {
  const lane = useRef<HTMLUListElement>(null);
  const guest = useGuest();

  function go(by: 1 | -1) {
    const l = lane.current!;
    const n = l.children.length;
    const next = (Math.round(l.scrollLeft / l.clientWidth) + by + n) % n;
    l.scrollTo({ left: next * l.clientWidth, behavior: calm() ? "auto" : "smooth" });
  }

  return (
    <section aria-label="Newest cars" data-tour="track" className="showroom" data-theme="light">
      <ul ref={lane} className="lane" tabIndex={0} aria-label="Newest cars, scroll sideways">
        {cars.map((c, i) => (
          <li key={c.id}>
            {/* Visitors have no car page to open */}
            <Link href={guest ? "/collection" : `/cars/${c.id}`} className="lane-car" draggable={false}>
              <span className="lane-name">
                <span className="text-sm font-semibold text-accent sm:text-base">{i === 0 ? "Newest in your garage" : "Added recently"}</span>
                <CarName name={c.name} wrap className="mt-1 font-display text-3xl font-bold leading-[0.95] sm:text-5xl" />
                <span className="mt-1.5 block truncate text-muted">{subtitle(c)}</span>
              </span>
              <OnTrack car={c} first={i === 0} />
            </Link>
          </li>
        ))}
      </ul>
      {cars.length > 1 && (
        <div className="lane-arrows">
          <button type="button" onClick={() => go(-1)} aria-label="Previous car">
            <BackIcon />
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Next car">
            <ChevronIcon />
          </button>
        </div>
      )}
      <div className="track" />
    </section>
  );
}

type Box = { l: number; t: number; r: number; b: number; ratio: number };

// Photos have different amounts of white around the car. Find where the car really is,
// so its wheels sit on the track and every car is about the same size.
function findCar(img: HTMLImageElement): Box | null {
  const w = 120;
  const h = Math.round((w * img.naturalHeight) / img.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || !h) return null;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  let px: Uint8ClampedArray;
  try {
    px = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return null; // this host doesn't let us look at its photos
  }
  const dark = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return Math.min(px[i], px[i + 1], px[i + 2]) < 215; // soft shadows and off-white don't count
  };
  // Only photos on a white background: a snapshot of a shelf stays as it is
  const edge = [...Array(w).keys()].filter((x) => dark(x, 1) || dark(x, h - 2)).length;
  if (edge > w * 0.06) return null;
  const rows = [...Array(h).keys()].filter((y) => [...Array(w).keys()].filter((x) => dark(x, y)).length >= 3);
  const cols = [...Array(w).keys()].filter((x) => [...Array(h).keys()].filter((y) => dark(x, y)).length >= 2);
  if (rows.length < 8 || cols.length < 20) return null;
  return { l: cols[0] / w, r: (cols.at(-1)! + 1) / w, t: rows[0] / h, b: (rows.at(-1)! + 1) / h, ratio: w / h };
}

function OnTrack({ car, first }: { car: Car; first: boolean }) {
  const [box, setBox] = useState<Box | null | undefined>();
  const photos = car.photo_url ? splitPhotos(car.photo_url) : [];
  const single = photos.length === 1 && photos[0] && !/image[_ ]?not[_ ]?available/i.test(photos[0]) ? photos[0] : null;

  // 2-packs, cards, own snapshots and cars without a photo: shown whole, standing on the track
  if (!single || box === null)
    return (
      <span className="lane-photo">
        <CarImage src={car.photo_url} alt={car.name} className="h-full w-full !bg-transparent" />
      </span>
    );

  // The car fills the space in one direction and touches the bottom
  const style: React.CSSProperties = box
    ? (() => {
        const carRatio = ((box.r - box.l) / (box.b - box.t)) * box.ratio;
        return {
          "--car-ratio": carRatio,
          "--img-w": 1 / (box.r - box.l),
          "--img-l": -box.l / (box.r - box.l),
          "--img-b": (1 - box.b) / (box.b - box.t),
          "--img-h": 1 / (box.b - box.t),
        } as React.CSSProperties;
      })()
    : {};
  return (
    <span className={`lane-photo ${first ? "lane-roll" : ""}`}>
      <span className="lane-fit" style={style}>
        {/* eslint-disable-next-line @next/next/no-img-element -- photos come from Storage or the wiki CDN */}
        <img
          src={single}
          alt={car.name}
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
          draggable={false}
          ref={(el) => {
            // Already loaded before React took over
            if (el?.complete && el.naturalWidth && box === undefined) setBox(findCar(el));
          }}
          onLoad={(e) => box === undefined && setBox(findCar(e.currentTarget))}
          onError={() => setBox(null)}
          className={box ? "" : "opacity-0"}
        />
      </span>
    </span>
  );
}
