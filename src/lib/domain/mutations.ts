import { nowIso } from "./factory";
import type {
  ActivityEntry,
  Category,
  Collection,
  ContentSource,
  Library,
  Resource,
  Workflow,
} from "./types";

/**
 * Every change to the library is a Mutation. The reducer below is pure, so the
 * same mutation can be applied optimistically in the UI and replayed by a
 * storage adapter (localStorage or Supabase).
 */
export type Mutation =
  | { type: "resource.upsert"; resource: Resource }
  | { type: "resource.patch"; id: string; patch: Partial<Omit<Resource, "id" | "createdAt">> }
  | { type: "resource.bulkUpsert"; resources: Resource[] }
  | { type: "resource.delete"; id: string }
  | { type: "category.upsert"; category: Category }
  | { type: "category.delete"; id: string }
  | { type: "collection.upsert"; collection: Collection }
  | { type: "collection.delete"; id: string }
  | { type: "workflow.upsert"; workflow: Workflow }
  | { type: "workflow.delete"; id: string }
  | { type: "source.upsert"; source: ContentSource }
  | { type: "source.delete"; id: string }
  | { type: "activity.add"; entry: ActivityEntry }
  | { type: "library.replace"; library: Library };

export const ACTIVITY_LIMIT = 300;

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [item, ...list];
  const copy = list.slice();
  copy[i] = item;
  return copy;
}

const without = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : ids);

export function applyMutation(lib: Library, m: Mutation): Library {
  switch (m.type) {
    case "resource.upsert":
      return { ...lib, resources: upsertById(lib.resources, m.resource) };

    case "resource.patch": {
      const current = lib.resources.find((r) => r.id === m.id);
      if (!current) return lib;
      const next: Resource = { ...current, ...m.patch, id: current.id, updatedAt: nowIso() };
      return { ...lib, resources: upsertById(lib.resources, next) };
    }

    case "resource.bulkUpsert": {
      let resources = lib.resources;
      for (const r of m.resources) resources = upsertById(resources, r);
      return { ...lib, resources };
    }

    case "resource.delete": {
      const id = m.id;
      return {
        ...lib,
        resources: lib.resources
          .filter((r) => r.id !== id)
          .map((r) => (r.alternativeIds.includes(id) ? { ...r, alternativeIds: without(r.alternativeIds, id) } : r)),
        collections: lib.collections.map((c) =>
          c.resourceIds.includes(id) ? { ...c, resourceIds: without(c.resourceIds, id) } : c,
        ),
        workflows: lib.workflows.map((w) =>
          w.steps.some((s) => s.resourceIds.includes(id))
            ? { ...w, steps: w.steps.map((s) => ({ ...s, resourceIds: without(s.resourceIds, id) })) }
            : w,
        ),
        sources: lib.sources.map((s) =>
          s.links.some((l) => l.resourceId === id)
            ? { ...s, links: s.links.filter((l) => l.resourceId !== id) }
            : s,
        ),
      };
    }

    case "category.upsert":
      return {
        ...lib,
        categories: upsertById(lib.categories, m.category).sort((a, b) => a.sortOrder - b.sortOrder),
      };

    case "category.delete":
      return {
        ...lib,
        categories: lib.categories.filter((c) => c.id !== m.id),
        resources: lib.resources.map((r) =>
          r.categoryIds.includes(m.id) ? { ...r, categoryIds: without(r.categoryIds, m.id) } : r,
        ),
      };

    case "collection.upsert":
      return { ...lib, collections: upsertById(lib.collections, m.collection) };
    case "collection.delete":
      return { ...lib, collections: lib.collections.filter((c) => c.id !== m.id) };

    case "workflow.upsert":
      return { ...lib, workflows: upsertById(lib.workflows, m.workflow) };
    case "workflow.delete":
      return { ...lib, workflows: lib.workflows.filter((w) => w.id !== m.id) };

    case "source.upsert":
      return { ...lib, sources: upsertById(lib.sources, m.source) };
    case "source.delete":
      return { ...lib, sources: lib.sources.filter((s) => s.id !== m.id) };

    case "activity.add":
      return { ...lib, activity: [m.entry, ...lib.activity].slice(0, ACTIVITY_LIMIT) };

    case "library.replace":
      return m.library;
  }
}
