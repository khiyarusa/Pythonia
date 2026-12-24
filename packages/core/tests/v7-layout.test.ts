import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  canvasShare,
  legacyContainerShare,
  rectUnionArea,
  usableShare,
  type RectInput,
} from "../src/layout";

// Stage 70 — contracts + property-based tests for docs/121 §1.
// Seeded RNG, 1,500 cases per property; any failure prints its seed.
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

function randomRect(rng: () => number, opts: { positioned?: boolean; huge?: boolean; offscreen?: boolean } = {}): RectInput {
  const scale = opts.huge ? 1e6 : 2000;
  const width = rng() < 0.08 ? 0 : rng() * scale;
  const height = rng() < 0.08 ? 0 : rng() * scale;
  if (!opts.positioned) return { width, height };
  const base = opts.offscreen ? (rng() < 0.5 ? -scale : scale) : 0;
  return { x: base + (rng() - 0.3) * scale, y: base + (rng() - 0.3) * scale, width, height };
}

// Minimal shrinker for a rect-set property failure (printed with seed).
function shrinkRects(rects: RectInput[], fails: (r: RectInput[]) => boolean): RectInput[] {
  let cur = rects.slice();
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < cur.length; i++) {
      const without = cur.slice(0, i).concat(cur.slice(i + 1));
      if (without.length && fails(without)) {
        cur = without;
        changed = true;
        break;
      }
    }
    for (let i = 0; i < cur.length; i++) {
      const r = cur[i];
      for (const candidate of [
        { ...r, width: Math.floor(r.width / 2) },
        { ...r, height: Math.floor(r.height / 2) },
      ]) {
        const next = cur.slice();
        next[i] = candidate;
        if (fails(next)) {
          cur = next;
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }
  return cur;
}

function sumArea(rects: RectInput[]): number {
  return rects.reduce((s, r) => s + Math.max(0, r.width) * Math.max(0, r.height), 0);
}
function maxArea(rects: RectInput[]): number {
  return rects.reduce((m, r) => Math.max(m, Math.max(0, r.width) * Math.max(0, r.height)), 0);
}

describe("stage 70 — v7 rect math contracts", () => {
  test("rectUnionArea properties hold for 1,500 random rect sets", () => {
    const seed = 0x70a11;
    const rng = mulberry32(seed);
    for (let i = 0; i < 1500; i++) {
      const n = 1 + Math.floor(rng() * 8);
      const rects = Array.from({ length: n }, () => randomRect(rng, { positioned: true, huge: rng() < 0.1, offscreen: rng() < 0.1 }));
      const union = rectUnionArea(rects);
      const sum = sumArea(rects);
      const max = maxArea(rects);
      try {
        expect(Number.isFinite(union)).toBe(true);
        const tol = 1e-9 * Math.max(1, sum);
        expect(union).toBeGreaterThanOrEqual(max - tol);
        expect(union).toBeLessThanOrEqual(sum + tol);
        // adding a rect never decreases the result
        const extra = randomRect(rng, { positioned: true });
        expect(rectUnionArea([...rects, extra])).toBeGreaterThanOrEqual(union - tol);
        // order invariance
        const reversed = rects.slice().reverse();
        expect(Math.abs(rectUnionArea(reversed) - union)).toBeLessThan(1e-3 * Math.max(1, union));
        // splitting a rect along either axis within epsilon
        const first = rects[0];
        if (first.width > 1 && Number.isFinite(first.x)) {
          const half = { ...first, x: (first.x ?? 0) - 5, width: first.width / 2 };
          const left = { ...first, x: half.x, width: first.width / 2 };
          const right = { ...first, x: half.x + half.width, width: first.width - half.width, height: first.height };
          const split = [...rects.slice(1), left, right];
          expect(Math.abs(rectUnionArea(split) - union)).toBeLessThan(1e-2 * Math.max(1, union));
        }
      } catch (err) {
        const shrunk = shrinkRects(rects, (r) => {
          const u = rectUnionArea(r);
          const t = 1e-9 * Math.max(1, sumArea(r));
          return !(Number.isFinite(u) && u >= maxArea(r) - t && u <= sumArea(r) + t);
        });
        throw new Error(`seed=${seed} case=${i} rects=${JSON.stringify(shrunk)}: ${String(err)}`);
      }
    }
    // pairwise disjoint => union equals sum
    const disjoint = [{ x: 0, y: 0, width: 10, height: 10 }, { x: 20, y: 0, width: 5, height: 5 }, { x: 0, y: 30, width: 7, height: 2 }];
    expect(rectUnionArea(disjoint)).toBe(100 + 25 + 14);
    // negative / NaN clamped, never propagated
    expect(rectUnionArea([{ x: NaN, y: 0, width: -5, height: 10 }, { x: 0, y: 0, width: NaN, height: NaN }])).toBe(0);
    expect(rectUnionArea([])).toBe(0);
  });

  test("committed regression corpus stays valid", () => {
    const corpus = JSON.parse(readFileSync(join(import.meta.dir, "fixtures/v7-layout-corpus.json"), "utf8")) as Array<{
      name: string;
      rects: RectInput[];
      expected: number;
    }>;
    expect(corpus.length).toBeGreaterThanOrEqual(6);
    for (const c of corpus) {
      expect(rectUnionArea(c.rects)).toBeCloseTo(c.expected, 6);
    }
  });

  test("canvasShare and usableShare properties hold for 1,500 random cases", () => {
    const seed = 0x70b22;
    const rng = mulberry32(seed);
    for (let i = 0; i < 1500; i++) {
      const vw = 280 + rng() * (5120 - 280);
      const vh = 200 + rng() * (3000 - 200);
      const viewport = { width: vw, height: vh };
      const canvas = randomRect(rng, { positioned: true, huge: rng() < 0.05, offscreen: rng() < 0.1 });
      const canvasCS = canvasShare(canvas, viewport);
      const occluders = Array.from({ length: Math.floor(rng() * 5) }, () => randomRect(rng, { positioned: true }));
      const usable = usableShare(canvas, occluders, viewport);
      try {
        expect(canvasCS).toBeGreaterThanOrEqual(0);
        expect(canvasCS).toBeLessThanOrEqual(1);
        expect(usable).toBeGreaterThanOrEqual(0);
        expect(usable).toBeLessThanOrEqual(canvasCS + 1e-12);
        expect(usableShare(canvas, [], viewport)).toBeCloseTo(canvasCS, 12);
        // shrinking an occluder never decreases usableShare
        if (occluders.length) {
          const shrunk = occluders.map((o, idx) => (idx === 0 ? { ...o, width: Math.max(0, (o.width ?? 0) / 2), height: Math.max(0, (o.height ?? 0) / 2) } : o));
          expect(usableShare(canvas, shrunk, viewport)).toBeGreaterThanOrEqual(usable - 1e-9);
        }
      } catch (err) {
        throw new Error(`seed=${seed} case=${i} viewport=${JSON.stringify(viewport)} canvas=${JSON.stringify(canvas)} occ=${JSON.stringify(occluders)}: ${String(err)}`);
      }
    }
    // viewport area 0 => documented 0
    expect(canvasShare({ width: 100, height: 100 }, { width: 0, height: 500 })).toBe(0);
    expect(usableShare({ width: 100, height: 100 }, [{ x: 0, y: 0, width: 10, height: 10 }], { width: 0, height: 0 })).toBe(0);
    // occluders overlapping double-count as union, not sum
    const vp = { width: 1000, height: 1000 };
    const cv = { x: 0, y: 0, width: 1000, height: 1000 };
    expect(usableShare(cv, [{ x: 0, y: 0, width: 400, height: 400 }, { x: 200, y: 200, width: 400, height: 400 }], vp)).toBeCloseTo(1 - (160000 + 160000 - 40000) / 1e6, 9);
    // occluders outside canvas are disjoint -> usableShare = canvasShare
    const smallCanvas = { x: 100, y: 100, width: 300, height: 200 };
    expect(usableShare(smallCanvas, [{ x: 800, y: 800, width: 50, height: 50 }], vp)).toBeCloseTo(canvasShare(smallCanvas, vp), 12);
  });

  test("legacy container metric is labelled and separate from v7 canvas share", () => {
    // container 1440x820 in a 1440x900 viewport is the old misleading 91.1%
    expect(legacyContainerShare({ width: 1440, height: 820 }, { width: 1440, height: 900 })).toBeCloseTo(1440 * 820 / (1440 * 900), 9);
    // a smaller Blockly surface inside that container is honestly measured
    const surface = { x: 40, y: 120, width: 1000, height: 600 };
    expect(canvasShare(surface, { width: 1440, height: 900 })).toBeCloseTo((1000 * 600) / (1440 * 900), 9);
  });
});
