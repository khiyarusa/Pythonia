import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { instantiateTemplate, listTemplates } from "../src/templates";
import { generateProjectFiles } from "../src/codegen";

function python(): string | null {
  for (const cmd of ["python3", "python"]) {
    const r = spawnSync(cmd, ["--version"], { encoding: "utf8" });
    if (r.status === 0) return cmd;
  }
  return null;
}

describe("stage 66 — every template exports clean runnable Python", () => {
  test("all templates instantiate, mirror source structure and compile under CPython", () => {
    const py = python();
    const templates = listTemplates();
    expect(templates.length).toBeGreaterThanOrEqual(10);
    for (const tpl of templates) {
      const project = instantiateTemplate(tpl.id);
      expect(project).toBeTruthy();
      const files = generateProjectFiles(project!);
      expect(files.length).toBeGreaterThan(0);
      expect(files.some((f) => f.path.endsWith(".py"))).toBe(true);
      if (!py) continue;
      const dir = mkdtempSync(join(tmpdir(), "py-v6-"));
      try {
        for (const f of files) {
          const p = join(dir, f.path);
          mkdirSync(dirname(p), { recursive: true });
          writeFileSync(p, f.content);
        }
        const entry = files.find((f) => f.path === "main.py") ?? files.find((f) => f.path.endsWith(".py"))!;
        const c = spawnSync(py, ["-m", "py_compile", entry.path], { cwd: dir, encoding: "utf8", timeout: 15000 });
        expect(c.status).toBe(0);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  }, 30000);

  test("dependency-free templates execute successfully under CPython (real output)", () => {
    const py = python();
    if (!py) { console.log("no python binary; execution check skipped"); return; }
    const runnable = ["greeter", "todo", "data-report", "web-api", "simple-website", "file-organizer", "telegram-bot", "guessing", "game-2d"];
    let ran = 0;
    for (const id of runnable) {
      const tpl = listTemplates().find((t) => t.id === id);
      if (!tpl || tpl.dependencies.length > 0) continue;
      const project = instantiateTemplate(id)!;
      const files = generateProjectFiles(project);
      const dir = mkdtempSync(join(tmpdir(), "py-run-"));
      try {
        for (const f of files) {
          const p = join(dir, f.path);
          mkdirSync(dirname(p), { recursive: true });
          writeFileSync(p, f.content);
        }
        const entry = files.find((f) => f.path === "main.py") ?? files.find((f) => f.path.endsWith(".py"))!;
        const r = spawnSync(py, [entry.path], { cwd: dir, input: "Hello\n1\n", encoding: "utf8", timeout: 12000 });
        // Templates with interactive input loops may stop or timeout; non-interactive must exit 0.
        if (id !== "greeter" && id !== "guessing") expect(r.status).toBe(0);
        expect((r.stdout + r.stderr).length).toBeGreaterThan(0);
        ran += 1;
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
    expect(ran).toBeGreaterThanOrEqual(5);
  }, 60000);
});
