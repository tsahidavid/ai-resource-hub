import { makeActivity } from "@/lib/domain/factory";
import { applyMutation, type Mutation } from "@/lib/domain/mutations";
import { EMPTY_LIBRARY, type ActivityType, type Library } from "@/lib/domain/types";
import type { StorageAdapter, StorageMode } from "@/lib/storage/adapter";

export interface StoreState {
  status: "loading" | "ready" | "error";
  library: Library;
  mode: StorageMode;
  error: string | null;
  sync: "idle" | "saving" | "saved" | "error";
  syncError: string | null;
  lastSavedAt: number | null;
  /** True on first run in cloud mode with an empty library (offer the starter pack). */
  isEmpty: boolean;
}

type Listener = () => void;

/**
 * Local-first store: mutations apply instantly in memory (optimistic UI) and
 * are persisted through the adapter in order. A failed write keeps the local
 * state, flags the error and offers a reload from storage.
 */
export class LibraryStore {
  private state: StoreState;
  private listeners = new Set<Listener>();
  private queue: Promise<void> = Promise.resolve();
  private pending = 0;
  private unsubscribeExternal?: () => void;
  private initPromise?: Promise<void>;
  /** Snapshot used for SSR and hydration — must not change, or hydration of late-streaming segments mismatches. */
  private readonly initial: StoreState;

  constructor(
    private adapter: StorageAdapter,
    private seed: () => Library,
  ) {
    this.state = {
      status: "loading",
      library: EMPTY_LIBRARY,
      mode: adapter.mode,
      error: null,
      sync: "idle",
      syncError: null,
      lastSavedAt: null,
      isEmpty: false,
    };
    this.initial = this.state;
  }

  getState = () => this.state;
  getServerState = () => this.initial;
  get blobs() {
    return this.adapter.blobs;
  }

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  private set(patch: Partial<StoreState>) {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l();
  }

  /** Idempotent (React StrictMode mounts twice). */
  init() {
    this.initPromise ??= this.doInit();
    this.attachExternal();
    return this.initPromise;
  }

  private attachExternal() {
    if (this.unsubscribeExternal || !this.adapter.onExternalChange) return;
    this.unsubscribeExternal = this.adapter.onExternalChange(() => void this.reload());
  }

  private async doInit() {
    try {
      let lib = await this.adapter.load();
      let isEmpty = false;
      if (!lib) {
        if (this.adapter.mode === "local") {
          // first run in local mode: start with the verified starter library
          lib = this.seed();
          await this.adapter.persist({ type: "library.replace", library: lib }, lib, EMPTY_LIBRARY);
        } else {
          lib = EMPTY_LIBRARY;
          isEmpty = true;
        }
      } else if (this.adapter.mode === "supabase") {
        isEmpty = lib.resources.length === 0 && lib.categories.length === 0;
      }
      this.set({ status: "ready", library: lib, isEmpty, error: null });
    } catch (e) {
      this.set({ status: "error", error: e instanceof Error ? e.message : "טעינת הספרייה נכשלה" });
    }
  }

  async reload() {
    if (this.pending > 0) return; // don't clobber unsaved local writes
    try {
      const lib = await this.adapter.load();
      if (lib) this.set({ library: lib, sync: "idle", syncError: null });
    } catch {
      /* keep current state */
    }
  }

  dispatch(m: Mutation) {
    const prev = this.state.library;
    const next = applyMutation(prev, m);
    if (next === prev) return;
    this.pending++;
    this.set({ library: next, sync: "saving", isEmpty: false });
    this.queue = this.queue
      .then(() => this.adapter.persist(m, next, prev))
      .then(() => {
        this.pending--;
        if (this.pending === 0) this.set({ sync: "saved", syncError: null, lastSavedAt: Date.now() });
      })
      .catch((e: unknown) => {
        this.pending--;
        this.set({ sync: "error", syncError: e instanceof Error ? e.message : "השמירה נכשלה" });
      });
  }

  track(type: ActivityType, entityId: string | null, label: string) {
    this.dispatch({ type: "activity.add", entry: makeActivity(type, entityId, label) });
  }

  /** Marks a resource as used (opened its site) — feeds "recently used". */
  markUsed(resourceId: string) {
    const r = this.state.library.resources.find((x) => x.id === resourceId);
    if (!r) return;
    this.dispatch({ type: "resource.patch", id: resourceId, patch: { lastUsedAt: new Date().toISOString() } });
    this.track("resource.opened", resourceId, r.name);
  }

  loadStarter() {
    const starter = this.seed();
    this.dispatch({ type: "library.replace", library: { ...starter, activity: this.state.library.activity } });
  }

  /** Resolves once every queued write has finished (used before export / navigation). */
  flush() {
    return this.queue;
  }

  destroy() {
    this.unsubscribeExternal?.();
    this.unsubscribeExternal = undefined;
  }
}
