import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { BEGINNER_BLOCK_TYPES, CLUTTER_BUDGETS, loadMode, normalizeMode, saveMode, splitBeginnerBlocks } from "../src/simplify";
import { blockMeta, familyMeta } from "../src/blockly/messages";

const root = new URL("../src/", import.meta.url);

describe("progressive disclosure & modes", () => {
  test("beginner mode is the default and advanced is remembered opt-in", () => {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };
    expect(loadMode("")).toBe("beginner");
    expect(normalizeMode("junk")).toBe("beginner");
    saveMode("advanced");
    expect(loadMode("")).toBe("advanced");
    expect(loadMode("?mode=beginner")).toBe("beginner");
    expect(loadMode("?mode=advanced")).toBe("advanced");
  });

  test("beginner palette is small, curated and every block stays reachable via More", () => {
    for (const lang of ["en", "fa"] as const) {
      const all = blockMeta(lang).map((b) => b.type);
      const { beginner, more } = splitBeginnerBlocks(all);
      expect(beginner.length).toBeLessThanOrEqual(CLUTTER_BUDGETS.palette.beginnerBlocks);
      expect(beginner.length + more.length).toBe(all.length);
      expect(new Set([...beginner, ...more]).size).toBe(all.length);
      expect(beginner.length).toBe(BEGINNER_BLOCK_TYPES.length);
      expect(more.length).toBeGreaterThan(0);
      const families = new Set(blockMeta(lang).filter((b) => beginner.includes(b.type)).map((b) => b.family));
      expect(families.size).toBeLessThanOrEqual(CLUTTER_BUDGETS.palette.beginnerFamilies);
    }
  });

  test("buildToolbox accepts mode and BlockEditor/Workspace pass it through", () => {
    const blocks = readFileSync(new URL("blockly/blocks.ts", root), "utf8");
    expect(blocks).toContain("buildToolbox(lang: BlockLang, mode: UiMode = \"advanced\")");
    expect(blocks).toContain("splitBeginnerBlocks(allTypes)");
    expect(blocks).toContain("More blocks");
    expect(blocks).toContain("بلوک‌های بیشتر");
    const editor = readFileSync(new URL("components/BlockEditor.tsx", root), "utf8");
    expect(editor).toContain("buildToolbox(lang, mode)");
    const workspace = readFileSync(new URL("components/Workspace.tsx", root), "utf8");
    expect(workspace).toContain("mode={mode}");
  });

  test("settings hide updates/accessibility/data behind advanced disclosure, primary cards stay small", () => {
    const src = readFileSync(new URL("components/Settings.tsx", root), "utf8");
    expect(src).toContain('data-testid="advanced-settings"');
    expect(src).toContain('data-testid="mode-beginner"');
    expect(src).toContain('data-testid="mode-advanced"');
    const adv = src.indexOf('data-testid="advanced-settings"');
    for (const id of ["updates-card", "a11y-card", "update-url", "dyslexia-toggle"]) {
      expect(src.indexOf(id)).toBeGreaterThan(adv);
    }
    // Visible cards: mode + language + look = 3
    expect(src.indexOf('data-testid="language-card"')).toBeLessThan(adv);
    expect(src.indexOf('data-testid="look-card"')).toBeLessThan(adv);
  });

  test("beginner header hides workspace/templates/gallery; advanced still renders them", () => {
    const app = readFileSync(new URL("App.tsx", root), "utf8");
    expect(app).toContain('["project", "templates", "gallery"].includes(v) ? "advanced-only"');
    expect(app).toContain("data-mode={mode}");
    const css = readFileSync(new URL("styles/app.css", root), "utf8");
    expect(css).toContain('.shell[data-mode="beginner"] .advanced-only');
  });

  test("mode copy exists in EN and FA", () => {
    const en = readFileSync(new URL("i18n/en.ts", root), "utf8");
    const fa = readFileSync(new URL("i18n/fa.ts", root), "utf8");
    for (const key of ["modeTitle", "beginnerMode", "advancedMode", "modeHint", "advancedSettings"]) {
      expect(en).toContain(`${key}:`);
      expect(fa).toContain(`${key}:`);
    }
    expect(fa).toContain("پیشرفته");
    expect(familyMeta("fa").length).toBe(familyMeta("en").length);
  });
});
