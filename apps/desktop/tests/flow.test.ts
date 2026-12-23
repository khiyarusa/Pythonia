import { describe, expect, test } from "bun:test";
import { clearRecoveryNotice, loadProjectIR, recoveryNotice, saveProjectIR, irKey, journalKey } from "../src/irStore";
import { createProjectIR, parseProject } from "../../../packages/core/src/ir";

describe("stage 42 autosave journal and recovery in irStore", () => {
  test("autosave writes mirror + journal and corrupt main recovers with notice", () => {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };
    const summary = { id: "proj1", name: "Saved Work", starter: "hello", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } as any;
    const project = createProjectIR(summary.id, summary.name, summary.starter);
    expect(saveProjectIR(project)).toBe(true);
    expect(store.get(irKey("proj1"))).toBeTruthy();
    expect(store.get(journalKey("proj1"))).toContain("Saved Work");
    // corrupt the main project save
    store.set(irKey("proj1"), "{not valid json");
    const loaded = loadProjectIR(summary);
    expect(loaded.name).toBe("Saved Work");
    expect(parseProject(store.get(irKey("proj1"))!).ok).toBe(true);
    expect(recoveryNotice("proj1")).toBe(true);
    clearRecoveryNotice("proj1");
    expect(recoveryNotice("proj1")).toBe(false);
  });
});
