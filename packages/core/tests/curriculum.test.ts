import { describe, expect, test } from "bun:test";
import {
  CHAPTERS,
  CURRICULUM,
  certificateModel,
  certificateSvg,
  computeStreak,
  evaluateQuest,
  projectBlockCount,
  projectHasBlockKind,
  questById,
  summarizeCurriculum,
  validateCurriculum,
} from "../src/curriculum";
import { createProjectIR } from "../src/ir";

describe("stage 44 Persian quest curriculum", () => {
  test("has at least 20 bilingual quests across beginner-to-real-project chapters", () => {
    expect(CURRICULUM.length).toBeGreaterThanOrEqual(20);
    const v = validateCurriculum();
    expect(v.errors).toEqual([]);
    expect(v.ok).toBe(true);
    expect(CHAPTERS.map((c) => c.id)).toEqual(["start", "blocks", "tools", "real", "master"]);
    expect(CURRICULUM.some((q) => q.chapter === "real" && /ربات/.test(q.title.fa))).toBe(true);
    expect(CURRICULUM.some((q) => q.chapter === "real" && /بازی/.test(q.title.fa))).toBe(true);
  });
  test("validation catches duplicate ids and missing Persian", () => {
    const bad = validateCurriculum([{ ...CURRICULUM[0], title: { en: "x", fa: "x" } }, CURRICULUM[0]]);
    expect(bad.ok).toBe(false);
    expect(bad.errors.join(" ")).toContain("duplicate");
    expect(bad.errors.join(" ")).toContain("title");
  });
  test("check-my-work evaluator handles events and project rules", () => {
    const project = createProjectIR("p", "Quest", "hello");
    const file = project.tree[0];
    if (file.kind !== "file") throw new Error("file");
    file.body.push({ id: "if1", kind: "if", test: { id: "c1", kind: "const", value: true, ctype: "bool" }, body: [] } as any);
    expect(projectBlockCount(project)).toBeGreaterThan(0);
    expect(projectHasBlockKind(project, "if")).toBe(true);
    const q = questById("q-hello")!;
    const ev = evaluateQuest(q, { events: {}, project });
    expect(ev.completed).toBe(false);
    const ev2 = evaluateQuest(q, { events: { "create-project": "2026-01-01T00:00:00Z" }, project });
    expect(ev2.completed).toBe(true);
    const blocks = questById("q-first-block")!;
    expect(evaluateQuest(blocks, { events: { "add-block": "x" }, project }).completed).toBe(true);
  });
  test("streaks are local, consecutive and tolerant of empty data", () => {
    expect(computeStreak({})).toBe(0);
    const now = new Date("2026-03-10T12:00:00Z");
    const events = {
      a: "2026-03-10T09:00:00Z", b: "2026-03-09T09:00:00Z", c: "2026-03-08T09:00:00Z", d: "2026-03-06T09:00:00Z",
    };
    expect(computeStreak(events, now)).toBe(3);
    expect(computeStreak({ a: "2026-03-09T09:00:00Z" }, now)).toBe(1);
  });
  test("rewards and certificate are bilingual and exportable as SVG", () => {
    const events: Record<string, string> = {};
    for (const q of CURRICULUM.slice(0, 6)) for (const task of q.tasks) events[task.event] = "2026-03-10T09:00:00Z";
    const summary = summarizeCurriculum(events, null, null, new Date("2026-03-10T12:00:00Z"));
    expect(summary.completedQuests).toBeGreaterThanOrEqual(3);
    expect(summary.badges).toContain("first-quest");
    const fa = certificateModel({ name: "سارا", lang: "fa", summary, issuedAt: "2026-03-10T00:00:00Z" });
    const svgFa = certificateSvg(fa);
    expect(svgFa).toContain("گواهی‌نامه پایتونیا");
    expect(svgFa).toContain("سارا");
    expect(svgFa).toContain('direction="rtl"');
    const en = certificateModel({ name: "Sara", lang: "en", summary, issuedAt: "2026-03-10T00:00:00Z" });
    const svgEn = certificateSvg(en);
    expect(svgEn).toContain("Pythonia Certificate");
    expect(svgEn).toContain("Sara");
    expect(svgEn).not.toContain("<script");
  });
});
