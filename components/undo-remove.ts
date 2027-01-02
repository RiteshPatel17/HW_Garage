"use client";

// Removed things leave the screen at once, but are only deleted when the Undo time is up
import { useEffect, useRef, useState } from "react";
import { toast } from "./toaster";

const UNDO_MS = 5000;

// del: the server action that really deletes
export function useUndoRemove(del: (id: string) => Promise<{ ok: boolean }>) {
  const [gone, setGone] = useState<string[]>([]);
  const waiting = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // Leaving the page counts as "no undo"
  useEffect(() => {
    const list = waiting.current;
    return () => {
      for (const [id, timer] of list) {
        clearTimeout(timer);
        void del(id);
      }
      list.clear();
    };
  }, [del]);

  const back = (id: string) => setGone((g) => g.filter((x) => x !== id));

  function remove({ id, name }: { id: string; name: string }) {
    setGone((g) => [...g, id]);
    waiting.current.set(
      id,
      setTimeout(async () => {
        waiting.current.delete(id);
        const { ok } = await del(id).catch(() => ({ ok: false }));
        if (ok) return;
        back(id);
        toast({ text: `Couldn't remove ${name}. Please try again.` });
      }, UNDO_MS),
    );
    toast({
      text: `Removed ${name}`,
      ms: UNDO_MS - 200,
      action: {
        label: "Undo",
        run: () => {
          clearTimeout(waiting.current.get(id));
          waiting.current.delete(id);
          back(id);
        },
      },
    });
  }

  return { gone, remove };
}
