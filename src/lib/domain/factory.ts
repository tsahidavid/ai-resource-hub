import { faviconFor } from "./url";
import { DEFAULT_STATUS } from "./types";
import type {
  ActivityEntry,
  ActivityType,
  Category,
  Collection,
  ContentSource,
  Resource,
  Workflow,
  WorkflowStep,
} from "./types";

export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // RFC4122 v4 fallback (old Safari)
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const nowIso = () => new Date().toISOString();

export function makeResource(input: Partial<Resource> & { name: string; url: string }): Resource {
  const now = nowIso();
  return {
    id: newId(),
    githubUrl: null,
    faviconUrl: faviconFor(input.url),
    imageUrl: null,
    descriptionHe: "",
    descriptionOriginal: "",
    type: "other",
    pricing: "unknown",
    pricingNote: null,
    openSource: null,
    license: null,
    compat: [],
    categoryIds: [],
    tags: [],
    status: DEFAULT_STATUS,
    rating: null,
    favorite: false,
    notes: "",
    pros: [],
    cons: [],
    useCases: [],
    alternativeIds: [],
    links: [],
    verification: "unverified",
    verificationNote: null,
    linkStatus: "unknown",
    lastVerifiedAt: null,
    lastUsedAt: null,
    createdAt: now,
    updatedAt: now,
    ...input,
  };
}

export function makeCategory(input: Partial<Category> & { name: string }): Category {
  return {
    id: newId(),
    slug: slugify(input.name),
    description: "",
    icon: "folder",
    sortOrder: 999,
    ...input,
  };
}

export function makeCollection(input: Partial<Collection> & { name: string }): Collection {
  const now = nowIso();
  return { id: newId(), description: "", icon: "folder", resourceIds: [], createdAt: now, updatedAt: now, ...input };
}

export function makeStep(input: Partial<WorkflowStep> = {}): WorkflowStep {
  return { id: newId(), title: "", description: "", resourceIds: [], pendingToolNames: [], ...input };
}

export function makeWorkflow(input: Partial<Workflow> & { name: string }): Workflow {
  const now = nowIso();
  return { id: newId(), description: "", steps: [], createdAt: now, updatedAt: now, ...input };
}

export function makeSource(input: Partial<ContentSource>): ContentSource {
  const now = nowIso();
  return {
    id: newId(),
    kind: "text",
    url: null,
    title: "",
    author: null,
    text: "",
    notes: "",
    screenshotIds: [],
    thumbnailUrl: null,
    status: "new",
    capturedVia: "web",
    links: [],
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
    ...input,
  };
}

export function makeActivity(type: ActivityType, entityId: string | null, label: string): ActivityEntry {
  return { id: newId(), type, entityId, label, at: nowIso() };
}

/** Latin + Hebrew friendly slug (keeps Hebrew letters). */
export function slugify(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "item"
  );
}
