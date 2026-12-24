import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { selectTips, tipContextKey, type TipsContext, type Tip } from "../src/tips";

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

function assertParity(tip: Tip) {
  expect(tip.title.en.trim().length).toBeGreaterThan(0);
  expect(tip.title.fa.trim().length).toBeGreaterThan(0);
  expect(tip.body.en.trim().length).toBeGreaterThan(0);
  expect(tip.body.fa.trim().length).toBeGreaterThan(0);
  if (tip.example) {
    expect(tip.example.code.length).toBeGreaterThan(0);
    expect(tip.example.note.en.length).toBeGreaterThan(0);
    expect(tip.example.note.fa.length).toBeGreaterThan(0);
  }
  for (const a of tip.actions) {
    expect(a.label.en.trim().length).toBeGreaterThan(0);
    expect(a.label.fa.trim().length).toBeGreaterThan(0);
  }
  expect(tip.actions.length).toBeLessThanOrEqual(3);
}

const BLOCKS = ["py_print", "py_if", "py_for", "py_assign", "py_var"];
const sel = (type: string) => ({ blockType: type, name: { en: `Name ${type}`, fa: `نام ${type}` }, desc: { en: `Does ${type}.`, fa: `کار ${type} را می‌کند.` }, example: { en: `example_${type}()`, fa: `example_${type}()` } });

describe("stage 73 — contextual tips engine contracts + property tests", () => {
  test("ranking, <=3 tips/actions, dismissal, parity and no missing block/file", () => {
    const ctx: TipsContext = {
      language: "en",
      error: { id: "missing-entry", title: { en: "Missing file", fa: "فایل نیست" }, detail: { en: "The main file is missing.", fa: "فایل اصلی نیست." }, fixable: true },
      tutorial: { step: 1, active: true },
      selection: sel("py_print"),
      canvasEmpty: false,
      hasFile: true,
      hasRun: false,
      availableBlockTypes: BLOCKS,
      dismissed: [],
    };
    const r = selectTips(ctx);
    expect(r.tips.length).toBeLessThanOrEqual(3);
    expect(r.actionCount).toBeLessThanOrEqual(3);
    expect(r.tips[0].kind).toBe("error");
    expect(r.tips.some((t) => t.kind === "tutorial")).toBe(true);
    const ranks = r.tips.map((t) => ({ error: 0, tutorial: 1, selection: 2, discovery: 3 }[t.kind]));
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    for (const tip of r.tips) assertParity(tip);
    expect(r.tips.reduce((n, t) => n + t.actions.length, 0)).toBe(r.actionCount);
    // dismissed tip does not reappear in same context
    const firstId = r.tips[0].id;
    const r2 = selectTips({ ...ctx, dismissed: [firstId] });
    expect(r2.tips.some((t) => t.id === firstId)).toBe(false);
    expect(r2.contextKey).toBe(r.contextKey);
    // selection block missing from project -> selection tip omitted
    const r3 = selectTips({ ...ctx, selection: sel("py_missing_block"), availableBlockTypes: BLOCKS });
    expect(r3.tips.some((t) => t.kind === "selection")).toBe(false);
    // no file -> no-file tip, requiresFile tips omitted
    const r4 = selectTips({ language: "en", canvasEmpty: true, hasFile: false, availableBlockTypes: BLOCKS });
    expect(r4.tips[0].id).toBe("no-file");
    expect(r4.tips.every((t) => !t.requiresFile)).toBe(true);
    // android honesty tip present and plain
    const r5 = selectTips({ language: "en", canvasEmpty: false, hasFile: true, hasRun: false, android: true, availableBlockTypes: BLOCKS });
    expect(r5.tips.some((t) => t.id === "android-run-on-computer")).toBe(true);
    expect(r5.tips.find((t) => t.id === "android-run-on-computer")?.body.en).toContain("does not run Python on the phone");
    // empty canvas + add-first-block action
    const r6 = selectTips({ language: "fa", canvasEmpty: true, hasFile: true, availableBlockTypes: BLOCKS });
    expect(r6.tips.some((t) => t.id === "empty-canvas" && t.actions.some((a) => a.id === "add-first-block"))).toBe(true);
    // first run then export
    const r7 = selectTips({ language: "en", canvasEmpty: false, hasFile: true, hasRun: false, availableBlockTypes: BLOCKS });
    expect(r7.tips.some((t) => t.id === "first-run")).toBe(true);
    const r8 = selectTips({ language: "en", canvasEmpty: false, hasFile: true, hasRun: true, availableBlockTypes: BLOCKS });
    expect(r8.tips.some((t) => t.id === "export-project")).toBe(true);
  });

  test("500 random contexts keep bounds, ranking, parity and dismissal properties", () => {
    const seed = 0x73b1;
    const rng = mulberry32(seed);
    for (let i = 0; i < 500; i++) {
      const hasError = rng() < 0.4;
      const hasTutorial = rng() < 0.4;
      const block = BLOCKS[Math.floor(rng() * BLOCKS.length)];
      const hasSelection = rng() < 0.6;
      const available = rng() < 0.8 ? BLOCKS : BLOCKS.filter((b) => b !== block);
      const ctx: TipsContext = {
        language: rng() < 0.5 ? "en" : "fa",
        error: hasError ? { id: `err${Math.floor(rng() * 5)}`, title: { en: "E", fa: "خ" }, detail: { en: "Fix this.", fa: "این را درست کن." }, fixable: rng() < 0.7 } : null,
        tutorial: hasTutorial ? { step: Math.floor(rng() * 4), active: true } : null,
        selection: hasSelection ? sel(block) : null,
        canvasEmpty: rng() < 0.5,
        hasFile: rng() < 0.85,
        hasRun: rng() < 0.5,
        android: rng() < 0.3,
        availableBlockTypes: available,
        dismissed: rng() < 0.5 ? [`tutorial-step-${Math.floor(rng() * 4)}`, `error-err${Math.floor(rng() * 5)}`] : [],
      };
      const r = selectTips(ctx);
      try {
        expect(Array.isArray(r.tips)).toBe(true);
        expect(r.tips.length).toBeLessThanOrEqual(3);
        const totalActions = r.tips.reduce((n, t) => n + t.actions.length, 0);
        expect(totalActions).toBeLessThanOrEqual(3);
        expect(r.actionCount).toBe(totalActions);
        const order = { error: 0, tutorial: 1, selection: 2, discovery: 3 };
        const ranks = r.tips.map((t) => order[t.kind]);
        expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
        expect(new Set(r.tips.map((t) => t.id)).size).toBe(r.tips.length);
        for (const tip of r.tips) {
          assertParity(tip);
          expect(ctx.dismissed ?? []).not.toContain(tip.id);
          if (tip.requiresBlock) expect(available).toContain(tip.requiresBlock);
          if (tip.requiresFile) expect(ctx.hasFile).toBe(true);
        }
        const again = selectTips({ ...ctx });
        expect(again.tips.map((t) => t.id)).toEqual(r.tips.map((t) => t.id));
        expect(again.contextKey).toBe(r.contextKey);
        if (r.tips.length) {
          const id = r.tips[0].id;
          const after = selectTips({ ...ctx, dismissed: [...(ctx.dismissed ?? []), id] });
          expect(after.tips.some((t) => t.id === id)).toBe(false);
        }
      } catch (err) {
        throw new Error(`seed=${seed} case=${i} ctx=${JSON.stringify(ctx)}: ${String(err)}`);
      }
    }
    // invalid contexts never throw
    expect(selectTips(null as any).tips.length).toBeLessThanOrEqual(3);
    expect(selectTips({} as any).tips.length).toBeLessThanOrEqual(3);
    expect(tipContextKey({ language: "en", canvasEmpty: true, hasFile: false })).toBe(tipContextKey({ language: "fa", canvasEmpty: true, hasFile: false }));
  });

  test("engine is wired for stage 73 UI use (source check)", () => {
    const ws = readFileSync(join(import.meta.dir, "..", "..", "..", "apps/desktop/src/components/Workspace.tsx"), "utf8");
    expect(ws).toContain("selectTips");
    expect(ws).toContain("tips-panel");
  });
});
