import { describe, expect, test } from "bun:test";
import {
  MODERATION_REPORT_THRESHOLD,
  builtInGalleryItems,
  canonicalJson,
  createCommunityItem,
  lineageFor,
  moderationStatus,
  parseCommunityItems,
  parseReportStore,
  rateItem,
  remixProjectFromItem,
  reportItem,
  searchGallery,
  serializeCommunityItems,
  sortGallery,
  summarizeRatings,
  templateSigningPayload,
  verifyPayloadSignature,
  verifyTemplateSignature,
} from "../src/gallery";
import { TEMPLATE_SIGNATURES } from "../src/gallery-signatures";
import { instantiateTemplate, listTemplates } from "../src/templates";
import { validateProject } from "../src/validator";
import { generateProjectFiles } from "../src/codegen";

function nodeIds(project: any): string[] {
  const ids: string[] = [];
  const walk = (v: any) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      if (typeof v.id === "string") ids.push(v.id);
      for (const [k, val] of Object.entries(v)) if (k !== "id") walk(val);
    }
  };
  walk(project.tree);
  return ids;
}

describe("gallery: signed official templates", () => {
  test("every built-in template has a valid ECDSA P-256 signature", async () => {
    const templates = listTemplates();
    expect(Object.keys(TEMPLATE_SIGNATURES).sort()).toEqual(templates.map((t) => t.id).sort());
    for (const tpl of templates) {
      const res = await verifyTemplateSignature(tpl.id);
      expect(res.status).toBe("verified");
    }
    expect((await verifyTemplateSignature("does-not-exist")).status).toBe("unsigned");
  });

  test("tampered payload or signature fails verification", async () => {
    const payload = templateSigningPayload("greeter");
    const sig = TEMPLATE_SIGNATURES.greeter;
    expect(await verifyPayloadSignature(payload, sig)).toBe(true);
    expect(await verifyPayloadSignature(payload.replace("Hello", "Hacked"), sig)).toBe(false);
    expect(await verifyPayloadSignature(payload, sig.slice(0, -4) + "AAAA")).toBe(false);
    expect(await verifyPayloadSignature(payload, "not-base64!!!")).toBe(false);
    expect(await verifyPayloadSignature(payload, "")).toBe(false);
  });

  test("built-in gallery items are official, signed and searchable/sortable", () => {
    const items = builtInGalleryItems();
    expect(items.length).toBeGreaterThanOrEqual(7);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    for (const it of items) {
      expect(it.official).toBe(true);
      expect(it.signed).toBe(true);
      expect(it.templateId).toBeTruthy();
      expect(it.title.fa.length).toBeGreaterThan(1);
      expect(it.ratings.length).toBeGreaterThan(0);
      expect(moderationStatus(it).flagged).toBe(false);
    }
    expect(searchGallery(items, "telegram").some((i) => i.templateId === "telegram-bot")).toBe(true);
    expect(searchGallery(items, "بازی").some((i) => i.templateId === "guessing")).toBe(true);
    const byRating = sortGallery(items, "rating");
    const r0 = summarizeRatings(byRating[0].ratings).average;
    const rLast = summarizeRatings(byRating[byRating.length - 1].ratings).average;
    expect(r0).toBeGreaterThanOrEqual(rLast);
    expect(sortGallery(items, "name")[0].title.en.localeCompare(sortGallery(items, "name")[1].title.en)).toBeLessThan(0);
  });
});

describe("gallery: ratings and moderation", () => {
  test("ratings validate range and summarize correctly", () => {
    let item = builtInGalleryItems()[0];
    const before = item.ratings.length;
    item = rateItem(item, 5)!;
    expect(item.ratings.length).toBe(before + 1);
    expect(rateItem(item, 0)).toBeNull();
    expect(rateItem(item, 6)).toBeNull();
    expect(rateItem(item, 3.5)).toBeNull();
    expect(summarizeRatings([])).toEqual({ average: 0, count: 0 });
    expect(summarizeRatings([5, 4, 4])).toEqual({ average: 4.3, count: 3 });
    expect(summarizeRatings([9, 0, 5])).toEqual({ average: 5, count: 1 });
  });

  test("reports accumulate and flag items at threshold", () => {
    let item = builtInGalleryItems()[1];
    expect(moderationStatus(item)).toEqual({ reports: 0, flagged: false });
    for (let i = 1; i <= MODERATION_REPORT_THRESHOLD; i++) {
      item = reportItem(item, "spam " + i, "2026-01-01T00:00:00.000Z");
      expect(item.reports.length).toBe(i);
      expect(moderationStatus(item).flagged).toBe(i >= MODERATION_REPORT_THRESHOLD);
    }
    expect(reportItem(item, "   ").reports.at(-1)?.reason).toBe("Reported by a user");
    expect(reportItem(item, "x".repeat(500)).reports.at(-1)?.reason.length).toBe(200);
  });
});

describe("gallery: publishing, remixing and lineage", () => {
  test("publishing snapshots a valid project with metadata and size checks", () => {
    const project = instantiateTemplate("todo", "My Tasks")!;
    const item = createCommunityItem({
      project,
      titleEn: "  Task Buddy  ",
      titleFa: "رفیق کارها",
      descEn: "A friendly task list",
      descFa: "فهرست کارهای مهربان",
      author: "Ada",
      tags: ["Tasks", "tasks", " beginner "],
      parentId: "official:todo",
    }, "2026-03-01T00:00:00.000Z");
    expect(item.official).toBe(false);
    expect(item.signed).toBe(false);
    expect(item.title).toEqual({ en: "Task Buddy", fa: "رفیق کارها" });
    expect(item.tags).toEqual(["tasks", "beginner"]);
    expect(item.parentId).toBe("official:todo");
    expect(item.rootId).toBe("official:todo");
    expect(item.project?.tree[0].name).toBe(project.tree[0].name);
    // snapshot is independent from later edits
    project.tree[0].name = "changed";
    expect((item.project!.tree[0] as any).name).not.toBe("changed");
    // empty title falls back to project name
    const fallback = createCommunityItem({ project: instantiateTemplate("greeter")!, titleEn: "", descEn: "" });
    expect(fallback.title.en.length).toBeGreaterThan(0);
    expect(() => createCommunityItem({ project: { nope: true } as any, titleEn: "x", descEn: "y" })).toThrow();
    // oversized project rejected
    const big = instantiateTemplate("greeter")!;
    (big.tree[0] as any).body = [{ id: "raw1", kind: "raw", code: "x = '" + "a".repeat(650_000) + "'" }];
    expect(() => createCommunityItem({ project: big, titleEn: "Big", descEn: "Big" })).toThrow(/too large/);
  });

  test("remixing official and community items creates fresh IDs and preserves behavior", () => {
    const official = builtInGalleryItems().find((i) => i.templateId === "telegram-bot")!;
    const r1 = remixProjectFromItem(official)!;
    expect(r1.meta).toMatchObject({ remixOfId: official.id, remixOfTitle: official.title.en, parentId: official.id });
    expect(r1.project.name).toContain("Remix of");
    expect(r1.project.settings.dependencies).toEqual(["python-telegram-bot>=21.0"]);
    expect(validateProject(r1.project).filter((d) => d.severity === "error")).toEqual([]);

    const base = instantiateTemplate("data-report")!;
    const originalIds = new Set(nodeIds(base));
    const item = createCommunityItem({ project: base, titleEn: "Report Remix", descEn: "d", parentId: "official:data-report" });
    const r2 = remixProjectFromItem(item)!;
    expect(r2.project.id).not.toBe(item.project!.id);
    expect(r2.meta.parentId).toBe(item.id);
    expect(r2.meta.rootId).toBe("official:data-report");
    const newIds = nodeIds(r2.project);
    expect(newIds.every((id) => !originalIds.has(id))).toBe(true);
    expect(new Set(newIds).size).toBe(newIds.length);
    expect(validateProject(r2.project).filter((d) => d.severity === "error")).toEqual([]);
    // behavior/files structure preserved
    const f1 = generateProjectFiles(base).map((f) => f.path);
    const f2 = generateProjectFiles(r2.project).map((f) => f.path);
    expect(f2).toEqual(f1);
    // invalid/missing project returns null
    expect(remixProjectFromItem({ ...item, project: undefined })).toBeNull();
    expect(remixProjectFromItem({ ...item, project: { bad: true } as any })).toBeNull();
    expect(remixProjectFromItem({ ...official, templateId: "nope" })).toBeNull();
  });

  test("lineage chain is ordered root -> item and guards cycles", () => {
    const items = builtInGalleryItems();
    const official = items.find((i) => i.id === "official:todo")!;
    const first = createCommunityItem({ project: instantiateTemplate("todo")!, titleEn: "First Remix", descEn: "d", parentId: official.id });
    const second = createCommunityItem({ project: instantiateTemplate("todo")!, titleEn: "Second Remix", descEn: "d", parentId: first.id, rootId: official.id });
    const all = [...items, first, second];
    expect(lineageFor(second, all)).toEqual([official.title.en, "First Remix", "Second Remix"]);
    // cycle guard
    const cyclicA = { ...first, id: "cyc_a", title: { en: "A", fa: "A" }, parentId: "cyc_b" };
    const cyclicB = { ...first, id: "cyc_b", title: { en: "B", fa: "B" }, parentId: "cyc_a" };
    expect(lineageFor(cyclicA, [cyclicA, cyclicB]).length).toBeLessThanOrEqual(2);
  });

  test("community serialization round-trips and rejects corrupt/official entries", () => {
    const items = builtInGalleryItems();
    const community = createCommunityItem({ project: instantiateTemplate("greeter")!, titleEn: "Mine", descEn: "d" });
    const raw = serializeCommunityItems([...items, community]);
    const parsed = parseCommunityItems(raw);
    expect(parsed.length).toBe(1);
    expect(parsed[0].id).toBe(community.id);
    expect(parsed[0].project?.tree.length).toBeGreaterThan(0);
    expect(parseCommunityItems("{oops")).toEqual([]);
    expect(parseCommunityItems(JSON.stringify([{ ...community, official: true }]))).toEqual([]);
    expect(parseCommunityItems(JSON.stringify([{ ...community, project: { bad: true } }]))).toEqual([]);
    expect(parseReportStore(null)).toEqual({});
    expect(parseReportStore("{")).toEqual({});
    const store = parseReportStore(JSON.stringify({ "official:todo": { reason: "x", at: "t" } }));
    expect(store["official:todo"].reason).toBe("x");
  });

  test("canonicalJson is deterministic regardless of key order", () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 4, c: 3 }] })).toBe('{"a":[2,{"c":3,"d":4}],"b":1}');
    expect(canonicalJson({ b: 1, a: [2, { d: 4, c: 3 }] })).toBe(canonicalJson({ a: [2, { c: 3, d: 4 }], b: 1 }));
    expect(canonicalJson({ x: undefined, y: null })).toBe('{"y":null}');
  });
});
