import { describe, expect, test } from "bun:test";

// Lightweight smoke tests for UI helper logic that does not need a DOM.
import { STARTERS, createProjectSummary, loadProjects, saveProjects } from "../src/types";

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
  });
});
