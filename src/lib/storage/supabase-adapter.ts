import type { SupabaseClient } from "@supabase/supabase-js";
import { newId } from "@/lib/domain/factory";
import type { Mutation } from "@/lib/domain/mutations";
import type { ActivityEntry, Category, Collection, ContentSource, Library, Resource, Workflow, WorkflowStep } from "@/lib/domain/types";
import { normalizeUrl } from "@/lib/domain/url";
import type { BlobStore, StorageAdapter } from "./adapter";

/* ───────────────────────────── row mapping ───────────────────────────── */

type Row = Record<string, unknown>;

/** PostgREST returns "2026-12-03T10:00:00.12+00:00"; the app sorts ISO strings, so normalise to the "…Z" form it writes. */
const iso = (v: unknown): string | null => (v == null || v === "" ? null : new Date(v as string).toISOString());
const isoReq = (v: unknown): string => iso(v) ?? new Date(0).toISOString();

export function resourceToRow(r: Resource, userId: string): Row {
  return {
    id: r.id,
    user_id: userId,
    name: r.name,
    url: r.url,
    url_normalized: normalizeUrl(r.url),
    github_url: r.githubUrl,
    favicon_url: r.faviconUrl,
    image_url: r.imageUrl,
    description_he: r.descriptionHe,
    description_original: r.descriptionOriginal,
    type: r.type,
    pricing: r.pricing,
    pricing_note: r.pricingNote,
    open_source: r.openSource,
    license: r.license,
    compat: r.compat,
    tags: r.tags,
    status: r.status,
    rating: r.rating,
    favorite: r.favorite,
    notes: r.notes,
    pros: r.pros,
    cons: r.cons,
    use_cases: r.useCases,
    alternative_ids: r.alternativeIds,
    links: r.links,
    verification: r.verification,
    verification_note: r.verificationNote,
    link_status: r.linkStatus,
    last_verified_at: r.lastVerifiedAt,
    last_used_at: r.lastUsedAt,
    created_at: r.createdAt,
    updated_at: r.updatedAt,
  };
}

export function rowToResource(x: Row, categoryIds: string[]): Resource {
  return {
    id: x.id as string,
    name: x.name as string,
    url: x.url as string,
    githubUrl: (x.github_url as string) ?? null,
    faviconUrl: (x.favicon_url as string) ?? null,
    imageUrl: (x.image_url as string) ?? null,
    descriptionHe: (x.description_he as string) ?? "",
    descriptionOriginal: (x.description_original as string) ?? "",
    type: x.type as Resource["type"],
    pricing: x.pricing as Resource["pricing"],
    pricingNote: (x.pricing_note as string) ?? null,
    openSource: (x.open_source as boolean) ?? null,
    license: (x.license as string) ?? null,
    compat: (x.compat as Resource["compat"]) ?? [],
    categoryIds,
    tags: (x.tags as string[]) ?? [],
    status: x.status as Resource["status"],
    rating: (x.rating as number) ?? null,
    favorite: Boolean(x.favorite),
    notes: (x.notes as string) ?? "",
    pros: (x.pros as string[]) ?? [],
    cons: (x.cons as string[]) ?? [],
    useCases: (x.use_cases as string[]) ?? [],
    alternativeIds: (x.alternative_ids as string[]) ?? [],
    links: (x.links as Resource["links"]) ?? [],
    verification: x.verification as Resource["verification"],
    verificationNote: (x.verification_note as string) ?? null,
    linkStatus: x.link_status as Resource["linkStatus"],
    lastVerifiedAt: iso(x.last_verified_at),
    lastUsedAt: iso(x.last_used_at),
    createdAt: isoReq(x.created_at),
    updatedAt: isoReq(x.updated_at),
  };
}

const categoryToRow = (c: Category, user_id: string): Row => ({
  id: c.id,
  user_id,
  slug: c.slug,
  name: c.name,
  description: c.description,
  icon: c.icon,
  sort_order: c.sortOrder,
});
const collectionToRow = (c: Collection, user_id: string): Row => ({
  id: c.id,
  user_id,
  name: c.name,
  description: c.description,
  icon: c.icon,
  created_at: c.createdAt,
  updated_at: c.updatedAt,
});
const workflowToRow = (w: Workflow, user_id: string): Row => ({
  id: w.id,
  user_id,
  name: w.name,
  description: w.description,
  created_at: w.createdAt,
  updated_at: w.updatedAt,
});
const stepToRow = (s: WorkflowStep, workflow_id: string, position: number, user_id: string): Row => ({
  id: s.id,
  workflow_id,
  user_id,
  position,
  title: s.title,
  description: s.description,
  pending_tool_names: s.pendingToolNames,
});
const sourceToRow = (s: ContentSource, user_id: string): Row => ({
  id: s.id,
  user_id,
  kind: s.kind,
  url: s.url,
  title: s.title,
  author: s.author,
  text: s.text,
  notes: s.notes,
  screenshot_ids: s.screenshotIds,
  thumbnail_url: s.thumbnailUrl,
  status: s.status,
  captured_via: s.capturedVia,
  published_at: s.publishedAt,
  created_at: s.createdAt,
  updated_at: s.updatedAt,
});
const activityToRow = (a: ActivityEntry, user_id: string): Row => ({
  id: a.id,
  user_id,
  type: a.type,
  entity_id: a.entityId,
  label: a.label.slice(0, 300),
  at: a.at,
});

/* ───────────────────────────── diffing ───────────────────────────── */

/**
 * The reducer keeps object identity for untouched entities, so a reference
 * comparison finds exactly what a mutation changed — including cascades (a
 * deleted resource also edits collections, workflows and sources).
 */
export function diffById<T extends { id: string }>(prev: T[], next: T[]) {
  const before = new Map(prev.map((x) => [x.id, x]));
  const after = new Set(next.map((x) => x.id));
  return {
    changed: next.filter((x) => before.get(x.id) !== x),
    removed: prev.filter((x) => !after.has(x.id)).map((x) => x.id),
    before,
  };
}

const sameList = (a: readonly unknown[] | undefined, b: readonly unknown[]) => Boolean(a) && a!.length === b.length && a!.every((x, i) => x === b[i]);

function chunks<T>(list: T[], size = 500): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/* ───────────────────────────── adapter ───────────────────────────── */

const BUCKET = "screenshots";
const REALTIME_TABLES = ["resources", "categories", "collections", "workflows", "content_sources"];

export class SupabaseAdapter implements StorageAdapter {
  mode = "supabase" as const;
  private lastLocalWrite = 0;
  private signed = new Map<string, { url: string; exp: number }>();

  constructor(
    private db: SupabaseClient,
    private userId: string,
  ) {}

  private check<T>(res: { data: T; error: { message: string } | null }, what: string): T {
    if (res.error) throw new Error(`${what}: ${res.error.message}`);
    return res.data;
  }

  private async all(table: string, order: string): Promise<Row[]> {
    const out: Row[] = [];
    for (let from = 0; ; from += 1000) {
      const page = this.check(await this.db.from(table).select("*").order(order, { ascending: true }).range(from, from + 999), `טעינת ${table}`) as Row[];
      out.push(...page);
      if (page.length < 1000) return out;
    }
  }

  async load(): Promise<Library> {
    const [cats, res, rc, cols, items, wfs, steps, stepRes, srcs, srcRes, acts] = await Promise.all([
      this.all("categories", "sort_order"),
      this.all("resources", "created_at"),
      this.all("resource_categories", "resource_id"),
      this.all("collections", "created_at"),
      this.all("collection_items", "position"),
      this.all("workflows", "created_at"),
      this.all("workflow_steps", "position"),
      this.all("workflow_step_resources", "position"),
      this.all("content_sources", "created_at"),
      this.all("source_resources", "position"),
      this.all("activity", "at"),
    ]);
    const group = (rows: Row[], key: string, val: string) => {
      const m = new Map<string, string[]>();
      for (const r of rows) {
        const k = r[key] as string;
        m.set(k, [...(m.get(k) ?? []), r[val] as string]);
      }
      return m;
    };
    const catOrder = new Map(cats.map((c) => [c.id as string, (c.sort_order as number) ?? 0]));
    const catsByRes = group(rc, "resource_id", "category_id");
    for (const ids of catsByRes.values()) ids.sort((x, y) => (catOrder.get(x) ?? 0) - (catOrder.get(y) ?? 0));
    const itemsByCol = group(items, "collection_id", "resource_id");
    const resByStep = group(stepRes, "step_id", "resource_id");
    const stepsByWf = new Map<string, WorkflowStep[]>();
    for (const s of steps) {
      const list = stepsByWf.get(s.workflow_id as string) ?? [];
      list.push({
        id: s.id as string,
        title: (s.title as string) ?? "",
        description: (s.description as string) ?? "",
        resourceIds: resByStep.get(s.id as string) ?? [],
        pendingToolNames: (s.pending_tool_names as string[]) ?? [],
      });
      stepsByWf.set(s.workflow_id as string, list);
    }
    const linksBySrc = new Map<string, ContentSource["links"]>();
    for (const l of srcRes) {
      const k = l.source_id as string;
      linksBySrc.set(k, [...(linksBySrc.get(k) ?? []), { resourceId: l.resource_id as string, verified: Boolean(l.verified), note: (l.note as string) ?? null }]);
    }

    return {
      schemaVersion: 1,
      categories: cats.map((c) => ({
        id: c.id as string,
        slug: c.slug as string,
        name: c.name as string,
        description: (c.description as string) ?? "",
        icon: (c.icon as string) ?? "folder",
        sortOrder: (c.sort_order as number) ?? 0,
      })),
      resources: res.map((r) => rowToResource(r, catsByRes.get(r.id as string) ?? [])).reverse(),
      collections: cols.map((c) => ({
        id: c.id as string,
        name: c.name as string,
        description: (c.description as string) ?? "",
        icon: (c.icon as string) ?? "bookmark",
        resourceIds: itemsByCol.get(c.id as string) ?? [],
        createdAt: isoReq(c.created_at),
        updatedAt: isoReq(c.updated_at),
      })),
      workflows: wfs.map((w) => ({
        id: w.id as string,
        name: w.name as string,
        description: (w.description as string) ?? "",
        steps: stepsByWf.get(w.id as string) ?? [],
        createdAt: isoReq(w.created_at),
        updatedAt: isoReq(w.updated_at),
      })),
      sources: srcs
        .map((s) => ({
          id: s.id as string,
          kind: s.kind as ContentSource["kind"],
          url: (s.url as string) ?? null,
          title: (s.title as string) ?? "",
          author: (s.author as string) ?? null,
          text: (s.text as string) ?? "",
          notes: (s.notes as string) ?? "",
          screenshotIds: ((s.screenshot_ids as string[]) ?? []).map((p) => (p.startsWith("sb:") || p.startsWith("local:") ? p : `sb:${p}`)),
          thumbnailUrl: (s.thumbnail_url as string) ?? null,
          status: s.status as ContentSource["status"],
          capturedVia: s.captured_via as ContentSource["capturedVia"],
          links: linksBySrc.get(s.id as string) ?? [],
          publishedAt: iso(s.published_at),
          createdAt: isoReq(s.created_at),
          updatedAt: isoReq(s.updated_at),
        }))
        .reverse(),
      activity: acts
        .map((a) => ({ id: a.id as string, type: a.type as ActivityEntry["type"], entityId: (a.entity_id as string) ?? null, label: (a.label as string) ?? "", at: isoReq(a.at) }))
        .reverse(),
    };
  }

  async persist(_m: Mutation, next: Library, prev: Library): Promise<void> {
    this.lastLocalWrite = Date.now();
    const u = this.userId;
    const db = this.db;
    const run = async (p: PromiseLike<{ error: { message: string } | null }>, what: string) => {
      const { error } = await p;
      if (error) throw new Error(`${what}: ${error.message}`);
    };

    const cats = diffById(prev.categories, next.categories);
    const res = diffById(prev.resources, next.resources);
    const cols = diffById(prev.collections, next.collections);
    const wfs = diffById(prev.workflows, next.workflows);
    const srcs = diffById(prev.sources, next.sources);
    const acts = diffById(prev.activity, next.activity);

    // 1. deletions first (cascades clear join rows; frees unique slugs/urls for replacements)
    for (const [table, ids] of [
      ["content_sources", srcs.removed],
      ["workflows", wfs.removed],
      ["collections", cols.removed],
      ["resources", res.removed],
      ["categories", cats.removed],
      ["activity", acts.removed],
    ] as const) {
      for (const part of chunks(ids, 200)) await run(db.from(table).delete().in("id", part), `מחיקה מ-${table}`);
    }

    // 2. parents
    for (const part of chunks(cats.changed)) await run(db.from("categories").upsert(part.map((c) => categoryToRow(c, u))), "שמירת קטגוריות");
    for (const part of chunks(res.changed)) await run(db.from("resources").upsert(part.map((r) => resourceToRow(r, u))), "שמירת משאבים");

    // 3. resource ↔ category
    const recat = res.changed.filter((r) => !sameList(res.before.get(r.id)?.categoryIds, r.categoryIds));
    for (const part of chunks(recat.map((r) => r.id), 200)) await run(db.from("resource_categories").delete().in("resource_id", part), "עדכון קטגוריות");
    const rcRows = recat.flatMap((r) => r.categoryIds.map((category_id) => ({ resource_id: r.id, category_id, user_id: u })));
    for (const part of chunks(rcRows)) await run(db.from("resource_categories").insert(part), "עדכון קטגוריות");

    // 4. collections
    for (const part of chunks(cols.changed)) await run(db.from("collections").upsert(part.map((c) => collectionToRow(c, u))), "שמירת אוספים");
    const recol = cols.changed.filter((c) => !sameList(cols.before.get(c.id)?.resourceIds, c.resourceIds));
    for (const part of chunks(recol.map((c) => c.id), 200)) await run(db.from("collection_items").delete().in("collection_id", part), "עדכון אוסף");
    const itemRows = recol.flatMap((c) => c.resourceIds.map((resource_id, position) => ({ collection_id: c.id, resource_id, position, user_id: u })));
    for (const part of chunks(itemRows)) await run(db.from("collection_items").insert(part), "עדכון אוסף");

    // 5. workflows → steps → step resources
    for (const part of chunks(wfs.changed)) await run(db.from("workflows").upsert(part.map((w) => workflowToRow(w, u))), "שמירת תהליכים");
    const restep = wfs.changed.filter((w) => wfs.before.get(w.id)?.steps !== w.steps);
    for (const w of restep) {
      const keep = w.steps.map((s) => s.id);
      let del = db.from("workflow_steps").delete().eq("workflow_id", w.id);
      if (keep.length) del = del.not("id", "in", `(${keep.join(",")})`);
      await run(del, "עדכון שלבים");
    }
    const stepRows = restep.flatMap((w) => w.steps.map((s, i) => stepToRow(s, w.id, i, u)));
    for (const part of chunks(stepRows)) await run(db.from("workflow_steps").upsert(part), "עדכון שלבים");
    const stepIds = restep.flatMap((w) => w.steps.map((s) => s.id));
    for (const part of chunks(stepIds, 200)) await run(db.from("workflow_step_resources").delete().in("step_id", part), "עדכון כלים בשלב");
    const stepResRows = restep.flatMap((w) => w.steps.flatMap((s) => s.resourceIds.map((resource_id, position) => ({ step_id: s.id, resource_id, position, user_id: u }))));
    for (const part of chunks(stepResRows)) await run(db.from("workflow_step_resources").insert(part), "עדכון כלים בשלב");

    // 6. inbox sources → links
    for (const part of chunks(srcs.changed)) {
      await run(db.from("content_sources").upsert(part.map((s) => ({ ...sourceToRow(s, u), screenshot_ids: s.screenshotIds.filter((x) => x.startsWith("sb:")).map((x) => x.slice(3)) }))), "שמירת Inbox");
    }
    const relink = srcs.changed.filter((s) => srcs.before.get(s.id)?.links !== s.links);
    for (const part of chunks(relink.map((s) => s.id), 200)) await run(db.from("source_resources").delete().in("source_id", part), "עדכון קישורי מקור");
    const linkRows = relink.flatMap((s) => s.links.map((l, position) => ({ source_id: s.id, resource_id: l.resourceId, verified: l.verified, note: l.note, position, user_id: u })));
    for (const part of chunks(linkRows)) await run(db.from("source_resources").insert(part), "עדכון קישורי מקור");

    // 7. activity log (append-only from the client's point of view)
    for (const part of chunks(acts.changed)) await run(db.from("activity").upsert(part.map((a) => activityToRow(a, u)), { ignoreDuplicates: true }), "יומן פעילות");
    this.lastLocalWrite = Date.now();
  }

  onExternalChange(cb: () => void) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastFetch = Date.now();
    const fire = () => {
      // our own writes echo back through realtime — ignore them
      if (Date.now() - this.lastLocalWrite < 4000) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        lastFetch = Date.now();
        cb();
      }, 800);
    };
    const channel = this.db.channel(`library:${this.userId}`);
    for (const table of REALTIME_TABLES) {
      channel.on("postgres_changes", { event: "*", schema: "public", table, filter: `user_id=eq.${this.userId}` }, fire);
    }
    channel.subscribe();
    // fallback for missed realtime events: refresh when the tab regains focus
    const onFocus = () => {
      if (Date.now() - lastFetch > 30_000) fire();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      void this.db.removeChannel(channel);
    };
  }

  blobs: BlobStore = {
    put: async (file, name) => {
      const ext = (name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "png";
      const path = `${this.userId}/${newId()}.${ext}`;
      const { error } = await this.db.storage.from(BUCKET).upload(path, file, { contentType: file.type || "image/png", upsert: false });
      if (error) throw new Error(`העלאת תמונה נכשלה: ${error.message}`);
      return `sb:${path}`;
    },
    url: async (id) => {
      if (!id.startsWith("sb:")) return null;
      const cached = this.signed.get(id);
      if (cached && cached.exp > Date.now()) return cached.url;
      const { data, error } = await this.db.storage.from(BUCKET).createSignedUrl(id.slice(3), 3600);
      if (error || !data) return null;
      this.signed.set(id, { url: data.signedUrl, exp: Date.now() + 50 * 60_000 });
      return data.signedUrl;
    },
    remove: async (id) => {
      if (!id.startsWith("sb:")) return;
      await this.db.storage.from(BUCKET).remove([id.slice(3)]);
      this.signed.delete(id);
    },
  };
}
