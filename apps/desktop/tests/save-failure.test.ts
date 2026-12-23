import { describe, expect, test } from "bun:test";
import { createProjectIR, serializeProject } from "../../../packages/core/src/ir";
import { recordJournal } from "../../../packages/core/src/autosave";

function installStorage(store: Map<string, string>, failKeys: (k: string) => boolean) {
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (failKeys(k)) throw new Error("QuotaExceededError");
      store.set(k, v);
    },
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  };
}

describe("autosave failure handling (BUG-021)", () => {
  test("saveProjectIR reports failure when main storage is full and succeeds when only journal fails", async () => {
    const { saveProjectIR, irKey, journalKey } = await import("../src/irStore");
    const p = createProjectIR("p1", "Quota", "hello");
    const store = new Map<string, string>();
    installStorage(store, (k) => k === irKey(p.id));
    expect(saveProjectIR(p)).toBe(false);
    expect(store.has(irKey(p.id))).toBe(false);
    // Journal failing should not hide that the main save succeeded.
    installStorage(store, (k) => k === journalKey(p.id));
    expect(saveProjectIR(p)).toBe(true);
    expect(store.has(irKey(p.id))).toBe(true);
  });

  test("loadProjectIR keeps recovered work even when writing the recovery notice fails", async () => {
    const { loadProjectIR, irKey, journalKey, recoveryNoticeKey } = await import("../src/irStore");
    const p = createProjectIR("p2", "Recovered", "hello");
    p.description = "important work";
    const raw = serializeProject(p);
    const journal = recordJournal(null, p);
    const summary = { id: p.id, name: p.name, starter: "hello" as const, createdAt: p.createdAt, updatedAt: p.updatedAt };
    const store = new Map<string, string>([
      [irKey(p.id), "{corrupt json"],
      [journalKey(p.id), journal],
    ]);
    installStorage(store, (k) => k === recoveryNoticeKey(p.id) || k === irKey(p.id));
    const loaded = loadProjectIR(summary);
    expect(loaded.description).toBe("important work");
    expect(loaded.id).toBe(p.id);
  });

  test("Workspace surfaces a save error banner with retry and export fallback", () => {
    const fs = require("node:fs");
    const ws = fs.readFileSync(new URL("../src/components/Workspace.tsx", import.meta.url), "utf8");
    expect(ws).toContain('data-testid="save-error-banner"');
    expect(ws).toContain('data-testid="save-retry"');
    expect(ws).toContain('data-testid="save-export-now"');
    expect(ws).toContain("setSaveError(true)");
    expect(ws).toContain("saveFailedTitle");
    const en = fs.readFileSync(new URL("../src/i18n/en.ts", import.meta.url), "utf8");
    const fa = fs.readFileSync(new URL("../src/i18n/fa.ts", import.meta.url), "utf8");
    expect(en).toContain("saveFailedTitle:");
    expect(fa).toContain("saveFailedTitle:");
  });

  test("release workflow passes release note text, not file paths (BUG-024)", () => {
    const fs = require("node:fs");
    const release = fs.readFileSync(new URL("../../../.github/workflows/release.yml", import.meta.url), "utf8");
    expect(release).toContain('NOTES_EN="$(cat "$EN")"');
    expect(release).toContain('NOTES_FA="$(cat "$FA")"');
    expect(release).toContain('--notes-en "$NOTES_EN"');
    expect(release).toContain('--notes-fa "$NOTES_FA"');
    expect(release).not.toContain('--notes-en "docs/release-notes');
    expect(release).toContain("bun tauri build");
  });
});
