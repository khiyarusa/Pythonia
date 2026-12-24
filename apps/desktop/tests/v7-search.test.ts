import { describe, expect, test } from "bun:test";
import { searchBlocks } from "../src/blockly/search";
import { blockMeta } from "../src/blockly/messages";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("stage 74 — block search contracts and property tests (docs/121 §6)", () => {
  test("empty query returns curated starter set; results are real blocks; deterministic; synonym rank below exact name", () => {
    for (const lang of ["en", "fa"] as const) {
      const starters = searchBlocks("", lang, 8);
      expect(starters.length).toBeGreaterThan(0);
      expect(starters.length).toBeLessThanOrEqual(6);
      expect(starters.length).toBeLessThan(blockMeta(lang).length);
      expect(starters.some((r) => r.type === "py_print")).toBe(true);
      expect(searchBlocks("   ", lang, 8).length).toBe(starters.length);
    }
    const allEn = new Set(blockMeta("en").map((m) => m.type));
    const allFa = new Set(blockMeta("fa").map((m) => m.type));
    const fa = searchBlocks("چاپ کن", "fa", 8);
    expect(fa[0]?.type).toBe("py_print");
    expect(fa[0]?.score).toBeGreaterThanOrEqual(95);
    for (const r of fa) expect(allFa.has(r.type)).toBe(true);
    // exact name should outrank synonym match for same prefix query
    const show = searchBlocks("show", "en", 8);
    expect(show.length).toBeGreaterThan(0);
    for (const r of show) expect(allEn.has(r.type)).toBe(true);
    expect(show.find((r) => r.type === "py_print")?.score).toBe(95); // exact synonym ranks below exact name (100)
    const printExact = searchBlocks("print", "en", 8);
    expect(printExact[0]?.type).toBe("py_print");
    expect(printExact[0].score).toBeGreaterThanOrEqual(100);
    // deterministic + no duplicates + limit respected
    expect(searchBlocks("loop", "en", 8).map((r) => r.type)).toEqual(searchBlocks("loop", "en", 8).map((r) => r.type));
    expect(new Set(printExact.slice(0, 4).map((r) => r.type)).size).toBe(printExact.slice(0, 4).length);
    expect(searchBlocks("print", "en", 2).length).toBeLessThanOrEqual(2);
  });

  test("500 random queries never throw, return real unique blocks deterministically and fit the 50ms budget", () => {
    const seed = 0x74c0de;
    const rng = mulberry32(seed);
    const vocab = [
      ...blockMeta("en").flatMap((m) => [m.name, m.type]),
      ...blockMeta("fa").map((m) => m.name),
      "چاپ کن", "حلقه", "اگر", "ربات", "سایت", "فایل", "", "   ", ".*+?^${}()|[]\\", "a".repeat(500), "🚀", "x\u0000y", "\u200c", "PRINT", "Loop", "  print  ",
    ];
    const noiseChars = "abcxyz0123 .,-_/(\\|*+?[]{}چاپحلقهاگر🚀\u200c\u0000\n\t";
    for (let i = 0; i < 500; i++) {
      const q = rng() < 0.55
        ? vocab[Math.floor(rng() * vocab.length)]
        : Array.from({ length: Math.floor(rng() * 24) }, () => noiseChars[Math.floor(rng() * noiseChars.length)]).join("");
      const lang = rng() < 0.5 ? "en" : "fa";
      const limit = 1 + Math.floor(rng() * 8);
      let r1: ReturnType<typeof searchBlocks>;
      try {
        r1 = searchBlocks(q, lang, limit);
        const r2 = searchBlocks(q, lang, limit);
        expect(r1.length).toBeLessThanOrEqual(limit);
        expect(r2.map((r) => r.type)).toEqual(r1.map((r) => r.type));
        expect(new Set(r1.map((r) => r.type)).size).toBe(r1.length);
        const valid = new Set(blockMeta(lang).map((m) => m.type));
        for (const r of r1) {
          expect(valid.has(r.type)).toBe(true);
          expect(r.name.length).toBeGreaterThan(0);
          expect(r.score).toBeGreaterThan(0);
        }
        if (!q.trim()) expect(r1.length).toBeLessThanOrEqual(6);
      } catch (err) {
        throw new Error(`seed=${seed} case=${i} q=${JSON.stringify(q)} lang=${lang}: ${String(err)}`);
      }
    }
    // budget: full catalog query loop <= 50ms per call on CI profile (allow generous total)
    const t0 = performance.now();
    const runs = 200;
    for (let i = 0; i < runs; i++) searchBlocks(i % 2 ? "چاپ کن" : "print", i % 2 ? "fa" : "en", 8);
    const avgMs = (performance.now() - t0) / runs;
    expect(avgMs).toBeLessThanOrEqual(50);
  });
});
