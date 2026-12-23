import { describe, expect, test } from "bun:test";
import {
  TUTORIALS,
  advanceTutorial,
  backTutorial,
  createTutorialRun,
  emptyProgress,
  ghostPath,
  parseTutorialProgress,
  pauseTutorial,
  recordTutorialProgress,
  replayTutorialStep,
  spotlightRect,
  tutorialById,
  validateTutorial,
} from "../src/tutorials";

describe("stage 43 living tutorials engine", () => {
  test("catalog has multiple EN/FA tutorials with clickable targets and no network", () => {
    expect(TUTORIALS.length).toBeGreaterThanOrEqual(3);
    for (const t of TUTORIALS) {
      expect(validateTutorial(t).ok).toBe(true);
      expect(t.title.fa).toMatch(/[\u0600-\u06FF]/);
      expect(t.desc.fa).toMatch(/[\u0600-\u06FF]/);
      for (const s of t.steps) {
        expect(s.target.startsWith("[data-testid=")).toBe(true);
        expect(JSON.stringify(s)).not.toMatch(/https?:\/\//);
      }
    }
  });
  test("authoring validator rejects malformed tutorials", () => {
    const bad = validateTutorial({ id: "Bad Id", title: { en: "x" }, desc: {}, level: "x", minutes: 0, steps: [{ id: "a", action: "teleport", target: "" }] });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(5);
    expect(validateTutorial(null).ok).toBe(false);
  });
  test("run supports next, back, pause, replay and completion", () => {
    const run0 = createTutorialRun("first-program", "2026-01-01T00:00:00Z");
    const run1 = advanceTutorial(run0);
    expect(run1.index).toBe(1);
    expect(backTutorial(run1).index).toBe(0);
    expect(pauseTutorial(run0, true).paused).toBe(true);
    expect(replayTutorialStep(run0).replays).toBe(1);
    let run = run0;
    for (let i = 0; i < 20; i++) run = advanceTutorial(run);
    expect(run.completed).toBe(true);
    expect(run.index).toBe(tutorialById("first-program")!.steps.length - 1);
  });
  test("progress saves, parses and survives corrupt storage", () => {
    let p = emptyProgress();
    const done = { ...createTutorialRun("first-program"), index: 4, completed: true };
    p = recordTutorialProgress(p, done, "2026-01-01T00:00:00Z");
    expect(p.completed).toContain("first-program");
    expect(parseTutorialProgress(JSON.stringify(p)).current["first-program"].replays).toBe(0);
    expect(parseTutorialProgress("{oops")).toEqual(emptyProgress());
  });
  test("ghost path and spotlight geometry are finite", () => {
    const pts = ghostPath({ x: 10, y: 10 }, { x: 100, y: 80 }, 5);
    expect(pts.length).toBe(5);
    expect(pts[0]).toEqual({ x: 10, y: 10 });
    expect(pts[4]).toEqual({ x: 100, y: 80 });
    for (const p of pts) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    expect(spotlightRect({ left: 10, top: 20, width: 30, height: 40 })).toEqual({ left: 2, top: 12, width: 46, height: 56 });
  });
});
