"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { isSupabaseConfigured } from "@/lib/config";
import { buildStarterLibrary } from "@/lib/seed";
import { LocalAdapter } from "@/lib/storage/local-adapter";
import { LibraryStore } from "@/lib/store/library-store";
import type { StorageAdapter } from "@/lib/storage/adapter";

const StoreContext = createContext<LibraryStore | null>(null);

/**
 * Creates the store once per tab. In cloud mode the adapter is created by the
 * auth gate (it needs the signed-in user), and passed in via `adapter`.
 */
export function StoreProvider({ adapter, children }: { adapter?: StorageAdapter; children: React.ReactNode }) {
  const [store] = useState(() => new LibraryStore(adapter ?? new LocalAdapter(), buildStarterLibrary));
  useEffect(() => {
    void store.init();
    return () => store.destroy();
  }, [store]);
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): LibraryStore {
  const s = useContext(StoreContext);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  return s;
}

export function useStoreState() {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, store.getState, store.getServerState);
}

export function useLibrary() {
  return useStoreState().library;
}

export { isSupabaseConfigured };
