import { makeSource } from "@/lib/domain/factory";
import type { MetadataResult } from "@/lib/domain/metadata";
import type { CaptureChannel, ContentSource } from "@/lib/domain/types";
import { coerceUrl, detectSourceKind, extractUrls } from "@/lib/domain/url";
import { fetchMetadata } from "./api";

/** Builds an inbox item from whatever the user shared (url and/or text), enriching it with metadata when reachable. */
export async function buildSource(input: { url?: string | null; text?: string | null; title?: string | null; via: CaptureChannel }): Promise<{ source: ContentSource; meta: MetadataResult | null }> {
  const text = (input.text ?? "").trim();
  const url = coerceUrl(input.url?.trim() || "") ?? (text ? extractUrls(text)[0] ?? null : null);
  const kind = url ? detectSourceKind(url) : "text";
  let meta: MetadataResult | null = null;
  if (url) {
    try {
      meta = await fetchMetadata(url);
    } catch {
      meta = null;
    }
  }
  const source = makeSource({
    kind,
    url,
    title: (input.title?.trim() || meta?.title || (url ? new URL(url).hostname.replace(/^www\./, "") : text.slice(0, 60)) || "פריט ללא כותרת").slice(0, 300),
    author: meta?.author ?? null,
    text: [text && text !== url ? text : "", meta?.text ?? ""].filter(Boolean).join("\n\n").slice(0, 50000),
    thumbnailUrl: meta?.image ?? null,
    publishedAt: meta?.publishedAt ?? null,
    capturedVia: input.via,
    notes: meta?.warning ?? "",
  });
  return { source, meta };
}
