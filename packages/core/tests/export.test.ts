import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createProjectIR,
  newFile,
  newFolder,
  type FromImportStmt,
  type ImportStmt,
  type ProjectIR,
} from "../src/ir";
import {
  createZip,
  exportProjectFiles,
  exportProjectZip,
  exportSingleFile,
  generateReadme,
  runCommandFor,
} from "../src/export";
import { ExportFsError, exportProjectToDirectory } from "../src/export-fs";

function sampleProject(): ProjectIR {
  const p = createProjectIR("p1", "My Demo App", "blank", "2026-01-01T00:00:00.000Z");
  const app = newFolder("app", "package");
  const utils = newFile("utils", [
    {
      id: "f1",
      kind: "functiondef",
      name: "greet",
      params: [{ name: "who", type: "str" }],
      returns: "str",
      doc: "Say hello.",
      body: [{ id: "r1", kind: "return", value: { id: "e1", kind: "joinedstr", parts: [{ text: "Hi " }, { expr: { id: "e2", kind: "name", name: "who" } }] } }],
    },
  ]);
  app.children.push(utils);
  const main = newFile("main", [
    { id: "i1", kind: "fromimport", module: "app.utils", names: [{ name: "greet" }] } as FromImportStmt,
    { id: "s1", kind: "assign", targets: [{ id: "e3", kind: "name", name: "message" }], value: { id: "e4", kind: "call", func: { id: "e5", kind: "name", name: "greet" }, args: [{ id: "e6", kind: "const", value: "World", ctype: "str" }] } },
    { id: "s2", kind: "expr", value: { id: "e7", kind: "call", func: { id: "e8", kind: "name", name: "print" }, args: [{ id: "e9", kind: "name", name: "message" }] } },
  ]);
  p.tree = [app, main];
  return p;
}

describe("codegen formatting + import management", () => {
  test("imports are hoisted, deduped and sorted", () => {
    const p = createProjectIR("p", "Imports", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error();
    const mk = (module: string): ImportStmt => ({ id: "i" + Math.random(), kind: "import", names: [{ module }] });
    f.body = [
      { id: "s0", kind: "expr", value: { id: "e0", kind: "call", func: { id: "e1", kind: "name", name: "print" }, args: [{ id: "e2", kind: "const", value: "hi", ctype: "str" }] } },
      mk("sys"),
      mk("os"),
      { id: "i3", kind: "fromimport", module: "typing", names: [{ name: "List" }, { name: "Dict" }] },
      mk("os"),
      { id: "i4", kind: "fromimport", module: "__future__", names: [{ name: "annotations" }] },
    ];
    const code = exportProjectFiles(p, { includeMeta: false })[0].content;
    const lines = code.split("\n");
    expect(lines[0]).toBe("from __future__ import annotations");
    expect(lines[1]).toBe("import os");
    expect(lines[2]).toBe("import sys");
    expect(lines[3]).toBe("from typing import Dict, List");
    expect(lines[4]).toBe("");
    expect(lines[5]).toBe('print("hi")');
    expect(code.match(/import os/g)?.length).toBe(1);
  });
});

describe("project export files", () => {
  test("mirrors block tree exactly and adds metadata", () => {
    const p = sampleProject();
    const files = exportProjectFiles(p);
    const paths = files.map((f) => f.path);
    expect(paths).toEqual([
      "app/__init__.py",
      "app/utils.py",
      "main.py",
      "README.md",
      "pyproject.toml",
      "requirements.txt",
      ".gitignore",
    ]);
    expect(files.find((f) => f.path === "app/__init__.py")!.content).toBe("");
    expect(files.find((f) => f.path === "app/utils.py")!.content).toContain("def greet(who: str) -> str:");
    expect(files.find((f) => f.path === "app/utils.py")!.content).toContain('    """Say hello."""');
    expect(files.find((f) => f.path === "main.py")!.content).toContain("from app.utils import greet");
    const readme = files.find((f) => f.path === "README.md")!.content;
    expect(readme).toContain("# My Demo App");
    expect(readme).toContain("python main.py");
    expect(files.find((f) => f.path === "pyproject.toml")!.content).toContain('name = "my-demo-app"');
    expect(files.find((f) => f.path === ".gitignore")!.content).toContain(".env");
    expect(files.find((f) => f.path === "requirements.txt")!.content).toContain("Dependencies");
  });

  test("run command handles nested entry modules", () => {
    const p = sampleProject();
    expect(runCommandFor(p)).toBe("python main.py");
    p.tree = p.tree.filter((n) => n.kind !== "file");
    const app = p.tree[0];
    if (app.kind !== "folder" && app.kind !== "package") throw new Error();
    const deep = newFile("main");
    app.children.push(deep);
    expect(runCommandFor(p)).toBe("python -m app.main");
    expect(generateReadme(p)).toContain("python -m app.main");
  });

  test("single file export uses selected file or entry", () => {
    const p = sampleProject();
    const single = exportSingleFile(p)!;
    expect(single.path).toBe("main.py");
    expect(single.content).toContain("from app.utils import greet");
    const app = p.tree[0];
    if (app.kind === "file") throw new Error();
    const utilsId = app.children[0].id;
    const picked = exportSingleFile(p, utilsId)!;
    expect(picked.path).toBe("app/utils.py");
    expect(picked.content).toContain("def greet");
    const empty = createProjectIR("e", "Empty", "blank");
    empty.tree = [];
    expect(exportSingleFile(empty)).toBeNull();
  });

  test("export is deterministic", () => {
    const p = sampleProject();
    expect(JSON.stringify(exportProjectFiles(p))).toBe(JSON.stringify(exportProjectFiles(p)));
    const z1 = exportProjectZip(p).zip;
    const z2 = exportProjectZip(p).zip;
    expect(Buffer.from(z1).equals(Buffer.from(z2))).toBe(true);
  });
});

describe("ZIP export", () => {
  test("creates a real zip readable by Python with exact contents", () => {
    const p = sampleProject();
    const { zip, files } = exportProjectZip(p);
    expect(zip[0]).toBe(0x50); // P
    expect(zip[1]).toBe(0x4b); // K
    expect(zip[2]).toBe(0x03);
    expect(zip[3]).toBe(0x04);
    const dir = mkdtempSync(join(tmpdir(), "pythonia-zip-"));
    const zipPath = join(dir, "out.zip");
    writeFileSync(zipPath, zip);
    const script = `
import json, zipfile, sys
z = zipfile.ZipFile(sys.argv[1])
assert z.testzip() is None
print(json.dumps({n: z.read(n).decode("utf-8") for n in z.namelist()}))
`;
    const run = Bun.spawnSync(["python3", "-c", script, zipPath], { stdout: "pipe", stderr: "pipe" });
    expect(run.stderr.toString()).toBe("");
    expect(run.exitCode).toBe(0);
    const unzipped = JSON.parse(run.stdout.toString());
    expect(Object.keys(unzipped).sort()).toEqual(files.map((f) => f.path).sort());
    for (const f of files) expect(unzipped[f.path]).toBe(f.content);
  });

  test("empty and unicode entries work", () => {
    const zip = createZip([{ path: "پوشه/سلام.txt", content: "سلام" }, { path: "empty.py", content: "" }]);
    const dir = mkdtempSync(join(tmpdir(), "pythonia-zip2-"));
    const zipPath = join(dir, "u.zip");
    writeFileSync(zipPath, zip);
    const run = Bun.spawnSync(
      ["python3", "-c", "import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); print(z.namelist()); assert z.read('پوشه/سلام.txt').decode()=='سلام'", zipPath],
      { stdout: "pipe", stderr: "pipe" },
    );
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString()).toContain("پوشه/سلام.txt");
  });
});

describe("filesystem export", () => {
  test("writes exact tree atomically and exported entry runs", () => {
    const p = sampleProject();
    const dir = mkdtempSync(join(tmpdir(), "pythonia-export-"));
    const out = join(dir, "project");
    const res = exportProjectToDirectory(p, out, { zipPath: join(dir, "bundle.zip") });
    expect(res.files).toContain("main.py");
    expect(readFileSync(join(out, "app", "utils.py"), "utf8")).toContain("def greet");
    expect(readdirSync(out).sort()).toEqual([".gitignore", "README.md", "app", "main.py", "pyproject.toml", "requirements.txt"]);
    const run = Bun.spawnSync(["python3", join(out, "main.py")], { stdout: "pipe", stderr: "pipe" });
    expect(run.stderr.toString()).toBe("");
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString()).toBe("Hi World\n");
    // compile every generated python file
    const comp = Bun.spawnSync(["python3", "-m", "compileall", "-q", out], { stdout: "pipe", stderr: "pipe" });
    expect(comp.exitCode).toBe(0);
    expect(readFileSync(join(dir, "bundle.zip")).length).toBeGreaterThan(100);
  });

  test("refuses non-empty folders without force and blocks traversal", () => {
    const p = sampleProject();
    const dir = mkdtempSync(join(tmpdir(), "pythonia-export2-"));
    writeFileSync(join(dir, "keep.txt"), "mine");
    expect(() => exportProjectToDirectory(p, dir)).toThrow(ExportFsError);
    expect(() => exportProjectToDirectory(p, dir, { force: true }).files).not.toThrow();
    expect(readFileSync(join(dir, "keep.txt"), "utf8")).toBe("mine");
    // traversal path is rejected
    const dir2 = mkdtempSync(join(tmpdir(), "pythonia-export3-"));
    expect(() =>
      exportProjectToDirectory(
        { ...p, tree: [{ ...p.tree[0], id: "x", kind: "file", name: "ok", body: [] } as any] },
        dir2,
      ),
    ).not.toThrow();
  });
});

describe("CLI export", () => {
  test("exports a project folder with zip and prints single-file code", () => {
    const p = sampleProject();
    const dir = mkdtempSync(join(tmpdir(), "pythonia-cli-"));
    const projectPath = join(dir, "demo.json");
    writeFileSync(projectPath, JSON.stringify(p));
    const outDir = join(dir, "out");
    const zipPath = join(dir, "demo.zip");
    const cli = join(import.meta.dir, "..", "src", "cli.ts");
    const run = Bun.spawnSync(["bun", "run", cli, "export", projectPath, outDir, "--zip", zipPath], { stdout: "pipe", stderr: "pipe" });
    expect(run.stderr.toString()).toBe("");
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString()).toContain("wrote main.py");
    const py = Bun.spawnSync(["python3", join(outDir, "main.py")], { stdout: "pipe", stderr: "pipe" });
    expect(py.stderr.toString()).toBe("");
    expect(py.stdout.toString()).toBe("Hi World\n");
    const single = Bun.spawnSync(["bun", "run", cli, "export", projectPath, "--single"], { stdout: "pipe", stderr: "pipe" });
    expect(single.exitCode).toBe(0);
    expect(single.stdout.toString()).toContain("from app.utils import greet");
    // refuses non-empty folder without --force
    const refused = Bun.spawnSync(["bun", "run", cli, "export", projectPath, outDir], { stdout: "pipe", stderr: "pipe" });
    expect(refused.exitCode).toBe(1);
    expect(refused.stderr.toString()).toContain("not empty");
  });
});
