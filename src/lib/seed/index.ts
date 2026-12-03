import { makeCategory, makeResource, makeSource, makeStep, makeWorkflow, newId } from "@/lib/domain/factory";
import { faviconFor } from "@/lib/domain/url";
import type { Library } from "@/lib/domain/types";
import { SEED_CATEGORIES } from "./categories";
import { SEED_CHECKED_AT, SEED_RESOURCES } from "./resources";
import { SEED_SOURCES, SEED_WORKFLOWS } from "./sources-workflows";

/**
 * Builds the starter library with fresh UUIDs (so seeding twice, or seeding
 * in two accounts, never collides). Seed keys are resolved to ids here.
 */
export function buildStarterLibrary(): Library {
  const categories = SEED_CATEGORIES.map((c, i) =>
    makeCategory({ slug: c.key, name: c.name, description: c.description, icon: c.icon, sortOrder: i }),
  );
  const catId = new Map(categories.map((c) => [c.slug, c.id]));

  const resourceId = new Map<string, string>();
  const resources = SEED_RESOURCES.map((r) => {
    const id = newId();
    resourceId.set(r.key, id);
    return makeResource({
      id,
      name: r.name,
      url: r.url,
      githubUrl: r.githubUrl ?? null,
      faviconUrl: faviconFor(r.url),
      descriptionHe: r.descriptionHe,
      descriptionOriginal: r.descriptionOriginal,
      type: r.type,
      pricing: r.pricing,
      pricingNote: r.pricingNote ?? null,
      openSource: r.openSource ?? null,
      license: r.license ?? null,
      compat: r.compat,
      categoryIds: r.categories.map((k) => catId.get(k)).filter((x): x is string => Boolean(x)),
      tags: r.tags,
      useCases: r.useCases,
      links: r.links ?? [],
      cons: r.cons ?? [],
      verification: r.verification,
      verificationNote: r.verificationNote ?? null,
      linkStatus: r.linkStatus,
      lastVerifiedAt: SEED_CHECKED_AT,
      createdAt: SEED_CHECKED_AT,
      updatedAt: SEED_CHECKED_AT,
    });
  });

  const sources = SEED_SOURCES.map((s) =>
    makeSource({
      kind: s.kind,
      url: s.url,
      title: s.title,
      author: s.author,
      notes: s.notes,
      status: s.status,
      capturedVia: "seed",
      publishedAt: s.publishedAt,
      links: s.links
        .filter((l) => resourceId.has(l.resource))
        .map((l) => ({ resourceId: resourceId.get(l.resource)!, verified: l.verified, note: l.note ?? null })),
      createdAt: SEED_CHECKED_AT,
      updatedAt: SEED_CHECKED_AT,
    }),
  );

  const workflows = SEED_WORKFLOWS.map((w) =>
    makeWorkflow({
      name: w.name,
      description: w.description,
      steps: w.steps.map((s) =>
        makeStep({
          title: s.title,
          description: s.description,
          resourceIds: s.resources.map((k) => resourceId.get(k)).filter((x): x is string => Boolean(x)),
          pendingToolNames: s.pending,
        }),
      ),
      createdAt: SEED_CHECKED_AT,
      updatedAt: SEED_CHECKED_AT,
    }),
  );

  return { schemaVersion: 1, resources, categories, collections: [], workflows, sources, activity: [] };
}

export { SEED_CATEGORIES, SEED_RESOURCES, SEED_SOURCES, SEED_WORKFLOWS };
