import { z } from "zod";
import {
  CAPTURE_CHANNELS,
  COMPAT,
  LINK_STATUS,
  PRICING,
  RESOURCE_STATUS,
  RESOURCE_TYPES,
  SOURCE_KINDS,
  SOURCE_STATUS,
  VERIFICATION,
  ACTIVITY_TYPES,
} from "./types";

/**
 * Runtime validation for anything that enters the library from outside:
 * backup files, CSV, the capture API. Lenient on optional fields (defaults),
 * strict on types and URLs.
 */
const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  }, "כתובת URL לא תקינה");

const nullableUrl = z.union([httpUrl, z.literal(""), z.null()]).transform((v) => (v ? v : null));
const iso = z.string().datetime({ offset: true }).or(z.string().date());
const text = (max: number) => z.string().max(max).default("");
const strList = (maxItems: number, maxLen = 200) => z.array(z.string().max(maxLen)).max(maxItems).default([]);

export const resourceSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  url: httpUrl,
  githubUrl: nullableUrl.default(null),
  faviconUrl: nullableUrl.default(null),
  imageUrl: nullableUrl.default(null),
  descriptionHe: text(2000),
  descriptionOriginal: text(2000),
  type: z.enum(RESOURCE_TYPES).catch("other"),
  pricing: z.enum(PRICING).catch("unknown"),
  pricingNote: z.string().max(500).nullable().default(null),
  openSource: z.boolean().nullable().default(null),
  license: z.string().max(100).nullable().default(null),
  compat: z.array(z.enum(COMPAT)).default([]),
  categoryIds: z.array(z.string().uuid()).default([]),
  tags: strList(30, 60),
  status: z.enum(RESOURCE_STATUS).catch("untested"),
  rating: z.number().int().min(1).max(5).nullable().default(null),
  favorite: z.boolean().default(false),
  notes: text(20000),
  pros: strList(30),
  cons: strList(30),
  useCases: strList(30),
  alternativeIds: z.array(z.string().uuid()).default([]),
  links: z.array(z.object({ label: z.string().max(120), url: httpUrl })).max(30).default([]),
  verification: z.enum(VERIFICATION).catch("unverified"),
  verificationNote: z.string().max(1000).nullable().default(null),
  linkStatus: z.enum(LINK_STATUS).catch("unknown"),
  lastVerifiedAt: iso.nullable().default(null),
  lastUsedAt: iso.nullable().default(null),
  createdAt: iso,
  updatedAt: iso,
});

export const categorySchema = z.object({
  id: z.string().uuid(),
  slug: z.string().max(80),
  name: z.string().trim().min(1).max(80),
  description: text(300),
  icon: z.string().max(40).default("folder"),
  sortOrder: z.number().int().default(999),
});

export const collectionSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  description: text(1000),
  icon: z.string().max(40).default("folder"),
  resourceIds: z.array(z.string().uuid()).default([]),
  createdAt: iso,
  updatedAt: iso,
});

export const workflowSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(160),
  description: text(2000),
  steps: z
    .array(
      z.object({
        id: z.string().uuid(),
        title: z.string().max(160),
        description: text(4000),
        resourceIds: z.array(z.string().uuid()).default([]),
        pendingToolNames: strList(30, 120),
      }),
    )
    .max(50)
    .default([]),
  createdAt: iso,
  updatedAt: iso,
});

export const sourceSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(SOURCE_KINDS).catch("other"),
  url: nullableUrl.default(null),
  title: text(300),
  author: z.string().max(200).nullable().default(null),
  text: text(50000),
  notes: text(20000),
  screenshotIds: z.array(z.string().max(300)).max(30).default([]),
  thumbnailUrl: nullableUrl.default(null),
  status: z.enum(SOURCE_STATUS).catch("new"),
  capturedVia: z.enum(CAPTURE_CHANNELS).catch("import"),
  links: z
    .array(z.object({ resourceId: z.string().uuid(), verified: z.boolean(), note: z.string().max(300).nullable().default(null) }))
    .default([]),
  publishedAt: iso.nullable().default(null),
  createdAt: iso,
  updatedAt: iso,
});

export const activitySchema = z.object({
  id: z.string().uuid(),
  type: z.enum(ACTIVITY_TYPES),
  entityId: z.string().nullable(),
  label: z.string().max(300),
  at: iso,
});

export const librarySchema = z.object({
  schemaVersion: z.literal(1),
  resources: z.array(resourceSchema).max(20000),
  categories: z.array(categorySchema).max(500),
  collections: z.array(collectionSchema).max(2000).default([]),
  workflows: z.array(workflowSchema).max(500).default([]),
  sources: z.array(sourceSchema).max(20000).default([]),
  activity: z.array(activitySchema).default([]),
});

/** Payload of POST /api/capture (iOS Shortcut, bookmarklet, Make/n8n, Telegram…) */
export const captureSchema = z
  .object({
    url: z.string().trim().max(2048).optional(),
    text: z.string().max(20000).optional(),
    title: z.string().max(300).optional(),
  })
  .refine((v) => Boolean(v.url?.trim() || v.text?.trim()), "חובה לשלוח url או text");
