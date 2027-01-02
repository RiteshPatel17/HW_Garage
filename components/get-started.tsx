"use client";

// Dashboard, for the first two weeks: things to try. Steps tick themselves off.
import Link from "next/link";
import { CheckIcon, ChevronIcon, CloseIcon } from "./icons";
import { useStartClosed } from "./stats-panel";

export type Step = { title: string; text: string; href: string; done: boolean };

export function GetStarted({ steps }: { steps: Step[] }) {
  const [closed, setClosed] = useStartClosed();
  const done = steps.filter((s) => s.done).length;
  if (closed || done === steps.length) return null;
  return (
    <section aria-labelledby="start-title" className="card mt-8 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 id="start-title" className="font-semibold">
          Get started <span className="font-normal text-muted">· {done} of {steps.length} done</span>
        </h2>
        <button type="button" aria-label="Hide Get started" className="icon-btn -my-2 -mr-2 shrink-0" onClick={() => setClosed(true)}>
          <CloseIcon width={18} height={18} />
        </button>
      </div>
      <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
        {steps.map((s) => (
          <li key={s.title}>
            <Link href={s.href} className="group flex items-center gap-3 rounded-xl py-2.5">
              <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${s.done ? "bg-ok-soft text-ok" : "border-2 border-line"}`}>
                {s.done && <CheckIcon width={16} height={16} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block font-medium group-hover:text-accent ${s.done ? "text-muted line-through" : ""}`}>
                  {s.title}
                  {s.done && <span className="sr-only">, done</span>}
                </span>
                <span className="block text-sm text-muted">{s.text}</span>
              </span>
              {!s.done && <ChevronIcon width={18} height={18} className="shrink-0 text-subtle" />}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
