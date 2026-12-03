import type { Mutation } from "@/lib/domain/mutations";
import type { Library } from "@/lib/domain/types";

export type StorageMode = "local" | "supabase";

/** Binary attachments (screenshots). Ids are opaque strings owned by the adapter. */
export interface BlobStore {
  put(file: Blob, name: string): Promise<string>;
  url(id: string): Promise<string | null>;
  remove(id: string): Promise<void>;
}

export interface StorageAdapter {
  mode: StorageMode;
  /** null = nothing stored yet (first run) */
  load(): Promise<Library | null>;
  /** Persist one mutation. `next` is the library after applying it. */
  persist(mutation: Mutation, next: Library, prev: Library): Promise<void>;
  blobs: BlobStore;
  /** Optional: notify when data changed elsewhere (other tab / device). */
  onExternalChange?(cb: () => void): () => void;
}

/**
 * Placeholder while the auth session is being resolved in cloud mode: the app
 * renders its loading skeleton (never an empty or fake library) and nothing
 * can be written.
 */
export class PendingAdapter implements StorageAdapter {
  mode = "supabase" as const;
  load(): Promise<Library | null> {
    return new Promise(() => {});
  }
  async persist(): Promise<void> {
    throw new Error("עדיין לא מחובר");
  }
  blobs: BlobStore = {
    put: async () => {
      throw new Error("עדיין לא מחובר");
    },
    url: async () => null,
    remove: async () => {},
  };
}
