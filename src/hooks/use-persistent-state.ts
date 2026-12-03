"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Per-device UI preference stored in localStorage (view mode, sort…). SSR-safe. */
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function usePersistentState<T extends string | number | boolean>(key: string, fallback: T) {
  const fullKey = `ai-hub:pref:${key}`;
  const subscribe = useCallback((cb: () => void) => {
    listeners.add(cb);
    window.addEventListener("storage", cb);
    return () => {
      listeners.delete(cb);
      window.removeEventListener("storage", cb);
    };
  }, []);
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(fullKey),
    () => null,
  );
  let value = fallback;
  if (raw !== null) {
    try {
      value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
  }
  const set = useCallback(
    (v: T) => {
      localStorage.setItem(fullKey, JSON.stringify(v));
      emit();
    },
    [fullKey],
  );
  return [value, set] as const;
}
