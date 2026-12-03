import { COMPAT_LABEL, PRICING_LABEL, STATUS_LABEL, TYPE_LABEL } from "./labels";
import type { Category, Compat, Pricing, Resource, ResourceStatus, ResourceType, Verification } from "./types";

/* ─────────────────────────── normalization ─────────────────────────── */

const NIQQUD = /[֑-ׇ]/g;
const FINALS: Record<string, string> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

/** Lowercase, strip niqqud/diacritics, unify Hebrew final letters and punctuation. */
export function normalizeText(input: string): string {
  return input
    .normalize("NFKD")
    .replace(NIQQUD, "")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[ךםןףץ]/g, (c) => FINALS[c] ?? c)
    .replace(/[״"׳'`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function tokenize(input: string): string[] {
  return normalizeText(input).split(" ").filter(Boolean);
}

const HEB_PREFIXES = ["וה", "וב", "ול", "ומ", "וש", "שה", "שב", "של", "מה", "לה", "בה", "כש", "ה", "ו", "ב", "ל", "מ", "ש", "כ"];
const isHebrew = (t: string) => /[א-ת]/.test(t);

/** Hebrew attaches prepositions to words: "לאנימציות" → ["לאנימציות", "אנימציות"]. */
export function tokenVariants(token: string): string[] {
  const out = new Set([token]);
  if (isHebrew(token)) {
    for (const p of HEB_PREFIXES) {
      if (token.startsWith(p) && token.length - p.length >= 2) out.add(token.slice(p.length));
    }
    // plural / feminine endings → stem
    for (const v of [...out]) {
      for (const suf of ["ים", "ות", "ה"]) {
        if (v.endsWith(suf) && v.length - suf.length >= 3) out.add(v.slice(0, -suf.length));
      }
    }
  } else if (token.length > 4 && token.endsWith("s")) {
    out.add(token.slice(0, -1));
  }
  return [...out];
}

/**
 * Cross-language synonyms (Hebrew ↔ English ↔ jargon). Each group is matched
 * as one concept, so "אנימציה" finds "motion" and "framer-motion".
 */
const SYNONYM_GROUPS: string[][] = [
  ["אנימציה", "אנימציות", "animation", "animations", "motion", "תנועה", "מושן", "transitions", "מעברים"],
  ["השראה", "inspiration", "gallery", "גלריה", "showcase", "רפרנס", "reference"],
  ["קומפוננט", "קומפוננטים", "רכיב", "רכיבים", "component", "components", "ui", "ממשק", "blocks", "בלוקים"],
  ["פונט", "פונטים", "גופן", "גופנים", "font", "fonts", "typography", "טיפוגרפיה", "typeface"],
  ["דף נחיתה", "נחיתה", "landing", "landing page", "לנדינג"],
  ["אתר", "אתרים", "website", "websites", "site", "web"],
  ["וידאו", "סרטון", "סרטונים", "video", "reel", "רילס"],
  ["תמונה", "תמונות", "image", "images", "photo"],
  ["אוטומציה", "אוטומציות", "automation", "automations", "workflow", "make", "n8n", "zapier"],
  ["סוכן", "סוכנים", "agent", "agents"],
  ["שיווק", "marketing", "ads", "פרסום", "קמפיין"],
  ["מחקר", "research"],
  ["עיצוב", "design", "designer"],
  ["חינמי", "חינם", "free", "open source", "קוד פתוח"],
  ["תבנית", "תבניות", "template", "templates", "prompt", "prompts", "פרומפט", "פרומפטים"],
  ["דיאגרמה", "דיאגרמות", "diagram", "diagrams", "תרשים"],
  ["skill", "skills", "סקיל", "סקילים", "plugin", "פלאגין"],
  ["claude code", "claude", "קלוד"],
  ["דשבורד", "dashboard", "dashboards"],
];

const SYNONYMS = (() => {
  const map = new Map<string, Set<string>>();
  for (const group of SYNONYM_GROUPS) {
    const normalized = group.map(normalizeText);
    for (const word of normalized) {
      const set = map.get(word) ?? new Set<string>();
      for (const w of normalized) if (w !== word) set.add(w);
      map.set(word, set);
    }
  }
  return map;
})();

/* ─────────────────────────── index & scoring ─────────────────────────── */

interface Field {
  text: string;
  weight: number;
}

export interface SearchDoc {
  id: string;
  fields: Field[];
  /** all tokens of all fields, for fast prefix lookup */
  tokens: string[];
  joined: string;
}

export function buildResourceDoc(r: Resource, categoriesById: Map<string, Category>): SearchDoc {
  const cats = r.categoryIds.map((id) => categoriesById.get(id)?.name ?? "").join(" ");
  const fields: Field[] = [
    { text: r.name, weight: 8 },
    { text: r.tags.join(" "), weight: 4 },
    { text: cats, weight: 4 },
    { text: r.useCases.join(" "), weight: 3 },
    { text: `${r.descriptionHe} ${r.descriptionOriginal}`, weight: 2 },
    { text: `${TYPE_LABEL[r.type]} ${PRICING_LABEL[r.pricing]} ${STATUS_LABEL[r.status]} ${r.compat.map((c) => COMPAT_LABEL[c]).join(" ")}`, weight: 1.5 },
    { text: `${r.notes} ${r.pros.join(" ")} ${r.cons.join(" ")}`, weight: 1 },
    { text: r.url.replace(/^https?:\/\//, ""), weight: 1 },
  ];
  const normalizedFields = fields.map((f) => ({ ...f, text: normalizeText(f.text) }));
  const joined = normalizedFields.map((f) => f.text).join(" ");
  return { id: r.id, fields: normalizedFields, tokens: joined.split(" ").filter(Boolean), joined };
}

function termScore(doc: SearchDoc, term: string): number {
  let best = 0;
  for (const f of doc.fields) {
    if (!f.text) continue;
    if (f.text === term) best = Math.max(best, f.weight * 3);
    else if (term.includes(" ") ? f.text.includes(term) : f.text.split(" ").some((t) => t === term))
      best = Math.max(best, f.weight * 2);
    else if (f.text.split(" ").some((t) => t.startsWith(term))) best = Math.max(best, f.weight * 1.4);
    else if (term.length >= 3 && f.text.includes(term)) best = Math.max(best, f.weight);
  }
  return best;
}

/**
 * Scores a doc for a query. Every query token must match (via a variant or a
 * synonym) for the doc to count — AND semantics feel right for filtering.
 */
export function scoreDoc(doc: SearchDoc, query: string): number {
  const nq = normalizeText(query);
  if (!nq) return 1;
  let total = 0;
  // whole-phrase bonus (e.g. "דף נחיתה")
  if (nq.includes(" ") && doc.joined.includes(nq)) total += 10;

  for (const token of nq.split(" ")) {
    let best = 0;
    for (const v of tokenVariants(token)) {
      best = Math.max(best, termScore(doc, v));
      const syns = SYNONYMS.get(v);
      if (syns) for (const s of syns) best = Math.max(best, termScore(doc, s) * 0.85);
    }
    // multi-word synonyms keyed by phrase
    const phraseSyns = SYNONYMS.get(nq);
    if (phraseSyns && best === 0) for (const s of phraseSyns) best = Math.max(best, termScore(doc, s) * 0.8);
    if (best === 0) return 0;
    total += best;
  }
  return total;
}

export function searchResources(resources: Resource[], categories: Category[], query: string): Resource[] {
  if (!normalizeText(query)) return resources;
  const byId = new Map(categories.map((c) => [c.id, c]));
  return resources
    .map((r) => ({ r, s: scoreDoc(buildResourceDoc(r, byId), query) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.r.name.localeCompare(b.r.name))
    .map((x) => x.r);
}

/* ─────────────────────────── filters ─────────────────────────── */

export interface ResourceFilters {
  query: string;
  pricing: Pricing[];
  categoryIds: string[];
  statuses: ResourceStatus[];
  types: ResourceType[];
  compat: Compat[];
  favoritesOnly: boolean;
  openSourceOnly: boolean;
  minRating: number;
  verification: Verification[];
  brokenOnly: boolean;
}

export const EMPTY_FILTERS: ResourceFilters = {
  query: "",
  pricing: [],
  categoryIds: [],
  statuses: [],
  types: [],
  compat: [],
  favoritesOnly: false,
  openSourceOnly: false,
  minRating: 0,
  verification: [],
  brokenOnly: false,
};

export function activeFilterCount(f: ResourceFilters): number {
  return (
    f.pricing.length +
    f.categoryIds.length +
    f.statuses.length +
    f.types.length +
    f.compat.length +
    f.verification.length +
    (f.favoritesOnly ? 1 : 0) +
    (f.openSourceOnly ? 1 : 0) +
    (f.minRating > 0 ? 1 : 0) +
    (f.brokenOnly ? 1 : 0)
  );
}

export type SortKey = "relevance" | "recent" | "name" | "rating" | "used";

export function filterResources(
  resources: Resource[],
  categories: Category[],
  f: ResourceFilters,
  sort: SortKey = "recent",
): Resource[] {
  let list = resources.filter((r) => {
    if (f.pricing.length && !f.pricing.includes(r.pricing)) return false;
    // categories: OR within the facet
    if (f.categoryIds.length && !r.categoryIds.some((c) => f.categoryIds.includes(c))) return false;
    if (f.statuses.length && !f.statuses.includes(r.status)) return false;
    if (f.types.length && !f.types.includes(r.type)) return false;
    // compatibility: AND — "works with React AND MCP"
    if (f.compat.length && !f.compat.every((c) => r.compat.includes(c))) return false;
    if (f.verification.length && !f.verification.includes(r.verification)) return false;
    if (f.favoritesOnly && !r.favorite) return false;
    if (f.openSourceOnly && r.openSource !== true) return false;
    if (f.minRating > 0 && (r.rating ?? 0) < f.minRating) return false;
    if (f.brokenOnly && r.linkStatus !== "broken") return false;
    return true;
  });

  const hasQuery = Boolean(normalizeText(f.query));
  if (hasQuery) list = searchResources(list, categories, f.query);
  if (hasQuery && sort === "relevance") return list;

  const by: Record<Exclude<SortKey, "relevance">, (a: Resource, b: Resource) => number> = {
    recent: (a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name),
    name: (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
    rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.name.localeCompare(b.name),
    used: (a, b) => (b.lastUsedAt ?? "").localeCompare(a.lastUsedAt ?? "") || a.name.localeCompare(b.name),
  };
  const key = sort === "relevance" ? "recent" : sort;
  return list.slice().sort(by[key]);
}
