import type { MetadataResult } from "@/lib/domain/metadata";
import type { LinkStatus } from "@/lib/domain/types";

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `שגיאה ${res.status}`);
  return data;
}

export const fetchMetadata = (url: string, signal?: AbortSignal) => post<MetadataResult>("/api/metadata", { url }, signal);

export interface LinkCheck {
  url: string;
  linkStatus: LinkStatus;
  httpStatus: number | null;
  finalUrl: string | null;
}

export async function checkLinks(urls: string[], onProgress?: (done: number) => void): Promise<LinkCheck[]> {
  const out: LinkCheck[] = [];
  for (let i = 0; i < urls.length; i += 20) {
    const { results } = await post<{ results: LinkCheck[] }>("/api/check-links", { urls: urls.slice(i, i + 20) });
    out.push(...results);
    onProgress?.(out.length);
  }
  return out;
}
