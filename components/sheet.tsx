"use client";

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const CloseContext = createContext<() => void>(() => {});
export const useCloseSheet = () => useContext(CloseContext);

// A panel over the page: slides up from the bottom on phones, sits in the middle on bigger screens.
// from: where on screen it grows out of (the card that was tapped).
// It's a native <dialog>, so Escape, keeping the keyboard inside and giving focus back all come for free.
export function Sheet({
  label,
  onClose,
  from,
  light,
  overlay,
  children,
}: {
  label: string;
  onClose: () => void;
  from?: DOMRect;
  light?: boolean; // looks like a store card: white in both themes
  overlay?: ReactNode; // full-screen decoration on top of the panel
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = dialog.current!;
    if (!d.open) d.showModal();
    if (!calm()) {
      const to = panel.current!.getBoundingClientRect();
      const start = from
        ? `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`
        : "translateY(40%)";
      panel.current!.animate([{ transform: start }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(0.32, 0.72, 0, 1)" });
    }
    return () => d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- opens once; `from` is only where it started
  }, []);

  const closing = useRef(false);
  async function close() {
    if (closing.current) return;
    closing.current = true;
    if (!calm()) await dialog.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: "forwards" }).finished.catch(() => {});
    dialog.current?.close();
    onClose();
  }

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      className="sheet"
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return; // a file picker inside was cancelled
        e.preventDefault();
        void close();
      }}
      onClick={(e) => e.target === e.currentTarget && void close()}
    >
      <CloseContext.Provider value={close}>
        <div ref={panel} data-theme={light ? "light" : undefined} className="sheet-panel">
          {children}
          <button type="button" onClick={() => void close()} aria-label="Close" className="sheet-close">
            <CloseIcon />
          </button>
        </div>
      </CloseContext.Provider>
      {overlay}
    </dialog>
  );
}
