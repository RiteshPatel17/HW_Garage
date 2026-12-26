"use client";

import { startTour } from "./tour";

// On top of every page for visitors, so nobody mistakes the sample cars for real data
export function SampleNote() {
  return (
    <div className="mb-6 flex items-center gap-2 rounded-2xl bg-raised py-1.5 pl-4 pr-1.5 text-sm">
      <p className="min-w-0 flex-1 py-1">These are sample cars. Sign up to hang your own.</p>
      <button type="button" onClick={startTour} className="btn shrink-0 px-3 text-accent hover:bg-bg">
        Take the tour
      </button>
    </div>
  );
}
