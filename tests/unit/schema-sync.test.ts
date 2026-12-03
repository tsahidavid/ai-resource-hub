/**
 * Keeps the SQL migration and the TypeScript domain in sync. A value the app
 * accepts (zod) but Postgres rejects (CHECK) would surface as a failed cloud
 * save, so every enum must match exactly and every app-side limit must fit
 * inside the database limit.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { activitySchema, categorySchema, collectionSchema, resourceSchema, sourceSchema, workflowSchema } from "@/lib/domain/schema";
import {
  ACTIVITY_TYPES,
  CAPTURE_CHANNELS,
  COMPAT,
  LINK_STATUS,
  PRICING,
  RESOURCE_STATUS,
  RESOURCE_TYPES,
  SOURCE_KINDS,
  SOURCE_STATUS,
  VERIFICATION,
} from "@/lib/domain/types";

const sql = readdirSync("supabase/migrations")
  .sort()
  .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"))
  .join("\n");

function table(name: string): string {
  const m = sql.match(new RegExp(`create table public\\.${name} \\(([\\s\\S]*?)\\n\\);`));
  if (!m) throw new Error(`table ${name} not found`);
  return m[1];
}
const quoted = (s: string) => [...s.matchAll(/'([^']+)'/g)].map((m) => m[1]);
function enumOf(tbl: string, col: string): string[] {
  const m = table(tbl).match(new RegExp(`check \\(${col} in \\(([^)]*)\\)`));
  if (!m) throw new Error(`${tbl}.${col}: no "in (...)" check`);
  return quoted(m[1]);
}
const sorted = (xs: readonly string[]) => [...xs].sort();

describe("SQL enums match the TypeScript enums", () => {
  it.each([
    ["resources", "type", RESOURCE_TYPES],
    ["resources", "pricing", PRICING],
    ["resources", "status", RESOURCE_STATUS],
    ["resources", "verification", VERIFICATION],
    ["resources", "link_status", LINK_STATUS],
    ["content_sources", "kind", SOURCE_KINDS],
    ["content_sources", "status", SOURCE_STATUS],
    ["content_sources", "captured_via", CAPTURE_CHANNELS],
    ["activity", "type", ACTIVITY_TYPES],
  ] as const)("%s.%s", (tbl, col, ts) => {
    expect(sorted(enumOf(tbl, col))).toEqual(sorted(ts));
  });

  it("resources.compat", () => {
    const m = table("resources").match(/compat <@ array\[([^\]]*)\]/);
    expect(sorted(quoted(m![1]))).toEqual(sorted(COMPAT));
  });

  it("capture_with_token accepts exactly the source kinds", () => {
    const m = sql.match(/v_kind not in \(([^)]*)\)/);
    expect(sorted(quoted(m![1]))).toEqual(sorted(SOURCE_KINDS));
  });
});

/* ── length limits ─────────────────────────────────────────────────────── */

type Def = { type: string; innerType?: z.ZodType; in?: z.ZodType; element?: z.ZodType; options?: z.ZodType[]; checks?: { _zod: { def: { check: string; maximum?: number } } }[] };
const def = (s: z.ZodType) => (s as unknown as { _zod: { def: Def } })._zod.def;

/** Strips default/nullable/catch/optional wrappers. */
function core(s: z.ZodType): z.ZodType {
  let cur = s;
  for (;;) {
    const d = def(cur);
    if (d.innerType) cur = d.innerType;
    else if (d.type === "pipe" && d.in) cur = d.in;
    else return cur;
  }
}
function maxOf(s: z.ZodType): number | null {
  const d = def(core(s));
  if (d.type === "union") {
    // e.g. url | "" | null — the string branches decide
    const strings = d.options!.map(core).filter((o) => def(o).type === "string");
    const maxes = strings.map(maxOf);
    return maxes.some((m) => m == null) ? null : Math.max(...(maxes as number[]));
  }
  const c = d.checks?.map((x) => x._zod.def).find((x) => x.check === "max_length");
  return c?.maximum ?? null;
}
const snake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

function dbLimits(tbl: string) {
  const body = table(tbl);
  const out = new Map<string, { chars?: number; items?: number }>();
  for (const m of body.matchAll(/char_length\((\w+)\)\s*(?:<=\s*(\d+)|between\s+\d+\s+and\s+(\d+))/g)) {
    out.set(m[1], { ...out.get(m[1]), chars: Number(m[2] ?? m[3]) });
  }
  for (const m of body.matchAll(/cardinality\((\w+)\)\s*<=\s*(\d+)/g)) out.set(m[1], { ...out.get(m[1]), items: Number(m[2]) });
  return out;
}

function checkFits(tbl: string, shape: Record<string, z.ZodType>) {
  const limits = dbLimits(tbl);
  const problems: string[] = [];
  for (const [key, schema] of Object.entries(shape)) {
    const lim = limits.get(snake(key));
    if (!lim) continue;
    const inner = core(schema);
    const kind = def(inner).type;
    const appMax = maxOf(inner);
    const dbMax = kind === "array" ? lim.items : lim.chars;
    if (dbMax == null) continue;
    if (appMax == null) problems.push(`${tbl}.${snake(key)}: app has no max, DB allows ${dbMax}`);
    else if (appMax > dbMax) problems.push(`${tbl}.${snake(key)}: app allows ${appMax}, DB allows ${dbMax}`);
  }
  return problems;
}

describe("app-side limits fit inside the database limits", () => {
  it.each([
    ["resources", resourceSchema.shape],
    ["categories", categorySchema.shape],
    ["collections", collectionSchema.shape],
    ["workflows", workflowSchema.shape],
    ["content_sources", sourceSchema.shape],
    ["activity", activitySchema.shape],
  ] as const)("%s", (tbl, shape) => {
    expect(checkFits(tbl, shape as unknown as Record<string, z.ZodType>)).toEqual([]);
  });

  it("workflow_steps", () => {
    const step = def(core(workflowSchema.shape.steps)).element as unknown as z.ZodObject;
    expect(checkFits("workflow_steps", step.shape as unknown as Record<string, z.ZodType>)).toEqual([]);
  });
});
