import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { searchBlocks } from "../src/blockly/search";
import { buildToolbox } from "../src/blockly/blocks";
import { blockMeta } from "../src/blockly/messages";
import { segmentText } from "../src/types";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

describe("stage 64 — canvas power, bilingual search, shortcuts, advanced hidden", () => {
  test("block search finds EN and FA blocks by simple synonyms", () => {
    expect(searchBlocks("چاپ کن", "fa")[0]?.type).toBe("py_print");
    expect(searchBlocks("show", "en").some((r) => r.type === "py_print")).toBe(true);
    expect(searchBlocks("حلقه", "fa").some((r) => r.type === "py_for" || r.type === "py_while")).toBe(true);
    expect(searchBlocks("loop", "en").some((r) => r.type === "py_for")).toBe(true);
    expect(searchBlocks("ربات", "fa").some((r) => r.type === "py_bot_send")).toBe(true);
    expect(searchBlocks("سایت", "fa").some((r) => r.type === "py_web_app")).toBe(true);
    expect(searchBlocks("فایل", "fa").some((r) => r.type === "py_file_read" || r.type === "py_with")).toBe(true);
    expect(searchBlocks("اگر", "fa").some((r) => r.type === "py_if")).toBe(true);
    // Persian keyboard variants/normalization + empty query.
    // Stage 74 contract: empty query returns a small curated starter set, not [] and not the full catalog.
    const starters = searchBlocks("", "en");
    expect(starters.length).toBeGreaterThan(0);
    expect(starters.length).toBeLessThanOrEqual(6);
    expect(starters.some((r) => r.type === "py_print")).toBe(true);
    expect(searchBlocks("   ", "fa").length).toBe(starters.length);
    expect(searchBlocks("چاپ", "fa")[0]?.familyName.length).toBeGreaterThan(1);
  });

  test("beginner toolbox <=8 categories; all v5 block types remain available in advanced", () => {
    const beginnerEn = buildToolbox("en", "beginner").contents;
    const beginnerFa = buildToolbox("fa", "beginner").contents;
    const advancedEn = buildToolbox("en", "advanced").contents;
    expect(beginnerEn.length).toBeLessThanOrEqual(8);
    expect(beginnerFa.length).toBeLessThanOrEqual(8);
    const advancedTypes = new Set<string>();
    for (const cat of advancedEn as any[]) for (const item of cat.contents ?? []) advancedTypes.add(item.type);
    for (const b of blockMeta("en")) expect(advancedTypes.has(b.type)).toBe(true);
    expect(advancedEn.length).toBeGreaterThanOrEqual(8);
  });

  test("BlockEditor wires search, duplicate (Ctrl+D), tidy and zoom", () => {
    const ed = read("../src/components/BlockEditor.tsx");
    expect(ed).toContain("searchBlocks(query, lang, 8)");
    expect(ed).toContain('e.key.toLowerCase() === "d"');
    expect(ed).toContain("Blockly.serialization.blocks.save");
    expect(ed).toContain("data-testid=\"tidy-blocks\"");
    expect(ed).toContain("data-testid=\"block-search-fab\"");
    expect(ed).toContain("snapRadius = 42");
    expect(ed).toContain("pinch: true");
    expect(ed).toContain("showMinimap");
  });

  test("shortcut guide is searchable, bilingual, RTL-safe and lists every required key", () => {
    const dlg = read("../src/components/ShortcutsDialog.tsx");
    for (const part of [
      'data-testid="shortcuts-dialog"',
      'data-testid="shortcuts-search"',
      'data-testid="shortcuts-list"',
      "Ctrl/Cmd + K",
      "Ctrl/Cmd + Z",
      "Ctrl/Cmd + D",
      "Delete / Backspace",
      "Ctrl/Cmd + Enter",
      "Ctrl/Cmd + S",
      "Space + drag",
      "?",
      "Esc",
      "Tab / Shift + Tab",
      "Enter / Space",
    ]) expect(dlg).toContain(part);
    const ws = read("../src/components/Workspace.tsx");
    expect(ws).toContain("ShortcutsDialog");
    expect(ws).toContain('e.key === "?"');
    expect(ws).toContain('data-testid="shortcuts-open"');
    const en = read("../src/i18n/en.ts");
    const fa = read("../src/i18n/fa.ts");
    expect(en).toContain("shortcuts:");
    expect(fa).toContain("کد و اعداد همیشه چپ‌به‌راست");
  });

  test("connection compatibility, socket highlight and drag visuals are styled", () => {
    const css = read("../src/styles/app.css");
    expect(css).toContain(".blocklyHighlightedConnectionPath");
    expect(css).toContain(".blocklyInsertionMarker");
    expect(css).toContain(".blocklyDraggable.blocklySelected");
    expect(css).toContain(".blocklyToolboxCategory");
  });
});
