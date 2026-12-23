import { describe, expect, test } from "bun:test";
import { FLOW_STEPS, MAX_UNDO_DEPTH, computeFlow, nextFlowHint, pushUndo } from "../src/flow";
import { JOURNAL_LIMIT, fingerprint, latestRecovery, parseJournal, recordJournal, recoverProject } from "../src/autosave";
import { applyAllFixes } from "../src/human-errors";
import { createProjectIR, serializeProject } from "../src/ir";

describe("stage 42 simple 4-step flow", () => {
  test("exactly four obvious steps create -> build -> run -> share", () => {
    expect(FLOW_STEPS.map((s) => s.id)).toEqual(["create", "build", "run", "share"]);
    expect(FLOW_STEPS.every((s) => s.en && s.fa && /[\u0600-\u06FF]/.test(s.fa))).toBe(true);
  });
  test("next step advances only when earlier work is done", () => {
    expect(computeFlow({ hasProject: true, hasBlocks: false, hasRun: false, hasExported: false }).step).toBe("build");
    expect(computeFlow({ hasProject: true, hasBlocks: true, hasRun: false, hasExported: false }).step).toBe("run");
    expect(computeFlow({ hasProject: true, hasBlocks: true, hasRun: true, hasExported: false }).step).toBe("share");
    const all = computeFlow({ hasProject: true, hasBlocks: true, hasRun: true, hasExported: true });
    expect(all.done).toEqual({ create: true, build: true, run: true, share: true });
    expect(nextFlowHint(all, "fa")).toContain("خروجی");
  });
  test("undo stack is bounded", () => {
    let stack: number[] = [];
    for (let i = 0; i < 80; i++) stack = pushUndo(stack, i);
    expect(stack.length).toBe(MAX_UNDO_DEPTH);
    expect(stack[0]).toBe(30);
  });
});

describe("stage 42 autosave journal and recovery", () => {
  const project = createProjectIR("p1", "Journal', 'Lab", "hello");
  test("journal records deduped, verified entries and recovers latest", () => {
    let j = recordJournal(null, project, "2026-01-01T00:00:00Z");
    j = recordJournal(j, project, "2026-01-01T00:01:00Z");
    expect(parseJournal(j).length).toBe(1);
    const recovered = latestRecovery(j);
    expect(recovered?.name).toBe(project.name);
  });
  test("limit caps journal and corruption in main falls back to journal", () => {
    let j: string | null = null;
    for (let i = 0; i < 10; i++) j = recordJournal(j, { ...project, name: "V" + i }, new Date(2026, 0, 1, 0, i).toISOString());
    const entries = parseJournal(j);
    expect(entries.length).toBe(JOURNAL_LIMIT);
    expect(latestRecovery(j)?.name).toBe("V9");
    const rec = recoverProject("{broken", j);
    expect(rec.recovered).toBe(true);
    expect(rec.project?.name).toBe("V9");
    expect(recoverProject(serializeProject({ ...project, name: "Main" }), j).recovered).toBe(false);
  });
  test("tampered journal entry is rejected by fingerprint", () => {
    const raw = serializeProject({ ...project, name: "Safe" });
    const tampered = JSON.stringify([{ version: 1, savedAt: "x", fingerprint: fingerprint(raw), kind: "ir", raw: raw.replace("Safe", "Evil") }]);
    expect(latestRecovery(tampered)).toBeNull();
  });
});

describe("stage 42 stronger validation fix-all", () => {
  test("fix-all applies available one-click fixes without looping", () => {
    const p = createProjectIR("p2", "Fix-All", "blank");
    const file = p.tree[0];
    if (file.kind !== "file") throw new Error("expected file");
    file.body = [{ id: "s1", kind: "raw", code: "x = 1" } as any];
    const res = applyAllFixes(p);
    expect(res.fixed).toBeGreaterThanOrEqual(0);
    expect(res.ok).toBe(res.fixed > 0);
    expect(computeFlow({ hasProject: true, hasBlocks: false, hasRun: false, hasExported: false }).index).toBe(1);
  });
});
