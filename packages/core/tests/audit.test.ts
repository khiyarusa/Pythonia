import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import {
  createProjectIR,
  isValidProjectIR,
  parseProject,
  serializeProject,
  newFile,
  addTreeNode,
  type ProjectIR,
} from "../src/ir";
import { validateProject, applyFix, summarizeDiagnostics } from "../src/validator";
import { generateFileCode, generateProjectFiles } from "../src/codegen";
import { exportProjectFiles, exportProjectZip } from "../src/export";
import { scanTextForSecrets } from "../src/audit";
import { scanDirectoryForSecrets } from "../src/audit-fs";
import { instantiateTemplate, listTemplates } from "../src/templates";
import { parseCommunityItems, parseReportStore } from "../src/gallery";
import { startServer } from "../src/server";

const ROOT = join(import.meta.dir, "..", "..", "..");

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mutateJsonValue(value: any, r: () => number, depth = 0): any {
  const pick = (n: number) => Math.floor(r() * n);
  const roll = r();
  if (roll < 0.12) return null;
  if (roll < 0.2) return pick(2) === 0 ? "" : "garbage";
  if (roll < 0.28) return pick(2) === 0 ? 12345 : [];
  if (Array.isArray(value)) {
    const out = value.slice();
    if (out.length && r() < 0.5) out.splice(pick(out.length), 1);
    if (out.length && r() < 0.5) out[pick(out.length)] = mutateJsonValue(out[pick(out.length)], r, depth + 1);
    if (out.length && r() < 0.2) out.push("extra");
    return out;
  }
  if (value && typeof value === "object") {
    const out: any = { ...value };
    const keys = Object.keys(out);
    if (keys.length && r() < 0.5) delete out[keys[pick(keys.length)]];
    if (keys.length && r() < 0.5) {
      const k = keys[pick(keys.length)];
      out[k] = mutateJsonValue(out[k], r, depth + 1);
    }
    if (r() < 0.1) out.kind = "unknown_kind";
    return out;
  }
  return value;
}

describe("audit: malformed project crash safety", () => {
  test("mutated IR JSON never crashes parse/validate/codegen/export", () => {
    const r = rng(202020);
    let base = createProjectIR("p", "Audit Base", "blank");
    const greeter = createProjectIR("g", "G", "greeter");
    base.tree = greeter.tree;
    // also add nested defs for more shapes
    const file = base.tree[0] as any;
    file.body.push(
      { id: "fnx", kind: "functiondef", name: "f", params: [{ name: "a" }], body: [{ id: "rx", kind: "return", value: { id: "nx", kind: "name", name: "a" } }] },
      { id: "cls", kind: "classdef", name: "C", bases: [], body: [{ id: "mx", kind: "functiondef", name: "m", params: [{ name: "self" }], body: [{ id: "px", kind: "pass" }] }] },
      { id: "ifx", kind: "if", test: { id: "cx", kind: "const", value: true, ctype: "bool" }, body: [{ id: "ix", kind: "assign", targets: [{ id: "tx", kind: "name", name: "x" }], value: { id: "vx", kind: "const", value: 1, ctype: "int" } }], orelse: [{ id: "ex", kind: "pass" }] },
    );
    const crashes: string[] = [];
    for (let i = 0; i < 120; i++) {
      const mutated = mutateJsonValue(JSON.parse(serializeProject(base)), r);
      const json = JSON.stringify(mutated);
      try {
        const parsed = parseProject(json);
        if (parsed.ok) {
          const project = parsed.project;
          const diags = validateProject(project);
          for (const d of diags.slice(0, 3)) {
            const fixed = applyFix(project, d);
            if (fixed.ok && !isValidProjectIR(fixed.project)) crashes.push(`fix ${d.code} produced invalid IR`);
          }
          generateProjectFiles(project);
          exportProjectFiles(project, { includeMeta: false });
          exportProjectZip(project);
          summarizeDiagnostics(diags);
        }
      } catch (err) {
        crashes.push(`iteration ${i}: ${(err as Error)?.message ?? err}`);
        if (crashes.length >= 6) break;
      }
    }
    expect(crashes).toEqual([]);
  });

  test("random statement-shaped garbage passes or is rejected, never crashes", () => {
    const weirdStmts: any[] = [
      null, undefined, 1, "x", {}, { kind: "functiondef" }, { kind: "functiondef", id: "a", name: 5, params: null, body: "x" },
      { kind: "classdef", id: "c", name: null, body: [null] },
      { kind: "if", id: "i", test: null, body: [{ kind: "expression", id: "e" }] },
      { kind: "for", id: "f", target: null, iter: null, body: [] },
      { kind: "assign", id: "as", targets: null, value: null },
      { kind: "import", id: "im", names: "os" },
      { kind: "fromimport", id: "fi", module: null, names: [null] },
      { kind: "try", id: "t", body: [], handlers: [null, { body: null }] },
      { kind: "raw", id: "r", code: 42 },
      { kind: "assert", id: "a", test: null },
      { kind: "with", id: "w", items: [null], body: [] },
    ];
    const crashes: string[] = [];
    for (const stmt of weirdStmts) {
      const p: any = createProjectIR("p", "Weird", "blank");
      (p.tree[0] as any).body = [stmt];
      try {
        const diags = validateProject(p);
        expect(diags.some((d) => d.code === "invalid-ir")).toBe(true);
        const files = generateProjectFiles(p);
        expect(files.length).toBe(1);
        expect(files[0].content).toContain("# Invalid block data");
      } catch (err) {
        crashes.push(`${JSON.stringify(stmt)?.slice(0, 60)}: ${(err as Error)?.message ?? err}`);
      }
    }
    expect(crashes).toEqual([]);
  });

  test("every template survives deep mutation fuzz", () => {
    const r = rng(202021);
    const crashes: string[] = [];
    let accepted = 0;
    for (const tpl of listTemplates()) {
      const base = instantiateTemplate(tpl.id);
      if (!base) {
        crashes.push(`template ${tpl.id} did not instantiate`);
        continue;
      }
      for (let i = 0; i < 24; i++) {
        const mutated = mutateJsonValue(JSON.parse(serializeProject(base)), r);
        try {
          const parsed = parseProject(JSON.stringify(mutated));
          if (!parsed.ok) continue;
          accepted += 1;
          const diags = validateProject(parsed.project);
          for (const d of diags.slice(0, 3)) {
            const fixed = applyFix(parsed.project, d);
            if (fixed.ok) expect(isValidProjectIR(fixed.project)).toBe(true);
          }
          generateProjectFiles(parsed.project);
          exportProjectFiles(parsed.project, { includeMeta: false });
          exportProjectZip(parsed.project);
        } catch (err) {
          crashes.push(`${tpl.id} #${i}: ${(err as Error)?.message ?? err}`);
          if (crashes.length >= 5) break;
        }
      }
      if (crashes.length >= 5) break;
    }
    expect(accepted).toBeGreaterThan(0);
    expect(crashes).toEqual([]);
  });

  test("absurdly deep or cyclic-looking data is rejected without stack overflow", () => {
    const p: any = createProjectIR("p", "Deep", "blank");
    let expr: any = { id: "e0", kind: "const", value: 1, ctype: "int" };
    for (let i = 1; i < 700; i++) {
      expr = { id: "e" + i, kind: "unaryop", op: "-", operand: expr };
    }
    (p.tree[0] as any).body = [{ id: "s", kind: "expr", value: expr }];
    const parsed = parseProject(serializeProject(p));
    expect(parsed.ok).toBe(false);
    expect(isValidProjectIR(p)).toBe(false);
    expect(validateProject(p).some((d) => d.code === "invalid-ir")).toBe(true);
    expect(generateFileCode(p.tree[0] as any)).toContain("# Invalid block data");
  });

  test("malformed stored gallery and report data is sanitized, never trusted", () => {
    const project = createProjectIR("p", "Gallery Project", "hello");
    const raw = JSON.stringify([
      null,
      "junk",
      { id: "bad1" },
      { id: "bad2", title: { en: "Bad" }, project: { nope: true } },
      {
        id: "good",
        title: { en: "Good", fa: 42 },
        desc: { en: 7 },
        author: 9,
        tags: "not-an-array",
        ratings: [5, "x", 99, null],
        reports: [{ reason: "ok", at: "2026-01-01" }, null, { reason: 5 }],
        project,
      },
      { id: "good", title: { en: "Duplicate" }, project },
    ]);
    const items = parseCommunityItems(raw);
    expect(items.length).toBe(1);
    expect(items[0].id).toBe("good");
    expect(items[0].title.fa).toBe("Good");
    expect(items[0].desc).toEqual({ en: "", fa: "" });
    expect(items[0].author).toBe("Community member");
    expect(items[0].tags).toEqual([]);
    expect(items[0].ratings).toEqual([5]);
    expect(items[0].reports).toEqual([{ reason: "ok", at: "2026-01-01" }]);
    expect(parseReportStore(JSON.stringify({
      "__proto__": { reason: "x", at: "y" },
      "ok": { reason: "spam", at: "2026-01-01" },
      "bad": "nope",
      "arr": [],
    }))).toEqual({ ok: { reason: "spam", at: "2026-01-01" } });
  });
});

describe("audit: server boundary hardening", () => {
  test("static paths cannot escape dist and structurally invalid projects get 400", async () => {
    const port = 5010 + Math.floor(Math.random() * 40);
    const server = startServer(port);
    try {
      const base = `http://127.0.0.1:${port}`;
      for (const p of ["/../package.json", "/%2e%2e/package.json", "/..%2fpackage.json", "/%5c..%5cpackage.json", "/%00"]) {
        const r = await fetch(base + p);
        const text = await r.text();
        expect(text).not.toContain('"workspaces"');
        if (p.includes("%2f") || p.includes("%5c") || p.includes("%00")) expect(r.status).toBe(404);
        // Dot-segment forms are normalized by fetch to a safe SPA fallback.
        else expect([200, 404]).toContain(r.status);
      }
      const badProject: any = createProjectIR("p", "Broken", "blank");
      (badProject.tree[0] as any).body = [{ id: "s", kind: "expr", value: null }];
      const res = await fetch(`${base}/api/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project: badProject }),
      });
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("invalid_project");
    } finally {
      server.stop(true);
    }
  });
});

describe("audit: secret scanner", () => {
  test("detects common secrets and ignores placeholders", () => {
    // Built at runtime so the scanner/CI does not flag this test file itself.
    const bad = [
      "OPENAI_API_KEY=" + "sk-proj-" + "abcdefghijklmnopqrstuvwxyz0123456789ABCDEF",
      "token = '" + "123456789:" + "AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw" + "'",
      "ghp_" + "abcdefghijklmnopqrstuvwxyz0123456789",
      "-----BEGIN RSA " + "PRIVATE KEY-----",
      "aws_secret_access_key = " + "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
      'password: "' + "hunter2superlongpassword" + '"',
    ];
    for (const text of bad) expect(scanTextForSecrets(text).length).toBeGreaterThan(0);
    const ok = [
      "EXAMPLE_TOKEN=replace-me",
      "api_key = os.getenv('API_KEY')",
      "token = ''",
      "-----BEGIN .env.example-----",
      "password = \"\"",
    ];
    for (const text of ok) expect(scanTextForSecrets(text)).toEqual([]);
  });

  test("repository source tree has no embedded secrets and no real .env files", () => {
    const findings = scanDirectoryForSecrets(ROOT).map((f) => `${f.file}:${f.line} ${f.kind}`);
    expect(findings).toEqual([]);
  });
});

describe("audit: performance budgets (generous, deterministic)", () => {
  test("codegen for 2,000 statements stays well under budget", () => {
    const p = createProjectIR("p", "Perf", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error();
    const body: any[] = [];
    for (let i = 0; i < 2000; i++) {
      body.push({
        id: "s" + i, kind: "assign",
        targets: [{ id: "t" + i, kind: "name", name: "v" + i }],
        value: { id: "e" + i, kind: "binop", op: "+", left: { id: "a" + i, kind: "const", value: i, ctype: "int" }, right: { id: "b" + i, kind: "const", value: 1, ctype: "int" } },
      });
    }
    f.body = body;
    const t0 = performance.now();
    const code = generateFileCode(f);
    const elapsed = performance.now() - t0;
    expect(code.split("\n").length).toBeGreaterThan(2000);
    expect(elapsed).toBeLessThan(1200);
  });

  test("large tree operations, validation and preview stay within budget", () => {
    let p: ProjectIR = createProjectIR("p", "Big", "blank");
    for (let i = 0; i < 150; i++) {
      const res = addTreeNode(p, null, i % 3 === 0 ? "folder" : "file", "item" + i);
      if (res.ok) p = res.project;
    }
    const file = p.tree.find((n) => n.kind === "file")!;
    if (file.kind === "file") {
      file.body = Array.from({ length: 500 }, (_, i) => ({ id: "st" + i, kind: "pass" as const }));
    }
    const t0 = performance.now();
    const files = exportProjectFiles(p, { includeMeta: true });
    const diags = validateProject(p);
    const preview = exportPreviewEntriesForTest(p);
    const elapsed = performance.now() - t0;
    expect(files.length).toBeGreaterThan(100);
    expect(preview.length).toBeGreaterThan(150);
    expect(Array.isArray(diags)).toBe(true);
    expect(elapsed).toBeLessThan(1200);
  });
});

function exportPreviewEntriesForTest(p: ProjectIR) {
  // local import avoids adding another public binding
  const { exportPreviewEntries } = require("../src/ir");
  return exportPreviewEntries(p.tree);
}
