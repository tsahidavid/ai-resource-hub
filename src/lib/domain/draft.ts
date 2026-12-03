import { suggest } from "./classifier";
import { makeResource } from "./factory";
import type { MetadataResult } from "./metadata";
import type { Category, Resource } from "./types";
import { faviconFor, hostnameOf, parseGithubRepo } from "./url";

export interface Draft {
  resource: Resource;
  /** category ids that came from auto-suggestion (shown with a hint) */
  suggestedCategoryIds: string[];
  warning: string | null;
}

/** Builds an editable resource draft from extracted metadata + rule-based suggestions. */
export function draftFromMetadata(url: string, meta: MetadataResult | null, categories: Category[]): Draft {
  const gh = meta?.github ?? (parseGithubRepo(url) ? { ...parseGithubRepo(url)!, stars: null, topics: [], license: null, homepage: null } : null);
  const s = suggest({
    url,
    title: meta?.title ?? undefined,
    description: [meta?.description, meta?.siteName].filter(Boolean).join(" "),
    topics: gh?.topics,
    isGithubRepo: Boolean(gh),
  });
  const bySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const suggestedCategoryIds = s.categorySlugs.map((slug) => bySlug.get(slug)).filter((x): x is string => Boolean(x));

  const fallbackName = gh ? gh.repo : hostnameOf(url).split(".")[0].replace(/^\w/, (c) => c.toUpperCase());
  const name = cleanTitle(meta?.title ?? "", meta?.siteName ?? null) || fallbackName;

  const resource = makeResource({
    name,
    url: gh ? `https://github.com/${gh.owner}/${gh.repo}` : (meta?.finalUrl && meta.linkStatus === "ok" ? meta.finalUrl : url),
    githubUrl: gh ? `https://github.com/${gh.owner}/${gh.repo}` : null,
    faviconUrl: meta?.favicon ?? faviconFor(url),
    imageUrl: meta?.image ?? null,
    descriptionOriginal: meta?.description ?? "",
    type: s.type,
    pricing: s.pricing,
    openSource: gh ? true : s.openSource,
    license: gh?.license ?? null,
    compat: s.compat,
    categoryIds: suggestedCategoryIds,
    tags: s.tags,
    links: gh?.homepage ? [{ label: "אתר", url: gh.homepage }] : [],
    linkStatus: meta?.linkStatus ?? "unknown",
    lastVerifiedAt: meta && meta.linkStatus !== "unknown" ? new Date().toISOString() : null,
    verification: "unverified",
    verificationNote: gh?.stars != null ? `★${gh.stars.toLocaleString("en-US")} ב-GitHub בזמן ההוספה` : null,
  });
  return { resource, suggestedCategoryIds, warning: meta?.warning ?? null };
}

/** "Beui – Animated components | Beui" → "Beui – Animated components"; keeps it short. */
export function cleanTitle(title: string, siteName: string | null): string {
  let t = title.trim();
  if (!t) return "";
  // prefer the site name when the title is a long tagline
  const parts = t.split(/\s[|–—·:-]\s/);
  if (siteName && parts.some((p) => p.trim().toLowerCase() === siteName.trim().toLowerCase())) return siteName.trim();
  if (parts.length > 1 && parts[0].length <= 40) t = parts[0];
  return t.slice(0, 80);
}
