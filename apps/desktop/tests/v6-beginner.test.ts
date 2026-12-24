import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { earnedBeginnerBadges } from "../src/progress";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

describe("stage 63 — beginner UI, badges, resume, human errors", () => {
  test("LearnView renders 5 beginner paths with goal, steps, mistake, solution, challenge and auto-check", () => {
    const src = read("../src/components/LearnView.tsx");
    for (const part of [
      "data-testid=\"beginner-paths\"",
      "data-testid={`path-card-${p.id}`}",
      "data-testid=\"path-modal\"",
      "data-testid=\"path-goal\"",
      "data-testid=\"path-steps\"",
      "data-testid=\"path-check\"",
      "data-testid=\"path-check-msg\"",
      "data-testid=\"path-use-template\"",
      "checkBeginnerPath",
      "recordPathDone",
      "pathChallenge",
      "pathMistake",
      "pathSolution",
    ]) expect(src).toContain(part);
  });

  test("badges for first run/lesson/template/path and resume last lesson are persisted", () => {
    const src = read("../src/components/LearnView.tsx");
    expect(src).toContain("data-testid=\"badges-strip\"");
    expect(src).toContain("data-testid={`badge-${b.id}`}");
    expect(src).toContain("data-testid=\"resume-lesson\"");
    expect(src).toContain("saveLastLesson");
    expect(src).toContain("loadLastLesson");
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    };
    expect(earnedBeginnerBadges({ events: {}, lessons: {}, paths: {} }).map((b) => b.earned)).toEqual([false, false, false, false]);
    store.set("pythonia.lastTemplate", "guessing");
    const earned = earnedBeginnerBadges({ events: { "run-program": "x", "use-template": "x" }, lessons: { "first-10-minutes": "x" }, paths: { "first-app": "x" } });
    expect(earned.every((b) => b.earned)).toBe(true);
  });

  test("guided path is tied to real state and highlights the next thing; skip is always visible", () => {
    const ws = read("../src/components/Workspace.tsx");
    expect(ws).toContain("data-guided-step={guided && guided.status === \"active\" ? guided.step : undefined}");
    expect(ws).toContain("hasPrintStatement(activeFile.body)");
    const guided = read("../src/components/GuidedPath.tsx");
    expect(guided).toContain("data-testid=\"guided-skip\"");
    expect(guided).toContain("data-testid=\"guided-path\"");
    expect(guided).toContain("data-testid=\"guided-add-block\"");
    const css = read("../src/styles/app.css");
    expect(css).toContain(".workspace[data-guided-step=\"0\"] .blockly-shell");
  });

  test("human errors keep raw details collapsed for experts and Fix it button is real", () => {
    const rc = read("../src/components/RunConsole.tsx");
    expect(rc).toContain("data-testid=\"error-tech\"");
    expect(rc).toContain("<details className=\"error-tech\"");
    expect(rc).toContain("data-testid=\"error-fix-button\"");
    expect(rc).toContain("data-testid=\"what-changed\"");
    // raw message only inside the collapsed details, not in the main friendly block
    const rawIdx = rc.indexOf("friendly.rawMessage}</pre>");
    const detailsIdx = rc.indexOf("data-testid=\"error-tech\"");
    expect(rawIdx).toBeGreaterThan(detailsIdx);
  });
});
