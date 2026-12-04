/**
 * Domain model for the AI Resource Hub.
 *
 * The client holds the whole library in memory (local-first). Storage adapters
 * (localStorage today, Supabase when configured) persist it. Everything the UI
 * renders comes from these types, so they are the contract between layers.
 */

export const PRICING = ["free", "freemium", "paid", "unknown"] as const;
export type Pricing = (typeof PRICING)[number];

export const RESOURCE_STATUS = [
  "untested",
  "want_to_try",
  "testing",
  "in_use",
  "recommended",
  "not_relevant",
] as const;
export type ResourceStatus = (typeof RESOURCE_STATUS)[number];
/** Every new resource starts here. Lists show a status only when it differs from this. */
export const DEFAULT_STATUS: ResourceStatus = "untested";

export const RESOURCE_TYPES = [
  "inspiration-gallery",
  "component-library",
  "design-resource",
  "font-tool",
  "ai-tool",
  "claude-skill",
  "github-repo",
  "mcp-server",
  "template-library",
  "saas",
  "course",
  "other",
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

/** Platform / ecosystem compatibility facets (extensible list, not booleans). */
export const COMPAT = ["claude_code", "react", "wordpress", "webflow", "mcp", "api"] as const;
export type Compat = (typeof COMPAT)[number];

/** How sure we are that the stored facts are true. Never shown as fact when not verified. */
export const VERIFICATION = ["verified", "partial", "unverified"] as const;
export type Verification = (typeof VERIFICATION)[number];

export const LINK_STATUS = ["unknown", "ok", "redirect", "broken", "blocked"] as const;
export type LinkStatus = (typeof LINK_STATUS)[number];

export interface ExtraLink {
  label: string;
  url: string;
}

export interface Resource {
  id: string;
  name: string;
  url: string;
  githubUrl: string | null;
  faviconUrl: string | null;
  imageUrl: string | null;
  /** Professional Hebrew description written by a human (or later by AI, flagged). */
  descriptionHe: string;
  /** Description as the source states it (usually English meta description). */
  descriptionOriginal: string;
  type: ResourceType;
  pricing: Pricing;
  pricingNote: string | null;
  openSource: boolean | null;
  license: string | null;
  compat: Compat[];
  categoryIds: string[];
  tags: string[];
  status: ResourceStatus;
  /** 1–5, null = not rated */
  rating: number | null;
  favorite: boolean;
  notes: string;
  pros: string[];
  cons: string[];
  /** Task types this tool helps with, e.g. "דף נחיתה", "אנימציות גלילה". */
  useCases: string[];
  /** Resource ids of alternatives inside the library. */
  alternativeIds: string[];
  links: ExtraLink[];
  verification: Verification;
  verificationNote: string | null;
  linkStatus: LinkStatus;
  lastVerifiedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  /** lucide icon name, see components/category-icon.tsx */
  icon: string;
  sortOrder: number;
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  icon: string;
  resourceIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowStep {
  id: string;
  title: string;
  description: string;
  resourceIds: string[];
  /** Tools named in the step that are not (yet) in the library. Shown as "לא בספרייה". */
  pendingToolNames: string[];
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  steps: WorkflowStep[];
  createdAt: string;
  updatedAt: string;
}

export const SOURCE_KINDS = [
  "instagram_reel",
  "instagram_post",
  "youtube",
  "x_post",
  "article",
  "github",
  "text",
  "screenshot",
  "other",
] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

export const SOURCE_STATUS = ["new", "processed", "archived"] as const;
export type SourceStatus = (typeof SOURCE_STATUS)[number];

export const CAPTURE_CHANNELS = ["web", "share", "bookmarklet", "api", "import", "seed"] as const;
export type CaptureChannel = (typeof CAPTURE_CHANNELS)[number];

export interface SourceResourceLink {
  resourceId: string;
  /** true only when the connection was confirmed against the source content */
  verified: boolean;
  note: string | null;
}

export interface ContentSource {
  id: string;
  kind: SourceKind;
  url: string | null;
  title: string;
  author: string | null;
  /** Caption / transcript / pasted text. Untrusted external content. */
  text: string;
  /** Personal notes about the source. */
  notes: string;
  /** Blob ids (IndexedDB locally, Storage paths in Supabase). */
  screenshotIds: string[];
  thumbnailUrl: string | null;
  status: SourceStatus;
  capturedVia: CaptureChannel;
  links: SourceResourceLink[];
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const ACTIVITY_TYPES = [
  "resource.created",
  "resource.updated",
  "resource.opened",
  "resource.deleted",
  "source.created",
  "collection.created",
  "workflow.created",
  "library.imported",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export interface ActivityEntry {
  id: string;
  type: ActivityType;
  entityId: string | null;
  label: string;
  at: string;
}

export interface Library {
  schemaVersion: 1;
  resources: Resource[];
  categories: Category[];
  collections: Collection[];
  workflows: Workflow[];
  sources: ContentSource[];
  activity: ActivityEntry[];
}

export const EMPTY_LIBRARY: Library = {
  schemaVersion: 1,
  resources: [],
  categories: [],
  collections: [],
  workflows: [],
  sources: [],
  activity: [],
};
