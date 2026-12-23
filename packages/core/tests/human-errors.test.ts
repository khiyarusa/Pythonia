import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { FRIENDLY_ERROR_CATALOG, buildFriendlyError, fixActionForCode, makeFriendlyError, parseTraceback } from "../src/friendly-errors";
import { diffChangeKind, applySafeFix, undoChange } from "../src/human-errors";
import { createProjectIR, newFile, type Stmt } from "../src/ir";
import { validateProject } from "../src/validator";

describe("human error catalog (Stage 35)", () => {
  test("catalog covers at least 30 common failures with bilingual plain copy", () => {
    const entries = Object.entries(FRIENDLY_ERROR_CATALOG);
    expect(entries.length).toBeGreaterThanOrEqual(30);
    for (const [type, entry] of entries) {
      for (const idx of [0, 1] as const) {
        expect(entry.title[idx].trim().length).toBeGreaterThan(4);
        expect(entry.detail[idx].trim().length).toBeGreaterThan(20);
        expect(entry.hint[idx].trim().length).toBeGreaterThan(20);
        if (idx === 1) expect(/[\u0600-\u06FF]/.test(entry.hint[idx])).toBe(true);
      }
      const friendly = makeFriendlyError(entry.code, type, "boom", [], undefined);
      expect(friendly.title.en).toBe(entry.title[0]);
      expect(friendly.title.fa).toBe(entry.title[1]);
      expect(["show-block", "open-packages", "open-settings", "run-again"]).toContain(friendly.action);
    }
  });

  test("friendly actions map to one-click fix buttons", () => {
    expect(fixActionForCode("module_not_found")).toBe("open-packages");
    expect(fixActionForCode("python_not_found")).toBe("open-settings");
    expect(fixActionForCode("timeout")).toBe("run-again");
    expect(fixActionForCode("zero_division")).toBe("show-block");
    expect(fixActionForCode("name_error")).toBe("show-block");
  });

  test("every catalog error type parses from a synthetic traceback and maps to friendly copy", () => {
    let checked = 0;
    for (const [type, entry] of Object.entries(FRIENDLY_ERROR_CATALOG)) {
      if (type === "ValueErrorInt") continue; // alias duplicate key
      const stderr = `Traceback (most recent call last):\n  File "/tmp/sbx/main.py", line 3, in <module>\n    boom()\n${type}: synthetic failure\n`;
      const parsed = parseTraceback(stderr);
      expect(parsed?.errorType).toBe(type);
      const err = buildFriendlyError(stderr, "/tmp/sbx", (rel) => (rel === "main.py" ? { fileId: "f1", nodeId: "n1" } : null));
      expect(err).toBeTruthy();
      expect(err!.code).toBe(entry.code);
      expect(err!.frames[0].nodeId).toBe("n1");
      expect(err!.action).toBe(fixActionForCode(entry.code));
      checked += 1;
    }
    expect(checked).toBeGreaterThanOrEqual(30);
  });

  test("what-changed diff distinguishes added, removed, changed and same blocks", () => {
    const a: Stmt = { id: "a", kind: "pass" };
    const b: Stmt = { id: "b", kind: "pass" };
    expect(diffChangeKind([], [])).toBe("same");
    expect(diffChangeKind([a], [a])).toBe("same");
    expect(diffChangeKind([], [a])).toBe("added");
    expect(diffChangeKind([a], [])).toBe("removed");
    const a2: Stmt = { id: "a", kind: "raw", code: "print(1 / 0)" };
    expect(diffChangeKind([a], [a2])).toBe("changed");
    expect(diffChangeKind([a], [a, b])).toBe("added");
  });

  test("safe fix returns an undo snapshot; undo restores the previous project", () => {
    const p = createProjectIR("p", "Fixable", "blank");
    const extra = newFile("main");
    if (p.tree[0].kind !== "file") throw new Error("blank starter must have file");
    p.tree[0].name = "main";
    p.tree.push({ ...extra, name: "main" });
    const diags = validateProject(p);
    expect(diags.some((d) => d.code === "duplicate-name" && d.fix)).toBe(true);
    const res = applySafeFix(p);
    expect(res.ok).toBe(true);
    expect(res.undo).toBeTruthy();
    expect(validateProject(res.project).some((d) => d.code === "duplicate-name")).toBe(false);
    const undo = undoChange(res.undo!);
    expect(undo).not.toBeNull();
    expect(validateProject(undo!).some((d) => d.code === "duplicate-name")).toBe(true);
    expect(undo).not.toBe(p); // clone
  });

  test("UI wires one-click fix, what-changed hint, copy details and safe undo", () => {
    const ws = readFileSync(new URL("../../../apps/desktop/src/components/Workspace.tsx", import.meta.url), "utf8");
    const rc = readFileSync(new URL("../../../apps/desktop/src/components/RunConsole.tsx", import.meta.url), "utf8");
    expect(ws).toContain("diffChangeKind");
    expect(ws).toContain('data-testid="undo-fix"');
    expect(ws).toContain("whatChanged={lastChange}");
    expect(ws).toContain("onOpenPackages");
    for (const id of ["error-fix-button", "what-changed", "copy-error-details"]) {
      expect(rc).toContain(id);
    }
  });
});
