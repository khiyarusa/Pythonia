import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { instantiateTemplate, listTemplates, TEMPLATES } from "../src/templates";
import { validateProject } from "../src/validator";
import { generateProjectFiles, generateFileCode } from "../src/codegen";
import { generateEnvExample } from "../src/export";
import { PACKAGE_CATALOG } from "../src/packages";
import { createProjectIR, newId, type Expr, type Stmt } from "../src/ir";
import { runProjectOnce, stopAllRuns } from "../src/runner";

afterAll(() => stopAllRuns());

const PACK_IDS = ["web", "data", "bots", "games", "automation", "ai"];

const eName = (name: string): Expr => ({ id: newId("e"), kind: "name", name });
const eStr = (value: string): Expr => ({ id: newId("e"), kind: "const", value, ctype: "str" });
const eAttr = (value: Expr, attr: string): Expr => ({ id: newId("e"), kind: "attribute", value, attr });
const eCall = (func: Expr, args: Expr[] = [], keywords?: Array<{ name: string | null; value: Expr }>): Expr => ({
  id: newId("e"), kind: "call", func, args, ...(keywords?.length ? { keywords } : {}),
});
const stmt = (s: Omit<Stmt, "id">): Stmt => ({ ...(s as any), id: newId("s") });

function packProjectWith(body: Stmt[], deps: string[] = []) {
  const p = createProjectIR("p", "Pack Test", "blank");
  const f = p.tree[0];
  if (f.kind !== "file") throw new Error("expected file");
  f.body = body;
  p.settings.dependencies = deps;
  return { p, f };
}

describe("stage 23 real-world packs: templates", () => {
  test("six pack templates cover web/data/bots/games/automation/ai with EN/FA metadata", () => {
    const packs = listTemplates().filter((t) => t.pack);
    expect(packs.map((t) => t.pack).sort()).toEqual([...PACK_IDS].sort());
    for (const id of PACK_IDS) {
      const matches = packs.filter((t) => t.pack === id);
      expect(matches.length).toBe(1);
      const t = matches[0];
      expect(t.name.en.length).toBeGreaterThan(3);
      expect(/[\u0600-\u06FF]/.test(t.name.fa)).toBe(true);
      expect(/[\u0600-\u06FF]/.test(t.desc.fa)).toBe(true);
      expect(t.tour.length).toBeGreaterThanOrEqual(2);
      expect(t.dependencies.length).toBeGreaterThan(0);
    }
    // Pack dependencies are all in the curated catalog.
    const catalogPips = new Set(PACKAGE_CATALOG.map((p) => p.pip.toLowerCase()));
    for (const t of packs) {
      for (const dep of t.dependencies) {
        const name = dep.split(/[<>=!~\s]/)[0].toLowerCase();
        expect(catalogPips.has(name)).toBe(true);
      }
    }
    const ai = packs.find((t) => t.pack === "ai")!;
    expect(ai.env).toContain("OPENAI_API_KEY");
    const bots = packs.find((t) => t.pack === "bots")!;
    expect(bots.env).toContain("TELEGRAM_BOT_TOKEN");
    expect(bots.env).toContain("DISCORD_BOT_TOKEN");
    expect(ai.category).toBe("ai");
  });

  test("pack templates validate cleanly and expose valid generated imports", () => {
    for (const t of TEMPLATES.filter((x) => x.pack)) {
      const project = instantiateTemplate(t.id)!;
      expect(validateProject(project).filter((d) => d.severity === "error")).toEqual([]);
      const files = generateProjectFiles(project);
      const paths = files.map((f) => f.path);
      expect(paths).toContain("main.py");
      expect(paths.length).toBeGreaterThanOrEqual(2);
      for (const f of files) expect(f.content.length).toBeGreaterThan(0);
      // No embedded keys or token-like values in template source.
      const source = files.map((f) => f.content).join("\n");
      expect(source).not.toMatch(/sk-[A-Za-z0-9]{16,}/);
      expect(source).not.toMatch(/\d{8,10}:[A-Za-z0-9_-]{20,}/);
    }
  });

  test("every pack file compiles under Python 3.12", () => {
    const dir = mkdtempSync(join(tmpdir(), "pythonia-packs-"));
    try {
      let count = 0;
      for (const t of TEMPLATES.filter((x) => x.pack)) {
        const project = instantiateTemplate(t.id)!;
        for (const f of generateProjectFiles(project)) {
          if (!f.path.endsWith(".py")) continue;
          const file = join(dir, f.path.replace(/\//g, "_"));
          writeFileSync(file, f.content, "utf8");
          const res = Bun.spawnSync(["python3", "-m", "py_compile", file], { stdout: "pipe", stderr: "pipe" });
          expect(res.exitCode, `${t.id}/${f.path}: ${res.stderr.toString()}`).toBe(0);
          count++;
        }
      }
      expect(count).toBeGreaterThanOrEqual(12);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("safe demos in pack main.py files run offline with standard library only", async () => {
    const cases: Array<{ id: string; expect: string[] }> = [
      { id: "pack-web-fastapi", expect: ["/ -> Welcome to Pythonia FastAPI pack!", '/health -> {"status": "ok"}', '/secret -> {"error": "not found"}'] },
      { id: "pack-data-pandas", expect: ["Pandas pack demo: total=600, best=200"] },
      { id: "pack-bots-telegram-discord", expect: ["Echo: Hello bots!"] },
      { id: "pack-games-pygame", expect: ["Pygame pack demo: score=9"] },
      { id: "pack-automation-files-http", expect: ["Automation pack demo: notes.txt", "Automation pack demo: report.pdf", "Automation pack demo: data.csv"] },
      { id: "pack-ai-openai", expect: ["[demo] You asked: Say hello"] },
    ];
    for (const c of cases) {
      const project = instantiateTemplate(c.id)!;
      const res = await runProjectOnce(project, { timeoutMs: 5000 });
      expect(res.status).toBe("exited");
      expect(res.exitCode).toBe(0);
      const out = res.chunks.map((x) => x.text).join("");
      for (const line of c.expect) expect(out).toContain(line);
    }
  });

  test("exported .env.example lists only key names and never values", () => {
    for (const id of ["pack-bots-telegram-discord", "pack-ai-openai"]) {
      const project = instantiateTemplate(id)!;
      const files = generateProjectFiles(project);
      expect(files.some((f) => f.path === "main.py")).toBe(true);
      const env = generateEnvExample(project)!;
      expect(env).toContain("# Copy this file to .env");
      expect(env).toContain("Never commit .env");
      for (const key of project.settings.env ?? []) {
        expect(env).toContain(`${key}=replace-me`);
      }
      expect(env).not.toContain("sk-");
    }
    // Files alone (without settings.env) still discover os.getenv keys.
    const { p } = packProjectWith([
      stmt({ kind: "assign", targets: [eName("key")], value: eCall(eAttr(eName("os"), "getenv"), [eStr("MY_SECRET_SETTING")]) }),
    ]);
    const env = generateEnvExample(p)!;
    expect(env).toContain("MY_SECRET_SETTING=replace-me");
    expect(env).not.toContain("real-value");
  });
});

describe("stage 23 real-world packs: codegen auto imports", () => {
  test("pack constructs add the imports they need deterministically", () => {
    const { p, f } = packProjectWith(
      [
        stmt({ kind: "assign", targets: [eName("app")], value: eCall(eName("FastAPI")) }),
        stmt({
          kind: "functiondef",
          name: "home",
          params: [],
          decorators: ['app.get("/")'],
          body: [stmt({ kind: "return", value: eCall(eName("Flask"), [eName("__name__")]) })],
        }),
        stmt({ kind: "assign", targets: [eName("df")], value: eCall(eAttr(eName("pd"), "read_csv"), [eStr("sales.csv")]) }),
        stmt({ kind: "expr", value: eCall(eAttr(eName("plt"), "plot"), [eName("x"), eName("y")]) }),
        stmt({ kind: "expr", value: eCall(eAttr(eName("pygame"), "init")) }),
        stmt({ kind: "assign", targets: [eName("r")], value: eCall(eAttr(eName("requests"), "get"), [eStr("https://example.com")]) }),
        stmt({ kind: "assign", targets: [eName("notes")], value: eCall(eAttr(eCall(eName("Path"), [eStr("notes.txt")]), "read_text")) }),
        stmt({
          kind: "assign",
          targets: [eName("client")],
          value: eCall(eName("OpenAI"), [], [{ name: "api_key", value: eCall(eAttr(eName("os"), "getenv"), [eStr("OPENAI_API_KEY")]) }]),
        }),
      ],
    );
    const code = generateFileCode(f);
    for (const expected of [
      "import pandas as pd",
      "import matplotlib.pyplot as plt",
      "import pygame",
      "import requests",
      "import os",
      "from fastapi import FastAPI",
      "from flask import Flask",
      "from pathlib import Path",
      "from openai import OpenAI",
    ]) {
      expect(code).toContain(expected);
    }
    expect(generateFileCode(f)).toBe(code);
    expect(validateProject(p).filter((d) => d.severity === "error")).toEqual([]);
  });

  test("existing explicit imports are never duplicated", () => {
    const { f } = packProjectWith([
      stmt({ kind: "import", names: [{ module: "os" }] }),
      stmt({ kind: "fromimport", module: "pathlib", names: [{ name: "Path" }] }),
      stmt({ kind: "assign", targets: [eName("key")], value: eCall(eAttr(eName("os"), "getenv"), [eStr("API_KEY")]) }),
      stmt({ kind: "expr", value: eCall(eName("Path"), [eStr("notes.txt")]) }),
    ]);
    const code = generateFileCode(f);
    expect(code.match(/^import os$/gm)?.length).toBe(1);
    expect(code.match(/^from pathlib import Path$/gm)?.length).toBe(1);
  });
});
