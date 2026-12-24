import { describe, expect, test } from "bun:test";
import { truncateForChip, wrapPolicy } from "../src/text";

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
function hasLoneSurrogate(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
}

describe("stage 75 — text helpers contracts + Unicode property tests", () => {
  test("wrapPolicy matches docs/121 §4 policy exactly", () => {
    expect(wrapPolicy("prose")).toEqual({ overflowWrap: "break-word", wordBreak: "normal", whiteSpace: "normal" });
    for (const kind of ["code", "path", "hash", "url"] as const) {
      const p = wrapPolicy(kind);
      expect(p.overflowWrap).toBe("anywhere");
      expect(p.wordBreak).toBe("normal");
      expect(p.minInlineSize).toBe("12ch");
    }
    expect(wrapPolicy("chip")).toEqual({ overflowWrap: "normal", wordBreak: "normal", whiteSpace: "nowrap", textOverflow: "ellipsis" });
    expect(wrapPolicy("unknown" as any).overflowWrap).toBe("break-word");
  });

  test("truncateForChip examples: Persian ZWNJ, emoji ZWJ, combining marks, bidi", () => {
    expect(truncateForChip("hello world", 5)).toBe("hello…");
    expect(truncateForChip("hello", 5)).toBe("hello");
    expect(truncateForChip("hello", 0)).toBe("…");
    expect(truncateForChip("", 5)).toBe("");
    // ZWNJ-joined Persian word is not split in the middle of the join
    const fa = "می‌شود";
    const cut = truncateForChip(fa, 3);
    expect(cut.endsWith("…")).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(4);
    expect(cut).not.toContain("\u200c…");
    // emoji ZWJ family not split into lone surrogate / partial cluster
    const fam = "👨‍👩‍👧‍👦";
    const t = truncateForChip(fam + " family", 2);
    expect(hasLoneSurrogate(t)).toBe(false);
    expect(t.length).toBeLessThanOrEqual(3);
    // combining mark stays with base if kept
    const comb = "e\u0301clair";
    const tc = truncateForChip(comb, 2);
    expect(hasLoneSurrogate(tc)).toBe(false);
    expect(tc.length).toBeLessThanOrEqual(3);
    // idempotence
    for (const s of ["می‌شود سلام دنیا", "a".repeat(50), "🚀🧪 emoji", comb]) {
      for (const n of [0, 1, 3, 7, 12]) {
        const once = truncateForChip(s, n);
        expect(truncateForChip(once, n)).toBe(once);
      }
    }
  });

  test("500 random Unicode strings: no crash, length bound, no lone surrogate, idempotence", () => {
    const seed = 0x75a11;
    const rng = mulberry32(seed);
    const pools = [
      "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ",
      "پچخجچحخهعغفقکگلمنوهی‌ٔ",
      "العربية עברית 中文日本語한국어",
      "🚀🧪👨‍👩‍👧‍👦🏳️‍🌈",
      "e\u0301a\u0308\u0323",
      "\u202b\u202c\u200e\u200f\u200c",
    ];
    for (let i = 0; i < 500; i++) {
      const len = rng() < 0.02 ? 2000 : Math.floor(rng() * 120);
      let s = "";
      for (let j = 0; j < len; j++) {
        const pool = pools[Math.floor(rng() * pools.length)];
        s += pool[Math.floor(rng() * pool.length)];
      }
      const max = Math.floor(rng() * 20);
      try {
        const out = truncateForChip(s, max);
        expect(typeof out).toBe("string");
        expect(out.length).toBeLessThanOrEqual(max + 1);
        expect(hasLoneSurrogate(out)).toBe(false);
        expect(truncateForChip(out, max)).toBe(out);
      } catch (err) {
        throw new Error(`seed=${seed} case=${i} max=${max}: ${String(err)}`);
      }
    }
    // huge 10k string handled quickly
    const t0 = performance.now();
    const big = truncateForChip("پروژهٔ "+"می‌شود ".repeat(1500), 20);
    expect(big.length).toBeLessThanOrEqual(21);
    expect(performance.now() - t0).toBeLessThan(200);
    // lone surrogates in input repaired, no crash
    expect(hasLoneSurrogate(truncateForChip("abc\uD800def", 10))).toBe(false);
  });
});
