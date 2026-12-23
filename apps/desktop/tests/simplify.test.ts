import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { CLUTTER_BUDGETS, countMatches, isWithinBudget } from "../src/simplify";

const root = new URL("../src/", import.meta.url);

describe("v3 clutter budgets", () => {
  test("budgets encode the max-3-choices beginner rule", () => {
    expect(CLUTTER_BUDGETS.home.primaryChoices).toBe(3);
    expect(CLUTTER_BUDGETS.home.primaryCta).toBe(1);
    expect(CLUTTER_BUDGETS.workspace.advancedToolsCollapsed).toBe(true);
    expect(CLUTTER_BUDGETS.settings.advancedCollapsed).toBe(true);
    expect(isWithinBudget(3, 3)).toBe(true);
    expect(isWithinBudget(4, 3)).toBe(false);
  });

  test("workspace keeps advanced tools inside a collapsed More disclosure", () => {
    const src = readFileSync(new URL("components/Workspace.tsx", root), "utf8");
    expect(src).toContain('data-testid="more-tools"');
    expect(src).toContain("t.simplify.moreTools");
    // The More tools block must wrap all secondary tools; primary buttons stay outside it.
    const moreStart = src.indexOf('data-testid="more-tools"');
    expect(moreStart).toBeGreaterThan(0);
    for (const id of ["repl-open", "tests-open", "debug-open", "profile-open", "packages-open", "marketplace-open", "data-open", "share-open", "comments-open", "history-open", "classroom-open"]) {
      expect(src.indexOf(`data-testid="${id}"`)).toBeGreaterThan(moreStart);
    }
    expect(src.indexOf('data-testid="export-open"')).toBeLessThan(moreStart);
  });

  test("audit doc exists and every budget is documented", () => {
    const doc = readFileSync(new URL("../../../docs/ux-audit-v3.md", root), "utf8");
    for (const section of ["## Screen-by-screen inventory", "## Clutter budget", "Workspace", "Settings", "Home"]) {
      expect(doc).toContain(section);
    }
  });

  test("countMatches finds all class matches", () => {
    const src = readFileSync(new URL("components/Home.tsx", root), "utf8");
    expect(countMatches(src, /className="btn primary/g)).toBeGreaterThan(0);
  });
});
