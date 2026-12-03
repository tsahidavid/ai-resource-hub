import type { LinkStatus, SourceKind } from "./types";

/** Result of POST /api/metadata — shared by server and client. All strings are untrusted. */
export interface MetadataResult {
  url: string;
  finalUrl: string;
  kind: SourceKind;
  title: string | null;
  description: string | null;
  siteName: string | null;
  image: string | null;
  favicon: string | null;
  author: string | null;
  /** Caption / post text when the platform exposes it publicly (untrusted). */
  text: string | null;
  /** URLs found inside `text` */
  mentionedUrls: string[];
  publishedAt: string | null;
  github: { owner: string; repo: string; stars: number | null; topics: string[]; license: string | null; homepage: string | null } | null;
  linkStatus: LinkStatus;
  httpStatus: number | null;
  /** Human-readable Hebrew note when extraction was partial or blocked. */
  warning: string | null;
}
