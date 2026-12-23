import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { CLUTTER_BUDGETS } from "../src/simplify";

const home = readFileSync(new URL("../src/components/Home.tsx", import.meta.url), "utf8");

describe("one-screen beginner home", () => {
  test("offers at most three primary choices and one primary CTA", () => {
    // v5 stage 56: New project + (Continue previous when a project exists, otherwise
    // Open project) + Learn. The two middle branches are conditional, so at most 3
    // cards render at once.
    for (const id of ["start-building", "home-continue", "import-open", "home-learn"]) {
      expect(home).toContain(`data-testid="${id}"`);
    }
    const cardEls = [...home.matchAll(/className="choice-card[^"]*"/g)];
    expect(cardEls.length).toBe(4); // 3 slots, one conditional slot has two branches in source
    expect(CLUTTER_BUDGETS.home.primaryChoices).toBeLessThanOrEqual(3);
    const primaries = [...home.matchAll(/className="[^"]*primary[^"]*"/g)].length;
    // start-building + one button in each recent project card template (one literal in source)
    expect(primaries).toBeLessThanOrEqual(2);
  });

  test("secondary options (open .py, templates, gallery, all projects) stay behind More", () => {
    expect(home).toContain('data-testid="home-more"');
    expect(home).toContain('className="home-more"');
    expect(home).toContain('data-testid="home-templates"');
    expect(home).toContain('data-testid="home-gallery"');
    const moreIdx = home.indexOf('data-testid="home-more"');
    expect(home.indexOf('data-testid="home-templates"')).toBeGreaterThan(moreIdx);
    expect(home.indexOf("projects-grid")).toBeGreaterThan(moreIdx);
    expect(home).toContain("t.home.continueProject");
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
