import Papa from "papaparse";
import { makeCategory, makeResource, nowIso } from "./factory";
import { librarySchema } from "./schema";
import type { Category, Compat, Library, Pricing, Resource, ResourceStatus, ResourceType } from "./types";
import { COMPAT, PRICING, RESOURCE_STATUS, RESOURCE_TYPES } from "./types";
import { coerceUrl, normalizeUrl } from "./url";

/* ─────────────────────────── export ─────────────────────────── */

export function exportJson(lib: Library): string {
  return JSON.stringify({ ...lib, exportedAt: nowIso(), app: "ai-resource-hub" }, null, 2);
}

const CSV_COLUMNS = [
  "name",
  "url",
  "description_he",
  "description_original",
  "categories",
  "tags",
  "type",
  "pricing",
  "status",
  "rating",
  "favorite",
  "open_source",
  "compat",
  "github_url",
  "use_cases",
  "notes",
  "verification",
  "created_at",
] as const;

/** CSV-injection guard: cells starting with = + - @ are prefixed with ' for spreadsheet apps. */
function safeCell(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

export function exportCsv(lib: Library): string {
  const catName = new Map(lib.categories.map((c) => [c.id, c.name]));
  const rows = lib.resources.map((r) => [
    r.name,
    r.url,
    r.descriptionHe,
    r.descriptionOriginal,
    r.categoryIds.map((id) => catName.get(id)).filter(Boolean).join(" | "),
    r.tags.join(" | "),
    r.type,
    r.pricing,
    r.status,
    r.rating ?? "",
    r.favorite ? "yes" : "",
    r.openSource === null ? "" : r.openSource ? "yes" : "no",
    r.compat.join(" | "),
    r.githubUrl ?? "",
    r.useCases.join(" | "),
    r.notes,
    r.verification,
    r.createdAt,
  ]);
  const body = Papa.unparse({ fields: [...CSV_COLUMNS], data: rows.map((row) => row.map((c) => safeCell(String(c)))) });
  return `﻿${body}`; // BOM so Excel opens Hebrew as UTF-8
}

/* ─────────────────────────── import ─────────────────────────── */

export interface ImportIssue {
  row?: number;
  message: string;
}

export function parseBackupJson(text: string): { library: Library | null; issues: ImportIssue[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { library: null, issues: [{ message: "הקובץ אינו JSON תקין" }] };
  }
  const parsed = librarySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      library: null,
      issues: parsed.error.issues.slice(0, 20).map((i) => ({ message: `${i.path.join(".")}: ${i.message}` })),
    };
  }
  return { library: parsed.data as Library, issues: [] };
}

const splitList = (v: string | undefined) =>
  (v ?? "")
    .split(/\s*[|;]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

const yes = (v: string | undefined) => /^(yes|true|1|כן|v|x)$/i.test((v ?? "").trim());

/**
 * Parses a CSV of resources. Accepts our export format, and is forgiving with
 * headers (case-insensitive, Hebrew aliases for the main columns).
 * Unknown categories are created.
 */
export function parseResourcesCsv(
  text: string,
  existingCategories: Category[],
): { resources: Resource[]; newCategories: Category[]; issues: ImportIssue[] } {
  const aliases: Record<string, string> = {
    שם: "name",
    title: "name",
    כתובת: "url",
    link: "url",
    קישור: "url",
    תיאור: "description_he",
    description: "description_he",
    קטגוריות: "categories",
    category: "categories",
    תגיות: "tags",
    הערות: "notes",
  };
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => {
      const k = h.trim().toLowerCase().replace(/\s+/g, "_");
      return aliases[k] ?? aliases[h.trim()] ?? k;
    },
  });
  const issues: ImportIssue[] = parsed.errors.slice(0, 10).map((e) => ({ row: (e.row ?? 0) + 2, message: e.message }));
  const byName = new Map(existingCategories.map((c) => [c.name.trim().toLowerCase(), c]));
  const bySlug = new Map(existingCategories.map((c) => [c.slug, c]));
  const newCategories: Category[] = [];
  const resources: Resource[] = [];

  parsed.data.forEach((row, i) => {
    const rowNo = i + 2;
    const url = coerceUrl(row.url ?? "");
    const name = (row.name ?? "").trim();
    if (!url) return issues.push({ row: rowNo, message: "חסרה כתובת URL תקינה — השורה דולגה" });
    const categoryIds = splitList(row.categories).map((label) => {
      const key = label.toLowerCase();
      const found = byName.get(key) ?? bySlug.get(key);
      if (found) return found.id;
      const created = makeCategory({ name: label });
      byName.set(key, created);
      newCategories.push(created);
      return created.id;
    });
    const rating = Number(row.rating);
    resources.push(
      makeResource({
        name: name || new URL(url).hostname.replace(/^www\./, ""),
        url,
        descriptionHe: (row.description_he ?? "").slice(0, 2000),
        descriptionOriginal: (row.description_original ?? "").slice(0, 2000),
        categoryIds,
        tags: splitList(row.tags).map((t) => t.toLowerCase()).slice(0, 30),
        type: (RESOURCE_TYPES as readonly string[]).includes(row.type) ? (row.type as ResourceType) : "other",
        pricing: (PRICING as readonly string[]).includes(row.pricing) ? (row.pricing as Pricing) : "unknown",
        status: (RESOURCE_STATUS as readonly string[]).includes(row.status) ? (row.status as ResourceStatus) : "untested",
        rating: rating >= 1 && rating <= 5 ? Math.round(rating) : null,
        favorite: yes(row.favorite),
        openSource: row.open_source ? yes(row.open_source) : null,
        compat: splitList(row.compat).filter((c): c is Compat => (COMPAT as readonly string[]).includes(c)),
        githubUrl: coerceUrl(row.github_url ?? "") ,
        useCases: splitList(row.use_cases),
        notes: (row.notes ?? "").slice(0, 20000),
        verification: "unverified",
      }),
    );
  });

  return { resources, newCategories, issues };
}

/* ─────────────────────────── merge ─────────────────────────── */

export interface MergeStats {
  added: number;
  duplicates: number;
  categoriesAdded: number;
  collectionsAdded: number;
  workflowsAdded: number;
  sourcesAdded: number;
}

/**
 * Merges an incoming library into the current one without creating duplicates:
 * resources dedupe by normalized URL, categories by slug/name, everything else by id.
 * Incoming category ids are remapped onto existing ones.
 */
export function mergeLibraries(current: Library, incoming: Library): { library: Library; stats: MergeStats } {
  const stats: MergeStats = { added: 0, duplicates: 0, categoriesAdded: 0, collectionsAdded: 0, workflowsAdded: 0, sourcesAdded: 0 };

  const catMap = new Map<string, string>(); // incoming id → final id
  const categories = current.categories.slice();
  for (const c of incoming.categories) {
    const match = categories.find(
      (x) => x.id === c.id || x.slug === c.slug || x.name.trim().toLowerCase() === c.name.trim().toLowerCase(),
    );
    if (match) catMap.set(c.id, match.id);
    else {
      categories.push(c);
      catMap.set(c.id, c.id);
      stats.categoriesAdded++;
    }
  }

  const resMap = new Map<string, string>();
  const byUrl = new Map(current.resources.map((r) => [normalizeUrl(r.url), r.id]));
  const byId = new Set(current.resources.map((r) => r.id));
  const resources = current.resources.slice();
  for (const r of incoming.resources) {
    const dupe = byUrl.get(normalizeUrl(r.url)) ?? (byId.has(r.id) ? r.id : undefined);
    if (dupe) {
      resMap.set(r.id, dupe);
      stats.duplicates++;
      continue;
    }
    const next = { ...r, categoryIds: r.categoryIds.map((id) => catMap.get(id) ?? id).filter((id) => categories.some((c) => c.id === id)) };
    resources.push(next);
    byUrl.set(normalizeUrl(r.url), r.id);
    resMap.set(r.id, r.id);
    stats.added++;
  }
  const remapRes = (ids: string[]) => [...new Set(ids.map((id) => resMap.get(id) ?? id))].filter((id) => resources.some((r) => r.id === id));

  const has = <T extends { id: string }>(list: T[], id: string) => list.some((x) => x.id === id);
  const collections = current.collections.slice();
  for (const c of incoming.collections) {
    if (has(collections, c.id)) continue;
    collections.push({ ...c, resourceIds: remapRes(c.resourceIds) });
    stats.collectionsAdded++;
  }
  const workflows = current.workflows.slice();
  for (const w of incoming.workflows) {
    if (has(workflows, w.id)) continue;
    workflows.push({ ...w, steps: w.steps.map((s) => ({ ...s, resourceIds: remapRes(s.resourceIds) })) });
    stats.workflowsAdded++;
  }
  const sources = current.sources.slice();
  for (const s of incoming.sources) {
    if (has(sources, s.id)) continue;
    sources.push({ ...s, links: s.links.map((l) => ({ ...l, resourceId: resMap.get(l.resourceId) ?? l.resourceId })).filter((l) => resources.some((r) => r.id === l.resourceId)) });
    stats.sourcesAdded++;
  }

  return {
    library: { ...current, categories, resources, collections, workflows, sources },
    stats,
  };
}

export function findDuplicate(resources: Resource[], url: string, ignoreId?: string): Resource | undefined {
  const key = normalizeUrl(url);
  return resources.find((r) => r.id !== ignoreId && (normalizeUrl(r.url) === key || (r.githubUrl && normalizeUrl(r.githubUrl) === key)));
}
