import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DEFAULT_V7_PREFS,
  RAIL_PANEL_IDS,
  canvasShare,
  migratePrefs,
  serializeV7Prefs,
  solveShell,
  type ShellPrefs,
} from "../src/layout";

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

describe("stage 71 — v7 shell solver and prefs migration contracts", () => {
  test("migratePrefs preserves valid v6 fields, clamps sizes, drops unknown and is idempotent", () => {
    const v6 = JSON.stringify({ drawerWidth: 500, drawer: "code", fullscreen: true, language: "fa", theme: "dark", motion: "reduced", junk: { a: 1 }, evil: "x" });
    const m = migratePrefs(v6);
    expect(m.version).toBe(7);
    expect(m.panelWidths.files).toBe(500);
    expect(m.panelWidths.code).toBe(500);
    expect(m.panelWidths.console).toBe(500);
    expect(m.panelWidths.tips).toBe(DEFAULT_V7_PREFS.panelWidths.tips);
    expect(m.openPanel).toBe("code");
    expect(m.fullscreen).toBe(true);
    expect(m.language).toBe("fa");
    expect(m.theme).toBe("dark");
    expect(m.motion).toBe("reduced");
    expect((m as any).junk).toBeUndefined();
    expect((m as any).evil).toBeUndefined();
    expect(migratePrefs(m)).toEqual(m);
    expect(migratePrefs(serializeV7Prefs(m))).toEqual(m);
    // absurd sizes clamped; negative / NaN / wrong types degrade
    expect(migratePrefs({ drawerWidth: 1e9 }).panelWidths.files).toBe(720);
    expect(migratePrefs({ drawerWidth: -50 }).panelWidths.files).toBe(240);
    expect(migratePrefs({ drawerWidth: NaN }).panelWidths.files).toBe(DEFAULT_V7_PREFS.panelWidths.files);
    expect(migratePrefs({ version: 99, panelWidths: "bad", fullscreen: "yes" })).toEqual(DEFAULT_V7_PREFS);
    expect(migratePrefs("{oops")).toEqual(DEFAULT_V7_PREFS);
    expect(migratePrefs(null)).toEqual(DEFAULT_V7_PREFS);
    expect(migratePrefs([])).toEqual(DEFAULT_V7_PREFS);
    // v7 round-trip keeps all panel widths and drops unknown fields
    const v7 = { version: 7, panelWidths: { ...DEFAULT_V7_PREFS.panelWidths, tips: 400 }, openPanel: "tips", fullscreen: false, extra: 1 };
    const mm = migratePrefs(v7);
    expect(mm.panelWidths.tips).toBe(400);
    expect(mm.openPanel).toBe("tips");
    expect((mm as any).extra).toBeUndefined();
  });

  test("migratePrefs fuzz never throws and is idempotent for 1,000 raw shapes", () => {
    const seed = 0x71f00d;
    const rng = mulberry32(seed);
    const chars = ["a", "0", "-", "{", "}", "\"", "پ", "🚀", "\u0000", "\u200c", "\n", " ", "/"];
    const randStr = () => Array.from({ length: Math.floor(rng() * 20) }, () => chars[Math.floor(rng() * chars.length)]).join("");
    const randVal = (depth: number): unknown => {
      const t = Math.floor(rng() * (depth > 2 ? 5 : 7));
      if (t === 0) return null;
      if (t === 1) return rng() < 0.5;
      if (t === 2) return (rng() - 0.5) * (rng() < 0.2 ? 1e12 : 2000);
      if (t === 3) return randStr();
      if (t === 4) return rng() < 0.1 ? NaN : Infinity;
      if (t === 5) return Array.from({ length: Math.floor(rng() * 4) }, () => randVal(depth + 1));
      const o: Record<string, unknown> = {};
      for (const k of ["version", "drawerWidth", "drawer", "fullscreen", "panelWidths", "openPanel", "language", "theme", "motion", "junk"]) {
        if (rng() < 0.5) o[k] = randVal(depth + 1);
      }
      return o;
    };
    for (let i = 0; i < 1000; i++) {
      const raw = randVal(0);
      let m: ReturnType<typeof migratePrefs>;
      try {
        m = migratePrefs(raw);
        expect(m.version).toBe(7);
        for (const id of RAIL_PANEL_IDS) {
          expect(m.panelWidths[id]).toBeGreaterThanOrEqual(240);
          expect(m.panelWidths[id]).toBeLessThanOrEqual(720);
          expect(Number.isFinite(m.panelWidths[id])).toBe(true);
        }
        expect(migratePrefs(m)).toEqual(m);
        expect(migratePrefs(serializeV7Prefs(m))).toEqual(m);
      } catch (err) {
        throw new Error(`seed=${seed} case=${i} raw=${JSON.stringify(raw)}: ${String(err)}`);
      }
    }
  });

  test("solveShell geometry properties hold for 1,000 random viewports and prefs", () => {
    const seed = 0x71ce11;
    const rng = mulberry32(seed);
    const cases = [
      { w: 1920, h: 1080, req: 0.87 },
      { w: 1366, h: 768, req: 0.85 },
      { w: 1024, h: 640, req: 0.82 },
      { w: 390, h: 844, req: 0.82 },
    ];
    for (const c of cases) {
      const s = solveShell({ width: c.w, height: c.h }, DEFAULT_V7_PREFS);
      expect(s.gate.required).toBe(c.req);
      expect(s.gate.met).toBe(true);
      expect(canvasShare(s.canvasRect, { width: c.w, height: c.h })).toBeCloseTo(s.gate.actual, 9);
      expect(s.topBarH).toBeLessThanOrEqual(48);
      if (c.w <= 760) expect(s.railW).toBe(0);
      else expect(s.railW).toBeLessThanOrEqual(56);
    }
    // fullscreen: canvas covers >=0.97, topbar/rail hidden
    const full = solveShell({ width: 1366, height: 768 }, { ...DEFAULT_V7_PREFS, fullscreen: true });
    expect(full.topBarH).toBe(0);
    expect(full.railW).toBe(0);
    expect(full.gate.met).toBe(true);
    expect(full.gate.actual).toBeGreaterThanOrEqual(0.97);
    // tiny window reports gate failure with a reason instead of lying
    const tiny = solveShell({ width: 280, height: 200 }, DEFAULT_V7_PREFS);
    if (!tiny.gate.met) expect(tiny.gate.reason?.length ?? 0).toBeGreaterThan(5);
    const zero = solveShell({ width: 0, height: 0 }, DEFAULT_V7_PREFS);
    expect(zero.gate.met).toBe(false);
    expect(zero.gate.reason?.length ?? 0).toBeGreaterThan(3);

    for (let i = 0; i < 1000; i++) {
      const vw = 280 + rng() * (5120 - 280);
      const vh = 200 + rng() * (3000 - 200);
      const prefs = migratePrefs({ drawerWidth: rng() * 5000, fullscreen: rng() < 0.1, version: rng() < 0.5 ? 7 : 6 });
      const s1 = solveShell({ width: vw, height: vh }, prefs);
      const s2 = solveShell({ width: vw, height: vh }, prefs);
      try {
        expect(s1).toEqual(s2);
        expect(s1.topBarH).toBeLessThanOrEqual(48);
        expect(s1.railW).toBeLessThanOrEqual(56);
        expect(s1.canvasRect.x).toBeGreaterThanOrEqual(0);
        expect(s1.canvasRect.y).toBeGreaterThanOrEqual(0);
        expect(s1.canvasRect.x + s1.canvasRect.width).toBeLessThanOrEqual(vw + 1e-9);
        expect(s1.canvasRect.y + s1.canvasRect.height).toBeLessThanOrEqual(vh + 1e-9);
        const phone = vw <= 760;
        expect(s1.railW).toBe(phone || s1.fullscreen ? 0 : 52);
        if (phone && !s1.fullscreen) expect(s1.panelMaxW).toBeLessThanOrEqual(vw);
        else if (!s1.fullscreen) expect(s1.panelMaxW).toBeLessThanOrEqual(Math.floor(vw * 0.45));
        if (!s1.gate.met) expect(s1.gate.reason?.length ?? 0).toBeGreaterThan(5);
        const actual = canvasShare(s1.canvasRect, { width: vw, height: vh });
        expect(s1.gate.actual).toBeCloseTo(actual, 9);
      } catch (err) {
        throw new Error(`seed=${seed} case=${i} vw=${vw} vh=${vh}: ${String(err)}`);
      }
    }
  });

  test("shell adapter uses migratePrefs and v7 prefs serialization", () => {
    const root = join(import.meta.dir, "..", "..", "..");
    const shell = readFileSync(join(root, "apps/desktop/src/shell.ts"), "utf8");
    expect(shell).toContain("migratePrefs");
    expect(shell).toContain("serializeV7Prefs");
    const layout = readFileSync(join(root, "packages/core/src/layout.ts"), "utf8");
    expect(layout).toContain("solveShell");
    expect(layout).toContain("migratePrefs");
  });
});
