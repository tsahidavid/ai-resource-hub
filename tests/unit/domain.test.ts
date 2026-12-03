import { describe, expect, it } from "vitest";
import { exportCsv, findDuplicate, mergeLibraries, parseBackupJson, parseResourcesCsv, exportJson } from "@/lib/domain/backup";
import { findMentions, suggest } from "@/lib/domain/classifier";
import { makeResource } from "@/lib/domain/factory";
import { applyMutation } from "@/lib/domain/mutations";
import { EMPTY_FILTERS, filterResources, normalizeText, searchResources, tokenVariants } from "@/lib/domain/search";
import { detectSourceKind, extractUrls, normalizeUrl, parseGithubRepo } from "@/lib/domain/url";
import { buildStarterLibrary, SEED_RESOURCES } from "@/lib/seed";

const lib = buildStarterLibrary();
const byName = (n: string) => lib.resources.find((r) => r.name === n)!;

describe("seed", () => {
  it("has the 24 resources, 14 categories, 3 sources and the workflow", () => {
    expect(SEED_RESOURCES).toHaveLength(24);
    expect(lib.resources).toHaveLength(24);
    expect(lib.categories).toHaveLength(14);
    expect(lib.sources).toHaveLength(3);
    expect(lib.workflows[0].steps).toHaveLength(5);
  });
  it("resolves every category and workflow reference", () => {
    const catIds = new Set(lib.categories.map((c) => c.id));
    for (const r of lib.resources) {
      expect(r.categoryIds.length, r.name).toBeGreaterThan(0);
      for (const id of r.categoryIds) expect(catIds.has(id)).toBe(true);
    }
    const resIds = new Set(lib.resources.map((r) => r.id));
    for (const s of lib.workflows[0].steps) for (const id of s.resourceIds) expect(resIds.has(id)).toBe(true);
  });
  it("never claims an unverified site is verified", () => {
    expect(byName("Land-book").verification).toBe("unverified");
    expect(byName("Godly").linkStatus).toBe("redirect");
  });
  it("passes its own backup schema (round trip)", () => {
    const { library, issues } = parseBackupJson(exportJson(lib));
    expect(issues).toEqual([]);
    expect(library?.resources).toHaveLength(24);
  });
  it("has no duplicate URLs", () => {
    const keys = lib.resources.map((r) => normalizeUrl(r.url));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("url utils", () => {
  it("normalizes for duplicate detection", () => {
    expect(normalizeUrl("https://www.Awwwards.com/")).toBe("awwwards.com");
    expect(normalizeUrl("awwwards.com/?utm_source=x")).toBe("awwwards.com");
    expect(normalizeUrl("https://github.com/PBakaus/Impeccable/")).toBe("github.com/pbakaus/impeccable");
  });
  it("extracts URLs and bare domains from captions", () => {
    const urls = extractUrls("Try horizonx.so and https://beui.dev/docs, also bencho.dev. Mail me@x.com");
    expect(urls.map(normalizeUrl)).toEqual(["beui.dev/docs", "horizonx.so", "bencho.dev"]);
  });
  it("detects source kinds", () => {
    expect(detectSourceKind("https://www.instagram.com/reel/abc/")).toBe("instagram_reel");
    expect(detectSourceKind("https://www.instagram.com/p/abc/")).toBe("instagram_post");
    expect(detectSourceKind("https://youtu.be/abc")).toBe("youtube");
    expect(detectSourceKind("https://x.com/a/status/1")).toBe("x_post");
    expect(detectSourceKind(null)).toBe("text");
  });
  it("parses GitHub repos", () => {
    expect(parseGithubRepo("https://github.com/Nutlope/hallmark.git")).toEqual({ owner: "Nutlope", repo: "hallmark" });
    expect(parseGithubRepo("https://github.com/Nutlope")).toBeNull();
  });
});

describe("search (Hebrew + English)", () => {
  it("normalizes final letters and niqqud", () => {
    expect(normalizeText("קוֹמְפּוֹנֶנְטִים")).toBe(normalizeText("קומפוננטימ"));
  });
  it("strips Hebrew prefixes", () => {
    expect(tokenVariants("לאנימציות")).toContain("אנימציות");
  });
  it("finds by name, tag and category", () => {
    expect(searchResources(lib.resources, lib.categories, "beui")[0].name).toBe("beUI");
    expect(searchResources(lib.resources, lib.categories, "dashboards")[0].name).toBe("BoardUI");
  });
  it("matches across languages via synonyms", () => {
    const names = searchResources(lib.resources, lib.categories, "אנימציות").map((r) => r.name);
    expect(names).toContain("Transitions.dev");
    const fonts = searchResources(lib.resources, lib.categories, "פונט").map((r) => r.name);
    expect(fonts).toContain("Grid Fonts");
  });
  it("returns nothing for gibberish", () => {
    expect(searchResources(lib.resources, lib.categories, "zzqqxx")).toHaveLength(0);
  });
  it("filters by facets", () => {
    const react = filterResources(lib.resources, lib.categories, { ...EMPTY_FILTERS, compat: ["react", "mcp"] });
    expect(react.every((r) => r.compat.includes("react") && r.compat.includes("mcp"))).toBe(true);
    const paid = filterResources(lib.resources, lib.categories, { ...EMPTY_FILTERS, pricing: ["paid"] });
    expect(paid.map((r) => r.name).sort()).toEqual(["HorizonX", "MotionSites"]);
  });
});

describe("mutations", () => {
  it("cascades a resource delete into collections, workflows and sources", () => {
    const target = byName("Impeccable");
    const withCol = applyMutation(lib, {
      type: "collection.upsert",
      collection: { id: crypto.randomUUID(), name: "x", description: "", icon: "folder", resourceIds: [target.id], createdAt: "2026-01-01", updatedAt: "2026-01-01" },
    });
    const next = applyMutation(withCol, { type: "resource.delete", id: target.id });
    expect(next.resources.find((r) => r.id === target.id)).toBeUndefined();
    expect(next.collections[0].resourceIds).toEqual([]);
    expect(next.workflows[0].steps.flatMap((s) => s.resourceIds)).not.toContain(target.id);
    expect(next.sources.flatMap((s) => s.links.map((l) => l.resourceId))).not.toContain(target.id);
  });
  it("removes a deleted category from resources", () => {
    const cat = lib.categories[0];
    const next = applyMutation(lib, { type: "category.delete", id: cat.id });
    expect(next.resources.some((r) => r.categoryIds.includes(cat.id))).toBe(false);
  });
});

describe("import / export", () => {
  it("dedupes on merge by normalized URL", () => {
    const incoming = { ...lib, resources: [makeResource({ name: "Awwwards copy", url: "awwwards.com" }), makeResource({ name: "New", url: "https://new-tool.dev" })] };
    const { stats, library } = mergeLibraries(lib, incoming);
    expect(stats.added).toBe(1);
    expect(stats.duplicates).toBe(1);
    expect(library.resources).toHaveLength(25);
  });
  it("round-trips CSV and guards against formula injection", () => {
    const evil = { ...lib, resources: [makeResource({ name: "=HYPERLINK(1)", url: "https://a.dev" })] };
    expect(exportCsv(evil)).toContain("'=HYPERLINK(1)");
    const csv = exportCsv(lib);
    const { resources, issues } = parseResourcesCsv(csv, lib.categories);
    expect(issues).toEqual([]);
    expect(resources).toHaveLength(24);
    expect(resources.find((r) => r.name === "beUI")?.categoryIds.length).toBeGreaterThan(0);
  });
  it("accepts Hebrew headers and skips rows without URL", () => {
    const { resources, issues } = parseResourcesCsv("שם,כתובת,קטגוריות\nטסט,test.dev,כלים חדשים\nבלי,,\n", lib.categories);
    expect(resources).toHaveLength(1);
    expect(issues).toHaveLength(1);
  });
  it("finds duplicates including GitHub URLs", () => {
    expect(findDuplicate(lib.resources, "https://github.com/pbakaus/impeccable")?.name).toBe("Impeccable");
    expect(findDuplicate(lib.resources, "https://unknown.dev")).toBeUndefined();
  });
});

describe("classifier", () => {
  it("suggests categories, compat and type from metadata", () => {
    const s = suggest({ url: "https://x.dev", title: "Animated components for React", description: "Copy paste UI components with Framer Motion and Tailwind. MCP server included." });
    expect(s.categorySlugs).toContain("ui-components");
    expect(s.categorySlugs).toContain("animation");
    expect(s.compat).toEqual(expect.arrayContaining(["react", "mcp"]));
  });
  it("marks GitHub repos as open source + free", () => {
    const s = suggest({ url: "https://github.com/a/b", title: "a skill", topics: ["claude-code"], isGithubRepo: true });
    expect(s.openSource).toBe(true);
    expect(s.pricing).toBe("free");
    expect(s.categorySlugs).toContain("github-repos");
  });
  it("finds library tools mentioned in a caption", () => {
    const m = findMentions("1. Motionsites AI 2. liquidglassdesign 3. Gridfonts Studio", lib.resources).map((r) => r.name);
    expect(m.sort()).toEqual(["Grid Fonts", "Liquid Glass Design", "MotionSites"]);
  });
});
