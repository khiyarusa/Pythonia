import { describe, expect, test } from "bun:test";

// Lightweight smoke tests for UI helper logic that does not need a DOM.
import { STARTERS, createProjectSummary, loadProjects, saveProjects } from "../src/types";
import { loadProgress } from "../src/progress";

describe("project summaries", () => {
  test("starters cover the four beginner paths", () => {
    expect(STARTERS.map((s) => s.id)).toEqual(["blank", "hello", "greeter", "data"]);
  });
  test("createProjectSummary trims names and stamps dates", () => {
    const p = createProjectSummary("  My App  ", "hello");
    expect(p.name).toBe("My App");
    expect(p.starter).toBe("hello");
    expect(p.id.length).toBeGreaterThan(3);
    expect(Date.parse(p.createdAt)).not.toBeNaN();
  });
  test("loadProjects tolerates missing or corrupt storage", () => {
    expect(loadProjects()).toEqual([]);
    // in-memory localStorage shim
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };
    saveProjects([createProjectSummary("Persian پروژه", "blank")]);
    expect(loadProjects().length).toBe(1);
    store.set("pythonia.projects", "{not json");
    expect(loadProjects()).toEqual([]);
    // Malformed entries are dropped/normalized instead of crashing the home screen.
    store.set("pythonia.projects", JSON.stringify([
      null, 1, "junk", {}, { id: "no-name" }, { name: "no-id" },
      { id: "good", name: "  Safe  ", starter: "unknown", createdAt: 9, updatedAt: null },
      { id: "good", name: "Duplicate" },
      { id: "typed", name: "Typed", starter: "data", createdAt: "2026-01-01", updatedAt: "2026-01-02", remixOfId: 5, rootId: "r1" },
    ]));
    const loaded = loadProjects();
    expect(loaded.map((p) => p.id)).toEqual(["good", "typed"]);
    expect(loaded[0]).toMatchObject({ name: "Safe", starter: "blank" });
    expect(loaded[0].createdAt).toBe("1970-01-01T00:00:00.000Z");
    expect(loaded[1].updatedAt).toBe("2026-01-02");
    expect(loaded[1].rootId).toBe("r1");
    expect((loaded[1] as any).remixOfId).toBeUndefined();
  });

  test("learning progress tolerates corrupt storage and prototype keys", () => {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };
    store.set("pythonia.progress.v1", JSON.stringify({
      events: ["not", "a", "record"],
      lessons: { good: "2026-01-01", bad: 7, "__proto__": "x" },
    }));
    const p = loadProgress();
    expect(p.events).toEqual({});
    expect(p.lessons).toEqual({ good: "2026-01-01" });
    store.set("pythonia.progress.v1", "null");
    expect(loadProgress()).toEqual({ events: {}, lessons: {} });
  });
});
