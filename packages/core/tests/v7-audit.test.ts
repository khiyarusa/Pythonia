import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  canvasShare,
  legacyContainerShare,
  rectUnionArea,
  usableShare,
  V7_CANVAS_MIN_SHARE,
} from "../src/layout";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("stage 70 — v7 truth audit and locked baselines", () => {
  test("honest audit JSON exists with both shares per viewport/language and matches baseline doc", () => {
    const path = join(ROOT, "docs/perf/v7-stage70-audit.json");
    expect(existsSync(path)).toBe(true);
    const audit = JSON.parse(read("docs/perf/v7-stage70-audit.json"));
    expect(audit.stage).toBe(70);
    expect(audit.method.surface).toContain(".blocklySvg");
    expect(audit.method.legacy).toContain("never a v7 gate");
    const closed = audit.rows.filter((r: any) => r.state === "panels-closed");
    expect(closed.length).toBe(8);
    for (const r of closed) {
      expect(r.surfaceSelector).toContain("blockly");
      expect(r.canvasShare).toBeGreaterThanOrEqual(0);
      expect(r.canvasShare).toBeLessThanOrEqual(1);
      expect(r.usableShare).toBeGreaterThanOrEqual(0);
      expect(r.usableShare).toBeLessThanOrEqual(r.canvasShare);
      expect(typeof r.legacyContainerShare).toBe("number");
      expect(typeof r.topBarHeight).toBe("number");
      expect(r.overflowX).toBe(false);
    }
    // Locked v6 reality: default editing state fails the v7 gate honestly.
    expect(audit.aggregate.minCanvasShare).toBeLessThan(V7_CANVAS_MIN_SHARE);
    const at1366 = closed.filter((r: any) => r.viewport.width === 1366 && r.viewport.height === 768);
    expect(at1366.length).toBe(2);
    for (const r of at1366) expect(r.canvasShare).toBeCloseTo(0.54, 1);
    expect(audit.fpsProfile.fpsMedian).toBeGreaterThan(0);
    expect(audit.fpsProfile.movedBlocks).toBeGreaterThan(0);
    const doc = read("docs/baseline-v7.md");
    expect(doc).toContain("0.545");
    expect(doc).toContain("0.457");
    expect(doc).toContain("209 MB");
    expect(doc).toContain("275,751");
    expect(doc).toContain("59.9");
  });

  test("reproduction matrix and BUGLOG entry exist; Persian letter-spacing is recorded", () => {
    const repro = JSON.parse(read("docs/perf/v7-text-repro.json"));
    expect(repro.stage).toBe(70);
    expect(repro.rows.length).toBe(72);
    expect(repro.totalStates).toBe(72);
    expect(repro.reproduced).toBe(0);
    const states = new Set(repro.rows.map((r: any) => r.state));
    expect(states.has("workspace-files-narrow-240")).toBe(true);
    expect(states.has("export-dialog")).toBe(true);
    expect(repro.rows.every((r: any) => r.overflowX === false)).toBe(true);
    const faLetterSpacing = repro.rows.filter((r: any) => r.lang === "fa" && r.suspects.persianLetterSpacing > 0);
    expect(faLetterSpacing.length).toBeGreaterThan(0);
    const buglog = read("BUGLOG.md");
    expect(buglog).toContain("BUG-057");
    expect(buglog).toContain("letter-spacing");
  });

  test("voice inventory counts and exact footer strings are recorded", () => {
    const inv = JSON.parse(read("docs/perf/voice-inventory.json"));
    expect(inv.surfaces["i18n/en"].bannedCount).toBe(2);
    expect(inv.surfaces["i18n/fa"].bannedCount).toBe(1);
    expect(inv.surfaces["i18n/en"].bannedPhrases).toContain("made with care");
    expect(inv.surfaces["i18n/fa"].bannedPhrases).toContain("با عشق ساخته شده");
    expect(inv.exactStringsToDelete.length).toBe(3);
    const doc = read("docs/voice-inventory-v7.md");
    expect(doc).toContain("Made with care. Works offline on");
    expect(doc).toContain("با عشق ساخته شده");
    expect(doc).toContain("App.tsx");
  });

  test("audit scripts are wired into package scripts and CI", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["audit:v7"]).toBe("bun run scripts/v7-audit.ts");
    expect(pkg.scripts["audit:v7-text"]).toBe("bun run scripts/v7-text-repro.ts");
    expect(pkg.scripts["inventory:voice"]).toBe("bun run scripts/voice-inventory.ts");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("bun run audit:v7");
    expect(ci).toContain("bun run audit:v7-text");
    expect(ci).toContain("docs/screenshots/stage70-*.png");
    const script = read("scripts/v7-audit.ts");
    expect(script).toContain("canvasShare");
    expect(script).toContain("usableShare");
    expect(script).toContain("legacyContainerShare");
    expect(script).toContain(".blocklySvg");
  });

  test("layout exports satisfy v7 contract smoke checks", () => {
    const vp = { width: 1366, height: 768 };
    const canvas = { x: 24, y: 287, width: 1318, height: 434 };
    const occ = [{ x: 24, y: 287, width: 168, height: 434 }];
    const cs = canvasShare(canvas, vp);
    const us = usableShare(canvas, occ, vp);
    expect(cs).toBeLessThan(0.85);
    expect(us).toBeLessThan(cs);
    expect(legacyContainerShare({ width: 1318, height: 740 }, vp)).toBeGreaterThan(cs);
    expect(rectUnionArea(occ)).toBe(168 * 434);
  });
});
