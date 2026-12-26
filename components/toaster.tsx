"use client";

import { useEffect, useState } from "react";

// Small message at the bottom of the screen, with an optional button ("Undo")
type Toast = { text: string; action?: { label: string; run: () => void }; ms?: number };
const EVENT = "hw-toast";

export function toast(t: Toast) {
  window.dispatchEvent(new CustomEvent<Toast>(EVENT, { detail: t }));
}

export function Toaster() {
  const [item, setItem] = useState<{ id: number; t: Toast } | null>(null);

  useEffect(() => {
    let id = 0;
    const onToast = (e: Event) => setItem({ id: ++id, t: (e as CustomEvent<Toast>).detail });
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  useEffect(() => {
    if (!item) return;
    const timer = setTimeout(() => setItem(null), item.t.ms ?? 5000);
    return () => clearTimeout(timer);
  }, [item]);

  return (
    <div role="status" aria-live="polite" className="toast-spot">
      {item && (
        <div key={item.id} className="toast">
          <span className="min-w-0 flex-1">{item.t.text}</span>
          {item.t.action && (
            <button
              type="button"
              className="-my-2 -mr-2 h-11 shrink-0 rounded-lg px-3 font-bold text-[#ffa066] focus-visible:outline-2 focus-visible:outline-current"
              onClick={() => {
                item.t.action!.run();
                setItem(null);
              }}
            >
              {item.t.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
