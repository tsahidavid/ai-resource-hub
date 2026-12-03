import type { SourceKind } from "./types";

const TRACKING_PARAMS = /^(utm_[a-z]+|fbclid|gclid|igsh|igshid|si|ref|ref_src|mc_cid|mc_eid|_ga)$/i;

/** Adds https:// when the user typed a bare domain. Returns null when it can't be a web URL. */
export function coerceUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const withProto = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withProto);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/**
 * Canonical form used for duplicate detection:
 * lowercase host without www., no trailing slash, no hash, no tracking params,
 * protocol ignored.
 */
export function normalizeUrl(input: string): string {
  const coerced = coerceUrl(input);
  if (!coerced) return input.trim().toLowerCase();
  const u = new URL(coerced);
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const params = [...u.searchParams.entries()]
    .filter(([k]) => !TRACKING_PARAMS.test(k))
    .sort(([a], [b]) => a.localeCompare(b));
  const query = params.length ? `?${new URLSearchParams(params).toString()}` : "";
  let path = u.pathname.replace(/\/+$/, "");
  // GitHub & Instagram paths are case-insensitive for our purposes
  if (host === "github.com" || host.endsWith("instagram.com")) path = path.toLowerCase();
  return `${host}${path}${query}`;
}

export function hostnameOf(input: string): string {
  const coerced = coerceUrl(input);
  if (!coerced) return input;
  return new URL(coerced).hostname.replace(/^www\./, "");
}

/** Google's public favicon service — works for most sites, no key required. */
export function faviconFor(url: string): string | null {
  const coerced = coerceUrl(url);
  if (!coerced) return null;
  const host = new URL(coerced).hostname;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
}

const URL_RE = /\bhttps?:\/\/[^\s<>"'()[\]{}]+/gi;
// bare domains like "beui.dev" or "www.awwwards.com/sites" (TLD list kept practical)
const DOMAIN_RE =
  /\b(?:[a-z0-9-]+\.)+(?:com|dev|io|ai|so|app|design|studio|co|net|org|xyz|tools|site|website|page|me|il|co\.il|sh|gg|fm|tv|run|build|new|style|cc|ly)(?:\/[^\s<>"'()[\]{}]*)?/gi;

/** Extracts unique http(s) URLs and bare domains from free text (captions, transcripts). */
export function extractUrls(text: string): string[] {
  const found = new Map<string, string>();
  const add = (candidate: string) => {
    const cleaned = candidate.replace(/[.,;:!?…]+$/, "");
    const url = coerceUrl(cleaned);
    if (!url) return;
    const key = normalizeUrl(url);
    if (!found.has(key)) found.set(key, url);
  };
  const withoutUrls = text.replace(URL_RE, (m) => {
    add(m);
    return " ";
  });
  for (const m of withoutUrls.matchAll(DOMAIN_RE)) {
    const before = withoutUrls[(m.index ?? 0) - 1];
    if (before === "@") continue; // skip emails / handles
    add(m[0]);
  }
  return [...found.values()];
}

export function detectSourceKind(url: string | null): SourceKind {
  if (!url) return "text";
  const coerced = coerceUrl(url);
  if (!coerced) return "text";
  const u = new URL(coerced);
  const host = u.hostname.replace(/^www\./, "");
  if (host.endsWith("instagram.com")) {
    if (/^\/(reel|reels)\//.test(u.pathname)) return "instagram_reel";
    return "instagram_post";
  }
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be") return "youtube";
  if (host === "x.com" || host === "twitter.com" || host === "mobile.twitter.com") return "x_post";
  if (host === "github.com") return "github";
  return "article";
}

/** github.com/owner/repo → {owner, repo}; anything else → null */
export function parseGithubRepo(url: string): { owner: string; repo: string } | null {
  const coerced = coerceUrl(url);
  if (!coerced) return null;
  const u = new URL(coerced);
  if (u.hostname.replace(/^www\./, "") !== "github.com") return null;
  const [owner, repo] = u.pathname.split("/").filter(Boolean);
  if (!owner || !repo) return null;
  return { owner, repo: repo.replace(/\.git$/, "") };
}
