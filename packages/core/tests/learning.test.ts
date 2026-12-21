import { describe, expect, test } from "bun:test";
import {
  LESSONS,
  QUESTS,
  computeLearningSummary,
  contextualHints,
  findLesson,
  findQuest,
  learnerLevel,
} from "../src/learning";
import { getTemplate } from "../src/templates";

const persian = /[\u0600-\u06FF]/;

describe("learning content", () => {
  test("lessons and quests are bilingual, unique and reference real templates", () => {
    expect(LESSONS.length).toBeGreaterThanOrEqual(5);
    expect(QUESTS.length).toBeGreaterThanOrEqual(4);
    const lessonIds = new Set<string>();
    for (const l of LESSONS) {
      expect(lessonIds.has(l.id)).toBe(false);
      lessonIds.add(l.id);
      expect(l.title.en.length).toBeGreaterThan(2);
      expect(persian.test(l.title.fa)).toBe(true);
      expect(persian.test(l.desc.fa)).toBe(true);
      expect(l.slides.length).toBeGreaterThanOrEqual(3);
      for (const s of l.slides) {
        expect(s.title.en.length).toBeGreaterThan(2);
        expect(persian.test(s.title.fa)).toBe(true);
        expect(s.body.en.length).toBeGreaterThan(15);
        expect(persian.test(s.body.fa)).toBe(true);
        if (s.tip) expect(persian.test(s.tip.fa)).toBe(true);
      }
      if (l.templateId) expect(getTemplate(l.templateId)).toBeTruthy();
      expect(findLesson(l.id)?.id).toBe(l.id);
    }
    const questIds = new Set<string>();
    const taskIds = new Set<string>();
    for (const q of QUESTS) {
      expect(questIds.has(q.id)).toBe(false);
      questIds.add(q.id);
      expect(persian.test(q.title.fa)).toBe(true);
      expect(persian.test(q.desc.fa)).toBe(true);
      expect(q.tasks.length).toBeGreaterThanOrEqual(3);
      for (const task of q.tasks) {
        expect(taskIds.has(task.id)).toBe(false);
        taskIds.add(task.id);
        expect(task.event.length).toBeGreaterThan(2);
        expect(task.xp).toBeGreaterThan(0);
        expect(persian.test(task.title.fa)).toBe(true);
        expect(persian.test(task.hint.fa)).toBe(true);
      }
      expect(findQuest(q.id)?.id).toBe(q.id);
    }
  });

  test("progress summary computes xp, quest completion and next quest", () => {
    const empty = computeLearningSummary([]);
    expect(empty.earnedXp).toBe(0);
    expect(empty.percent).toBe(0);
    expect(empty.currentQuestId).toBe(QUESTS[0].id);
    expect(empty.totalTasks).toBe(QUESTS.reduce((a, q) => a + q.tasks.length, 0));
    expect(empty.maxXp).toBeGreaterThan(100);

    const some = computeLearningSummary(["create-project", "add-file", "edit-blocks"]);
    expect(some.quests[0].completed).toBe(true);
    expect(some.quests[0].percent).toBe(100);
    expect(some.completedQuests).toBe(1);
    expect(some.earnedXp).toBe(some.quests[0].xpTotal);
    expect(some.currentQuestId).toBe(QUESTS[1].id);

    const allEvents = QUESTS.flatMap((q) => q.tasks.map((t) => t.event));
    const all = computeLearningSummary(allEvents);
    expect(all.completedQuests).toBe(QUESTS.length);
    expect(all.percent).toBe(100);
    expect(all.currentQuestId).toBeNull();
    expect(all.earnedXp).toBe(all.maxXp);
  });

  test("learner levels grow with xp in EN and FA", () => {
    expect(learnerLevel(0, "en").level).toBe(1);
    expect(learnerLevel(0, "fa").name).toMatch(persian);
    expect(learnerLevel(40, "en").level).toBe(2);
    expect(learnerLevel(80, "en").level).toBe(3);
    expect(learnerLevel(500, "en").level).toBe(5);
  });
});

describe("contextual hints", () => {
  const base = { fileCount: 1, diagnosticsErrors: 0, diagnosticsWarnings: 0, hasRun: false, hasExported: false, hasDeps: false, selectedKind: null };
  test("empty project gets a first-file hint", () => {
    const hints = contextualHints({ ...base, fileCount: 0 }, "en");
    expect(hints[0]).toContain("File block");
    expect(contextualHints({ ...base, fileCount: 0 }, "fa")[0]).toMatch(persian);
  });
  test("errors take priority and mention one-click fix", () => {
    const hints = contextualHints({ ...base, diagnosticsErrors: 2 }, "en");
    expect(hints[0]).toContain("2 errors");
    expect(hints[0]).toContain("Fix");
    expect(contextualHints({ ...base, diagnosticsErrors: 1 }, "fa")[0]).toMatch(persian);
  });
  test("run, selected file, packages and export hints appear in context", () => {
    const fresh = contextualHints(base, "en");
    expect(fresh.some((h) => h.includes("Press Run"))).toBe(true);
    expect(fresh.some((h) => h.includes("Open Packages"))).toBe(true);
    const selected = contextualHints({ ...base, selectedKind: "file" }, "en");
    expect(selected.some((h) => h.includes("Live Python"))).toBe(true);
    const afterRun = contextualHints({ ...base, hasRun: true, hasExported: false }, "en");
    expect(afterRun.some((h) => h.includes("Export"))).toBe(true);
    expect(afterRun.some((h) => h.includes("Press Run"))).toBe(false);
    const done = contextualHints({ ...base, hasRun: true, hasExported: true, hasDeps: true }, "fa");
    expect(done.length).toBe(1);
    expect(done[0]).toMatch(persian);
  });
});
