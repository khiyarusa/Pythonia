import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  GUIDED_STEPS,
  advanceGuided,
  changeFirstPrintMessage,
  finishGuided,
  guidedSeconds,
  hasPrintStatement,
  loadGuided,
  makePrintStatement,
  normalizeGuided,
  saveGuided,
  skipGuided,
  startGuided,
} from "../src/guided";

function shimStorage() {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  };
  return store;
}

describe("guided first project", () => {
  test("starts active, advances, skips, finishes and records elapsed time", () => {
    const store = shimStorage();
    expect(loadGuided().status).toBe("idle");
    let g = startGuided("p1", 1000);
    expect(g).toMatchObject({ status: "active", step: 0, projectId: "p1", startedAt: 1000 });
    expect(store.has("pythonia.guided.v1")).toBe(true);
    g = advanceGuided(g, 1);
    expect(loadGuided()).toMatchObject({ status: "active", step: 1 });
    g = advanceGuided(g, 99);
    expect(g.step).toBe(GUIDED_STEPS - 1);
    const done = finishGuided({ ...g, step: 1 }, 4500);
    expect(done.status).toBe("done");
    expect(guidedSeconds(done)).toBe(4);
    // A completed guide is not auto-started again.
    expect(startGuided("p2", 9999).status).toBe("done");
    // Skip persists.
    expect(skipGuided({ status: "active", step: 1, startedAt: 1 }).status).toBe("skipped");
  });

  test("tolerates corrupt storage and clamps parsed steps", () => {
    const store = shimStorage();
    store.set("pythonia.guided.v1", "{bad json");
    expect(loadGuided().status).toBe("idle");
    store.set("pythonia.guided.v1", JSON.stringify({ status: "active", step: 50, startedAt: -3, projectId: 7 }));
    const g = normalizeGuided(JSON.parse(store.get("pythonia.guided.v1")!));
    expect(g.step).toBe(GUIDED_STEPS - 1);
    expect(g.startedAt).toBe(0);
    expect(g.projectId).toBeUndefined();
    saveGuided({ status: "active", step: 0, startedAt: 5 });
    expect(loadGuided().startedAt).toBe(5);
  });

  test("IR helpers create and change print statements without mangling other blocks", () => {
    const print = makePrintStatement("Hello!");
    expect(hasPrintStatement([print])).toBe(true);
    expect(hasPrintStatement([])).toBe(false);
    const changed = changeFirstPrintMessage([print], "Salam");
    const stmt = changed[0];
    expect(stmt.kind).toBe("expr");
    if (stmt.kind === "expr" && stmt.value.kind === "call") {
      expect(stmt.value.func.kind === "name" && stmt.value.func.name).toBe("print");
      expect(stmt.value.args[0].kind === "const" && stmt.value.args[0].value).toBe("Salam");
    }
    // appending when no print exists
    const pass = { id: "p", kind: "pass" as const };
    const appended = changeFirstPrintMessage([pass], "Hi");
    expect(appended.length).toBe(2);
    expect(hasPrintStatement(appended)).toBe(true);
  });

  test("workspace renders guided path, advances on successful run, and auto-start respects skipTour", () => {
    const ws = readFileSync(new URL("../src/components/Workspace.tsx", import.meta.url), "utf8");
    for (const id of ["guided-path", "guided-skip", "guided-add-block", "guided-run-button", "guided-change-apply", "guided-finish", "guided-done"]) {
      expect(ws.includes(id) || readFileSync(new URL("../src/components/GuidedPath.tsx", import.meta.url), "utf8").includes(id)).toBe(true);
    }
    expect(ws).toContain('g.status === "active" ? g : null');
    expect(ws).toContain("advanceGuided(g, 2)");
    const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
    expect(app).toContain("startGuided(p.id)");
    expect(app).toContain('query("skipTour") !== "1"');
    const en = readFileSync(new URL("../src/i18n/en.ts", import.meta.url), "utf8");
    const fa = readFileSync(new URL("../src/i18n/fa.ts", import.meta.url), "utf8");
    for (const key of ["buildTitle", "runTitle", "changeTitle", "saveTitle", "doneTitle", "skip"]) {
      expect(en).toContain(`${key}:`);
      expect(fa).toContain(`${key}:`);
    }
    expect(fa).toContain("اولین پروژه");
  });
});
