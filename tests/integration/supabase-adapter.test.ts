/**
 * Runs the real SupabaseAdapter against the real migrations on a local Postgres
 * (RLS on, Supabase auth stubs). Opt-in: AIHUB_PG_TEST=1 plus PGHOST/PGPORT/PGUSER
 * of a throwaway superuser connection. See README → Testing.
 */
import { readFileSync, readdirSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeCollection, makeSource, makeStep, makeWorkflow } from "@/lib/domain/factory";
import { applyMutation, type Mutation } from "@/lib/domain/mutations";
import { EMPTY_LIBRARY, type Library } from "@/lib/domain/types";
import { buildStarterLibrary } from "@/lib/seed";
import { SupabaseAdapter } from "@/lib/storage/supabase-adapter";
import { fakeSupabase } from "./pg-postgrest";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const DB = `aihub_it_${process.pid}`;
const enabled = process.env.AIHUB_PG_TEST === "1";

/** Order-insensitive view of a library (DB order of ties and join rows is not significant). */
function normalize(lib: Library) {
  const byId = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => a.id.localeCompare(b.id));
  return {
    ...lib,
    resources: byId(lib.resources).map((r) => ({ ...r, categoryIds: [...r.categoryIds].sort() })),
    categories: byId(lib.categories),
    collections: byId(lib.collections),
    workflows: byId(lib.workflows),
    sources: byId(lib.sources),
    activity: byId(lib.activity),
  };
}

describe.skipIf(!enabled)("SupabaseAdapter ↔ Postgres (RLS on)", () => {
  let admin: Client;
  let ca: Client;
  let cb: Client;
  let a: SupabaseAdapter;
  let b: SupabaseAdapter;
  let lib: Library = EMPTY_LIBRARY;

  async function apply(m: Mutation) {
    const next = applyMutation(lib, m);
    await a.persist(m, next, lib);
    lib = next;
  }

  beforeAll(async () => {
    admin = new Client({ database: "postgres" });
    await admin.connect();
    await admin.query(`create database ${DB}`);
    const setup = new Client({ database: DB });
    await setup.connect();
    await setup.query(readFileSync("supabase/tests/00_supabase_stubs.sql", "utf8"));
    for (const f of readdirSync("supabase/migrations").sort()) await setup.query(readFileSync(`supabase/migrations/${f}`, "utf8"));
    await setup.query(`insert into auth.users values ('${A}','a@example.com'), ('${B}','b@example.com')`);
    await setup.end();
    ca = new Client({ database: DB });
    cb = new Client({ database: DB });
    await ca.connect();
    await cb.connect();
    a = new SupabaseAdapter(fakeSupabase(ca, A) as unknown as SupabaseClient, A);
    b = new SupabaseAdapter(fakeSupabase(cb, B) as unknown as SupabaseClient, B);
  });

  afterAll(async () => {
    await ca?.end();
    await cb?.end();
    await admin?.query(`drop database if exists ${DB} with (force)`);
    await admin?.end();
  });

  it("stores the starter library and loads it back unchanged", async () => {
    const starter = buildStarterLibrary();
    await apply({ type: "library.replace", library: starter });
    expect(normalize(await a.load())).toEqual(normalize(lib));
    expect(lib.resources.length).toBeGreaterThanOrEqual(24);
  });

  it("persists incremental edits, join tables and cascades", async () => {
    const [r1, r2, r3] = lib.resources;
    const lastCat = lib.categories.at(-1)!;
    await apply({ type: "resource.patch", id: r1.id, patch: { categoryIds: [lastCat.id], tags: ["x", "y"], favorite: true, rating: 4, lastUsedAt: new Date().toISOString() } });

    const col = makeCollection({ name: "לקוח חדש", resourceIds: [r2.id, r1.id, r3.id] });
    await apply({ type: "collection.upsert", collection: col });

    const s1 = makeStep({ title: "מחקר", resourceIds: [r1.id] });
    const s2 = makeStep({ title: "עיצוב", resourceIds: [r2.id, r3.id], pendingToolNames: ["כלי עתידי"] });
    const s3 = makeStep({ title: "פיתוח" });
    const wf = makeWorkflow({ name: "דף נחיתה", steps: [s1, s2, s3] });
    await apply({ type: "workflow.upsert", workflow: wf });
    // reorder + drop a step
    await apply({ type: "workflow.upsert", workflow: { ...wf, steps: [s2, s1], updatedAt: new Date().toISOString() } });

    const src = makeSource({ kind: "article", url: "https://example.com/post", title: "מאמר", text: "טקסט", links: [{ resourceId: r3.id, verified: true, note: null }] });
    await apply({ type: "source.upsert", source: src });

    // deleting r3 must cascade out of the collection, the workflow step and the source links
    await apply({ type: "resource.delete", id: r3.id });
    await apply({ type: "category.delete", id: lastCat.id });

    const loaded = await a.load();
    expect(normalize(loaded)).toEqual(normalize(lib));
    expect(loaded.collections.find((c) => c.id === col.id)?.resourceIds).toEqual([r2.id, r1.id]);
    expect(loaded.workflows.find((w) => w.id === wf.id)?.steps.map((s) => s.title)).toEqual(["עיצוב", "מחקר"]);
  });

  it("isolates users: B sees nothing and cannot touch A's rows", async () => {
    expect((await b.load()).resources).toHaveLength(0);
    const victim = lib.resources[0];
    // overwrite A's resource by id
    const hijack = { ...EMPTY_LIBRARY, resources: [{ ...victim, name: "pwned" }] };
    await expect(b.persist({ type: "library.replace", library: hijack }, hijack, EMPTY_LIBRARY)).rejects.toThrow();
    // link A's resource into B's own collection
    const sneaky = { ...EMPTY_LIBRARY, collections: [makeCollection({ name: "x", resourceIds: [victim.id] })] };
    await expect(b.persist({ type: "library.replace", library: sneaky }, sneaky, EMPTY_LIBRARY)).rejects.toThrow();
    expect((await a.load()).resources.find((r) => r.id === victim.id)?.name).toBe(victim.name);
  });

  it("replaces a non-empty library (reload starter) without unique-key clashes", async () => {
    const fresh = buildStarterLibrary();
    await apply({ type: "library.replace", library: { ...fresh, activity: lib.activity } });
    expect(normalize(await a.load())).toEqual(normalize(lib));
  });
});
