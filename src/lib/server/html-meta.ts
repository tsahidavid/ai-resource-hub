/**
 * Minimal, dependency-free extractor for <title>, <meta> and <link> tags.
 * Input is untrusted HTML: we only read attribute strings, decode entities,
 * clamp lengths and keep http(s) URLs. Nothing from the page is executed or
 * rendered as HTML.
 */

export interface HtmlMeta {
  title: string | null;
  description: string | null;
  siteName: string | null;
  image: string | null;
  icon: string | null;
  canonical: string | null;
  author: string | null;
  publishedAt: string | null;
  lang: string | null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : "";
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

function parseAttrs(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([^\s=/>"']+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  // skip the tag name
  const body = tag.replace(/^<\s*[a-z]+/i, "");
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    const key = m[1].toLowerCase();
    if (!(key in attrs)) attrs[key] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return attrs;
}

const clean = (s: string | undefined | null, max: number) => {
  if (!s) return null;
  const v = s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return v ? v.slice(0, max) : null;
};

function absUrl(href: string | undefined, base: string): string | null {
  if (!href) return null;
  try {
    const u = new URL(href.trim(), base);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString().slice(0, 2048) : null;
  } catch {
    return null;
  }
}

export function parseHtmlMeta(html: string, baseUrl: string): HtmlMeta {
  const headEnd = html.search(/<\/head\s*>/i);
  const head = headEnd > 0 ? html.slice(0, headEnd) : html.slice(0, 300_000);

  const meta = new Map<string, string>();
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const a = parseAttrs(m[0]);
    const key = (a.property || a.name || a.itemprop || "").toLowerCase();
    if (key && a.content !== undefined && !meta.has(key)) meta.set(key, a.content);
  }

  let icon: string | null = null;
  let appleIcon: string | null = null;
  let canonical: string | null = null;
  for (const m of head.matchAll(/<link\b[^>]*>/gi)) {
    const a = parseAttrs(m[0]);
    const rel = (a.rel || "").toLowerCase().split(/\s+/);
    if (rel.includes("canonical")) canonical ??= absUrl(a.href, baseUrl);
    if (rel.includes("apple-touch-icon")) appleIcon ??= absUrl(a.href, baseUrl);
    else if (rel.includes("icon")) {
      const href = absUrl(a.href, baseUrl);
      // prefer png/svg over .ico when several exist
      if (href && (!icon || /\.(png|svg)(\?|$)/i.test(href))) icon = href;
    }
  }

  const titleTag = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const lang = html.match(/<html\b[^>]*\blang\s*=\s*["']?([a-z-]{2,10})/i)?.[1] ?? null;

  return {
    title: clean(meta.get("og:title") ?? meta.get("twitter:title") ?? (titleTag ? decodeEntities(titleTag) : null), 200),
    description: clean(meta.get("og:description") ?? meta.get("description") ?? meta.get("twitter:description"), 1000),
    siteName: clean(meta.get("og:site_name") ?? meta.get("application-name"), 120),
    image: absUrl(meta.get("og:image") ?? meta.get("og:image:url") ?? meta.get("twitter:image") ?? meta.get("twitter:image:src"), baseUrl),
    icon: appleIcon ?? icon ?? absUrl("/favicon.ico", baseUrl),
    canonical,
    author: clean(meta.get("author") ?? meta.get("article:author") ?? meta.get("twitter:creator"), 120),
    publishedAt: toIsoDate(clean(meta.get("article:published_time") ?? meta.get("og:published_time"), 40)),
    lang,
  };
}

/** Strips tags from a small trusted-shape snippet (oEmbed html) → plain text. */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s+/g, "\n")
    .trim();
}

/** Untrusted date strings become ISO timestamps or null (Postgres rejects anything else). */
function toIsoDate(v: string | null): string | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) && t > Date.UTC(1990, 0, 1) && t < Date.now() + 86_400_000 ? new Date(t).toISOString() : null;
}
