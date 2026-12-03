import "server-only";
import type { MetadataResult } from "@/lib/domain/metadata";
import type { LinkStatus, SourceKind } from "@/lib/domain/types";
export type { MetadataResult };
import { detectSourceKind, extractUrls, parseGithubRepo } from "@/lib/domain/url";
import { htmlToText, parseHtmlMeta } from "./html-meta";
import { safeFetch, UnsafeUrlError } from "./net";


function base(url: string, kind: SourceKind): MetadataResult {
  return {
    url,
    finalUrl: url,
    kind,
    title: null,
    description: null,
    siteName: null,
    image: null,
    favicon: null,
    author: null,
    text: null,
    mentionedUrls: [],
    publishedAt: null,
    github: null,
    linkStatus: "unknown",
    httpStatus: null,
    warning: null,
  };
}

const googleFavicon = (u: string) => `https://www.google.com/s2/favicons?domain=${encodeURIComponent(new URL(u).hostname)}&sz=64`;

function statusFrom(httpStatus: number, redirectedOffsite: boolean): LinkStatus {
  if (httpStatus === 401 || httpStatus === 403 || httpStatus === 429) return "blocked";
  if (httpStatus >= 400) return "broken";
  return redirectedOffsite ? "redirect" : "ok";
}

const sameSite = (a: string, b: string) =>
  new URL(a).hostname.replace(/^www\./, "") === new URL(b).hostname.replace(/^www\./, "");

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await safeFetch(url, { accept: "application/json", maxBytes: 300_000, timeoutMs: 7000 });
    if (res.status !== 200) return null;
    return JSON.parse(res.body) as T;
  } catch {
    return null;
  }
}

async function genericHtml(result: MetadataResult): Promise<MetadataResult> {
  const res = await safeFetch(result.url, { stopAt: "</head>", maxBytes: 1_500_000 });
  result.httpStatus = res.status;
  result.finalUrl = res.finalUrl;
  result.linkStatus = statusFrom(res.status, res.redirected && !sameSite(res.finalUrl, result.url));
  if (result.linkStatus === "blocked") {
    result.warning = "האתר חוסם גישה אוטומטית — אפשר להשלים את הפרטים ידנית.";
  }
  if (!/html|xml/i.test(res.contentType)) {
    result.warning ??= "הכתובת אינה עמוד HTML — לא חולצו פרטים.";
    result.favicon = googleFavicon(res.finalUrl);
    return result;
  }
  const meta = parseHtmlMeta(res.body, res.finalUrl);
  result.title = meta.title;
  result.description = meta.description;
  result.siteName = meta.siteName;
  result.image = meta.image;
  result.favicon = meta.icon ?? googleFavicon(res.finalUrl);
  result.author = meta.author;
  result.publishedAt = meta.publishedAt;
  if (result.linkStatus === "redirect") {
    result.warning = `הכתובת מפנה לאתר אחר: ${new URL(res.finalUrl).hostname}`;
  }
  return result;
}

async function github(result: MetadataResult, owner: string, repo: string): Promise<MetadataResult> {
  type Repo = {
    full_name: string;
    description: string | null;
    stargazers_count: number;
    topics?: string[];
    license?: { spdx_id?: string } | null;
    homepage?: string | null;
    html_url: string;
    owner?: { login: string };
    pushed_at?: string;
  };
  const data = await fetchJson<Repo>(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);
  if (data) {
    result.title = data.full_name.split("/")[1] ?? data.full_name;
    result.description = data.description;
    result.finalUrl = data.html_url;
    result.linkStatus = "ok";
    result.httpStatus = 200;
    result.author = data.owner?.login ?? owner;
    result.image = `https://opengraph.githubassets.com/1/${owner}/${repo}`;
    result.favicon = "https://github.githubassets.com/favicons/favicon.png";
    result.github = {
      owner,
      repo,
      stars: data.stargazers_count ?? null,
      topics: data.topics ?? [],
      license: data.license?.spdx_id && data.license.spdx_id !== "NOASSERTION" ? data.license.spdx_id : null,
      homepage: data.homepage || null,
    };
    return result;
  }
  // API rate-limited or unavailable: fall back to the public HTML page meta
  await genericHtml(result);
  result.github = { owner, repo, stars: null, topics: [], license: null, homepage: null };
  if (result.title?.startsWith("GitHub - ")) result.title = result.title.replace(/^GitHub - [^/]+\//, "").split(":")[0];
  return result;
}

async function youtube(result: MetadataResult): Promise<MetadataResult> {
  type OEmbed = { title?: string; author_name?: string; thumbnail_url?: string };
  const data = await fetchJson<OEmbed>(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(result.url)}`);
  if (!data) return genericHtml(result);
  result.title = data.title ?? null;
  result.author = data.author_name ?? null;
  result.image = data.thumbnail_url ?? null;
  result.favicon = "https://www.youtube.com/s/desktop/favicon.ico";
  result.linkStatus = "ok";
  result.httpStatus = 200;
  result.warning = "YouTube לא מספק תמלול דרך גישה ציבורית — הדבק תמלול או תיאור ידנית אם צריך.";
  return result;
}

async function xPost(result: MetadataResult): Promise<MetadataResult> {
  type OEmbed = { author_name?: string; html?: string; url?: string };
  const data = await fetchJson<OEmbed>(
    `https://publish.twitter.com/oembed?omit_script=1&dnt=true&url=${encodeURIComponent(result.url)}`,
  );
  if (!data?.html) {
    result.linkStatus = "blocked";
    result.warning = "לא ניתן לקרוא את הפוסט דרך oEmbed הציבורי — הדבק את הטקסט ידנית.";
    return result;
  }
  const text = htmlToText(data.html.replace(/<a [^>]*>(pic\.twitter\.com|t\.co)[^<]*<\/a>/gi, ""));
  result.text = text.slice(0, 5000);
  result.title = `${data.author_name ?? "X"}: ${text.split("\n")[0].slice(0, 120)}`;
  result.author = data.author_name ?? null;
  result.favicon = "https://abs.twimg.com/favicons/twitter.3.ico";
  result.linkStatus = "ok";
  result.httpStatus = 200;
  // anchors' hrefs inside the oEmbed (expanded where possible)
  const hrefs = [...data.html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((h) => !/twitter\.com|x\.com/.test(h));
  result.mentionedUrls = [...new Set([...extractUrls(text), ...hrefs])].slice(0, 30);
  return result;
}

async function instagram(result: MetadataResult): Promise<MetadataResult> {
  // Only the public, logged-out page is read. A redirect to login means the
  // content isn't public for us — we stop there and ask for manual input.
  try {
    const res = await safeFetch(result.url, { stopAt: "</head>", maxRedirects: 2 });
    result.httpStatus = res.status;
    if (/accounts\/login/.test(res.finalUrl) || res.status >= 400) throw new Error("login wall");
    const meta = parseHtmlMeta(res.body, res.finalUrl);
    result.title = meta.title;
    result.image = meta.image;
    result.favicon = "https://static.cdninstagram.com/rsrc.php/v3/yI/r/VsNE-OHk_8a.png";
    // og:description is typically: "N likes, M comments - handle on Date: "caption""
    const desc = meta.description ?? "";
    const caption = desc.match(/:\s*["“](.*)["”]\.?\s*$/s)?.[1] ?? null;
    const handle = desc.match(/-\s*([\w.]+)\s+on\s/)?.[1] ?? meta.title?.match(/@([\w.]+)/)?.[1] ?? null;
    result.author = handle ? `@${handle}` : null;
    result.text = caption;
    result.description = caption ? null : desc || null;
    result.mentionedUrls = caption ? extractUrls(caption) : [];
    result.linkStatus = "ok";
    if (!caption) result.warning = "אינסטגרם לא חשף את הכיתוב — הדבק כיתוב, תמלול או צילום מסך ידנית.";
  } catch {
    result.linkStatus = "blocked";
    result.warning = "אינסטגרם דורש התחברות לתוכן הזה. לא עוקפים את זה — הדבק כיתוב, תמלול או צילום מסך ידנית.";
  }
  return result;
}

export async function extractMetadata(rawUrl: string): Promise<MetadataResult> {
  const kind = detectSourceKind(rawUrl);
  const result = base(rawUrl, kind);
  try {
    const gh = parseGithubRepo(rawUrl);
    if (gh) return await github(result, gh.owner, gh.repo);
    if (kind === "youtube") return await youtube(result);
    if (kind === "x_post") return await xPost(result);
    if (kind === "instagram_post" || kind === "instagram_reel") return await instagram(result);
    return await genericHtml(result);
  } catch (e) {
    if (e instanceof UnsafeUrlError) throw e;
    result.linkStatus = "broken";
    result.warning =
      e instanceof Error && e.name === "TimeoutError"
        ? "האתר לא הגיב בזמן — אפשר להזין פרטים ידנית."
        : "לא ניתן היה להגיע לאתר — אפשר להזין פרטים ידנית.";
    return result;
  }
}

export async function checkLink(url: string): Promise<{ url: string; linkStatus: LinkStatus; httpStatus: number | null; finalUrl: string | null }> {
  try {
    let res = await safeFetch(url, { method: "HEAD", timeoutMs: 7000 });
    // many servers reject HEAD — retry as a tiny GET
    if (res.status === 405 || res.status === 501 || res.status === 403) {
      res = await safeFetch(url, { method: "GET", maxBytes: 4096, timeoutMs: 7000 });
    }
    return { url, linkStatus: statusFrom(res.status, res.redirected && !sameSite(res.finalUrl, url)), httpStatus: res.status, finalUrl: res.finalUrl };
  } catch (e) {
    if (e instanceof UnsafeUrlError) return { url, linkStatus: "broken", httpStatus: null, finalUrl: null };
    return { url, linkStatus: "broken", httpStatus: null, finalUrl: null };
  }
}
