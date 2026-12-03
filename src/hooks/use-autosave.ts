"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Buffers rapid edits (typing) and commits them after a short pause, on blur,
 * when the tab is hidden, and on unmount — so nothing typed is ever lost and
 * storage isn't hit on every keystroke.
 */
export function useAutosave<T extends object>(commit: (patch: Partial<T>) => void, delay = 600) {
  const [pending, setPending] = useState<Partial<T>>({});
  const ref = useRef<Partial<T>>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const commitRef = useRef(commit);
  useEffect(() => {
    commitRef.current = commit;
  });

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const p = ref.current;
    if (!Object.keys(p).length) return;
    ref.current = {};
    setPending({});
    commitRef.current(p);
  }, []);

  const change = useCallback(
    (patch: Partial<T>, immediate = false) => {
      ref.current = { ...ref.current, ...patch };
      setPending(ref.current);
      clearTimeout(timer.current);
      if (immediate) flush();
      else timer.current = setTimeout(flush, delay);
    },
    [delay, flush],
  );

  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  return { pending, change, flush, dirty: Object.keys(pending).length > 0 };
}
