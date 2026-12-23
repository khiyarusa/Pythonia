import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { CLUTTER_BUDGETS } from "../src/simplify";

const home = readFileSync(new URL("../src/components/Home.tsx", import.meta.url), "utf8");

describe("one-screen beginner home", () => {
  test("offers exactly the three primary choices and one primary CTA", () => {
    const ids = [...home.matchAll(/data-testid="(start-building|import-open|home-learn)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(3);
    expect(ids.length).toBe(3);
    expect(ids.length).toBeLessThanOrEqual(CLUTTER_BUDGETS.home.primaryChoices);
    const primaries = [...home.matchAll(/className="[^"]*primary[^"]*"/g)].length;
    // start-building + one button in each recent project card template (one literal in source)
    expect(primaries).toBeLessThanOrEqual(2);
  });

  test("removed feature wall and duplicate tour/continue CTAs from first screen", () => {
    expect(home).not.toContain("steps-grid");
    expect(home).not.toContain("stepsTitle");
    expect(home).not.toContain("open-tour");
    expect(home).not.toContain("hero.continue");
    expect(home).toContain("data-testid=\"projects-empty\"");
    expect(home).toContain("onLearn");
  });

  test("home copy exists in EN and FA with Persian text", () => {
    const en = readFileSync(new URL("../src/i18n/en.ts", import.meta.url), "utf8");
    const fa = readFileSync(new URL("../src/i18n/fa.ts", import.meta.url), "utf8");
    for (const key of ["newProject", "openProject", "learn", "chooseHint", "recentTitle", "emptyHint"]) {
      expect(en).toContain(`${key}:`);
      expect(fa).toContain(`${key}:`);
    }
    expect(fa).toContain("پروژه جدید");
  });
});
