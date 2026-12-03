import { createStore, del, get, set } from "idb-keyval";
import { librarySchema } from "@/lib/domain/schema";
import type { Library } from "@/lib/domain/types";
import { newId } from "@/lib/domain/factory";
import type { BlobStore, StorageAdapter } from "./adapter";

export const LOCAL_KEY = "ai-hub:library:v1";

/**
 * Local mode: the whole library is one JSON document in localStorage
 * (a few hundred resources ≈ 200–400 KB, well under the ~5 MB quota).
 * Screenshots go to IndexedDB, which has a far larger quota.
 */
export class LocalAdapter implements StorageAdapter {
  mode = "local" as const;
  private idb = typeof indexedDB !== "undefined" ? createStore("ai-hub-blobs", "blobs") : undefined;
  private objectUrls = new Map<string, string>();

  async load(): Promise<Library | null> {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return null;
    try {
      const parsed = librarySchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data as Library;
      // keep the broken copy so nothing is lost, then start clean
      localStorage.setItem(`${LOCAL_KEY}:corrupt:${Date.now()}`, raw);
      console.error("Stored library failed validation", parsed.error.issues.slice(0, 5));
      return null;
    } catch {
      localStorage.setItem(`${LOCAL_KEY}:corrupt:${Date.now()}`, raw);
      return null;
    }
  }

  async persist(_m: unknown, next: Library): Promise<void> {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
    } catch (e) {
      throw new Error(
        e instanceof DOMException && e.name === "QuotaExceededError"
          ? "האחסון המקומי בדפדפן מלא. ייצא גיבוי ועבור למצב ענן (Supabase)."
          : "השמירה המקומית נכשלה",
      );
    }
  }

  onExternalChange(cb: () => void) {
    const handler = (e: StorageEvent) => {
      if (e.key === LOCAL_KEY) cb();
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }

  blobs: BlobStore = {
    put: async (file) => {
      if (!this.idb) throw new Error("IndexedDB לא זמין בדפדפן הזה");
      const id = `local:${newId()}`;
      await set(id, file, this.idb);
      return id;
    },
    url: async (id) => {
      if (!this.idb) return null;
      const cached = this.objectUrls.get(id);
      if (cached) return cached;
      const blob = await get<Blob>(id, this.idb);
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      this.objectUrls.set(id, url);
      return url;
    },
    remove: async (id) => {
      if (!this.idb) return;
      await del(id, this.idb);
      const url = this.objectUrls.get(id);
      if (url) URL.revokeObjectURL(url);
      this.objectUrls.delete(id);
    },
  };
}
