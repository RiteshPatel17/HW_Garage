"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { LINKS } from "@/components/navbar";
import { calm } from "@/components/sheet";

// Where a page sits: its tab first, then how deep it is ("/trades/new" comes after "/trades").
// Pages without a tab, like Add a car, come after them all.
const place = (path: string) => {
  const tab = LINKS.findIndex((l) => path.startsWith(l.href));
  return (tab < 0 ? LINKS.length : tab) * 10 + path.split("/").length;
};

let last: string | null = null; // the page before this one

// Pages slide in from the side you're heading to: right for a later tab or a page inside this one, left for back
export default function Template({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const page = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (last && last !== path && !calm()) {
      const from = place(path) < place(last) ? -24 : 24;
      page.current?.animate([{ opacity: 0, transform: `translateX(${from}px)` }, { opacity: 1, transform: "none" }], {
        duration: 260,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
    }
    last = path;
  }, [path]);

  return (
    <div ref={page} className="page">
      {children}
    </div>
  );
}
