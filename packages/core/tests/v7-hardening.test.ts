import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createProjectIR, isValidProjectIR, newFile, parseProject, serializeProject, type ProjectIR } from "../src/ir";
import { applyFix, validateProject } from "../src/validator";
import { diagnosticText, fixLabel } from "../src/diagnostics-i18n";
import { fingerprint, latestRecovery, parseJournal, recordJournal, recoverProject } from "../src/autosave";
import { DEFAULT_V7_PREFS, RAIL_PANEL_IDS, migratePrefs, serializeV7Prefs, solveShell, type V7Preferences } from "../src/layout";
import { generateFileCode } from "../src/codegen";
import { relativeToSandbox } from "../src/friendly-errors";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const SEEDS = { autosave: "0x80a17", fuzz: "0x80f022", prefs: "0x80f033" };
console.log("stage80 property seeds:", JSON.stringify(SEEDS));

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const corpus = JSON.parse(read("packages/core/tests/fixtures/v7-hardening-corpus.json"));

describe("stage 80 — property fuzz, autosave kill-point recovery, fix-it honesty, migration, contracts", () => {
  test("corrupt project/prefs/journal corpus never throws and degrades safely", () => {
    for (const raw of corpus.corruptProject as string[]) {
      const parsed = parseProject(raw);
      expect(typeof parsed.ok).toBe("boolean");
      if (!parsed.ok) expect(isValidProjectIR(null)).toBe(false);
    }
    expect(isValidProjectIR(JSON.parse(JSON.stringify(createProjectIR("c", "C", "blank"))))).toBe(true);
    for (const raw of corpus.prefs as unknown[]) {
      const m = migratePrefs(raw);
      expect(m.version).toBe(7);
      for (const id of RAIL_PANEL_IDS) {
        expect(Number.isFinite(m.panelWidths[id])).toBe(true);
        expect(m.panelWidths[id]).toBeGreaterThanOrEqual(240);
        expect(m.panelWidths[id]).toBeLessThanOrEqual(720);
      }
      expect(migratePrefs(m)).toEqual(m);
      expect(migratePrefs(serializeV7Prefs(m))).toEqual(m);
    }
    for (const raw of corpus.journal as unknown[]) {
      expect(Array.isArray(parseJournal(raw as any))).toBe(true);
      expect(latestRecovery(raw as any)).toBeNull();
      const rec = recoverProject("{broken", raw as any);
      expect(rec.recovered).toBe(false);
    }
  });

  test("autosave kill-point recovery property: 200 corrupt/truncated/tampered journals (seed 0x80a17)", () => {
    const seed = 0x80a17;
    const rng = mulberry32(seed);
    const names = ["Demo", "پروژهٔ من", "🚀 App", "Ünïcode 名前"];
    for (let i = 0; i < 200; i++) {
      const project = createProjectIR(`p${i}`, names[Math.floor(rng() * names.length)], "blank");
      const file = project.tree[0];
      if (file.kind !== "file") throw new Error("blank starter must have a file");
      file.body = Array.from({ length: 1 + Math.floor(rng() * 6) }, (_, j) => ({
        id: `s${i}_${j}`,
        kind: "expr" as const,
        value: { id: `e${i}_${j}`, kind: "call" as const, func: { id: `f${i}_${j}`, kind: "name" as const, name: "print" }, args: [{ id: `a${i}_${j}`, kind: "const" as const, value: `line ${j}`, ctype: "str" as const }] },
      }));
      let journal = recordJournal(null, project, "2026-01-01T00:00:00.000Z");
      // Add a second snapshot, occasionally tamper it.
      const prev = JSON.stringify(project);
      const v2 = { ...project, name: project.name + " v2" };
      journal = recordJournal(journal, v2, "2026-01-01T00:00:01.000Z");
      const entries = parseJournal(journal);
      expect(entries.length).toBe(2);
      expect(entries[0].fingerprint).toBe(fingerprint(serializeProject(v2)));
      if (rng() < 0.4) {
        // Truncate or corrupt the journal at a random byte / JSON break point.
        const cut = Math.floor(rng() * journal.length);
        journal = journal.slice(0, cut);
      } else if (rng() < 0.4) {
        const parsed = JSON.parse(journal) as any[];
        parsed[0].raw = parsed[0].raw.replace("print", "prinX");
        journal = JSON.stringify(parsed);
      }
      let main: string | null;
      const kind = Math.floor(rng() * 4);
      if (kind === 0) main = null;
      else if (kind === 1) main = "{broken";
      else if (kind === 2) main = prev.slice(0, Math.floor(prev.length / 2));
      else main = prev;
      try {
        const rec = recoverProject(main, journal);
        expect(rec.project === null || isValidProjectIR(rec.project)).toBe(true);
        if (kind === 3) {
          expect(rec.recovered).toBe(false);
          expect(rec.project?.name).toBe(project.name);
        } else if (rec.project) {
          expect(rec.recovered).toBe(true);
          if (Array.isArray(journal)) throw new Error("unreachable");
          // newest fingerprint-valid entry is either v2 (intact) or the first if tampered
          expect([v2.name, project.name]).toContain(rec.project.name);
        }
      } catch (err) {
        throw new Error(`seed=${seed} case=${i} kind=${kind} main=${JSON.stringify(main)?.slice(0, 80)}: ${String(err)}`);
      }
    }
  });

  test("random corrupt inputs to parse/validate/fixes never panic; every offered fix applies and stays valid (seed 0x80f022)", () => {
    const seed = 0x80f022;
    const rng = mulberry32(seed);
    const chars = ["a", " ", "\"", "{", "}", "[", "]", "۰", "پ", "🚀", "\u0000", "\u200c", "\n", "/", "<", "class", "def", "import", "main"];
    for (let i = 0; i < 200; i++) {
      const raw = Array.from({ length: Math.floor(rng() * 80) }, () => chars[Math.floor(rng() * chars.length)]).join("");
      const parsed = parseProject(raw);
      expect(typeof parsed.ok).toBe("boolean");
      expect(isValidProjectIR(raw)).toBe(false);
      // validation on structurally valid but semantically broken projects
      const p = createProjectIR(`fz${i}`, raw.slice(0, 20) || "Fuzz", "blank");
      const badNames = ["class", "def", "123bad", "with space", "__init__", "main", "dup"];
      const tree = p.tree[0];
      if (tree.kind === "file") {
        if (rng() < 0.5) tree.name = badNames[Math.floor(rng() * badNames.length)];
        if (rng() < 0.4) p.tree.push(newFile(badNames[Math.floor(rng() * badNames.length)]));
        if (rng() < 0.4) tree.body.push({ id: `imp${i}`, kind: "import", names: [{ module: rng() < 0.5 ? "missing_mod" : "helper" }] });
        if (rng() < 0.3) p.settings = { ...p.settings, entry: "missing" };
      }
      const diags = validateProject(p);
      for (const d of diags) {
        const beforeCount = diags.filter((x) => x.code === d.code && x.path === d.path).length;
        const en = diagnosticText(d, "en");
        const fa = diagnosticText(d, "fa");
        expect(en.title.length).toBeGreaterThan(0);
        expect(fa.title.length).toBeGreaterThan(0);
        if (d.fix) {
          expect(fixLabel(d, "en")?.length || 0).toBeGreaterThan(0);
          expect(fixLabel(d, "fa")?.length || 0).toBeGreaterThan(0);
          const fixed = applyFix(p, d);
          expect(fixed.ok).toBe(true);
          if (fixed.ok) {
            expect(isValidProjectIR(fixed.project)).toBe(true);
            expect(() => validateProject(fixed.project)).not.toThrow();
            const afterCount = validateProject(fixed.project).filter((x) => x.code === d.code && x.path === d.path).length;
            expect(afterCount).toBeLessThan(beforeCount);
          }
        }
      }
    }
  });

  test("explicit fix-it honesty cases: every fix clears its diagnostic in EN/FA", () => {
    const cases: Array<{ name: string; make: () => ProjectIR; code: string }> = [
      { name: "duplicate name", make: () => { const p = createProjectIR("fx1", "Fx", "blank"); p.tree.push(newFile("main")); return p; }, code: "duplicate-name" },
      { name: "keyword name", make: () => { const p = createProjectIR("fx2", "Fx", "blank"); p.tree[0].name = "class"; return p; }, code: "keyword-name" },
      { name: "missing entry", make: () => { const p = createProjectIR("fx3", "Fx", "blank"); p.settings = { ...p.settings, entry: "gone" }; return p; }, code: "missing-entry" },
      { name: "circular import", make: () => {
        const p = createProjectIR("fx4", "Fx", "blank");
        const main = p.tree[0]; if (main.kind !== "file") throw new Error("file");
        main.body = [{ id: "i1", kind: "import", names: [{ module: "helper" }] }];
        const helper = newFile("helper", [{ id: "i2", kind: "import", names: [{ module: "main" }] }]);
        p.tree.push(helper);
        return p;
      }, code: "circular-import" },
      { name: "missing module", make: () => { const p = createProjectIR("fx5", "Fx", "blank"); const f = p.tree[0]; if (f.kind === "file") f.body = [{ id: "i", kind: "fromimport", module: "nope", names: [{ name: "x" }], level: 1 }]; return p; }, code: "missing-module" },
    ];
    for (const c of cases) {
      const p = c.make();
      const d = validateProject(p).find((x) => x.code === c.code);
      expect(d).toBeTruthy();
      expect(d!.fix).toBeTruthy();
      const fixed = applyFix(p, d!);
      expect(fixed.ok).toBe(true);
      if (fixed.ok) {
        const after = validateProject(fixed.project);
        expect(after.some((x) => x.code === c.code)).toBe(false);
      }
    }
  });

  test("prefs fuzz property 1,000 shapes (seed 0x80f033) + shell gates still hold at all four viewports", () => {
    const seed = 0x80f033;
    const rng = mulberry32(seed);
    const vals = [null, undefined, true, false, 0, -1, 1e12, NaN, Infinity, "fa", "dark", "reduced", "code", "{bad", "پروژه", "🚀", [], [1, 2], { x: 1 }];
    for (let i = 0; i < 1000; i++) {
      const obj: Record<string, unknown> = {};
      for (const k of ["version", "drawerWidth", "drawer", "fullscreen", "panelWidths", "openPanel", "language", "theme", "motion", "junk"]) {
        if (rng() < 0.6) obj[k] = vals[Math.floor(rng() * vals.length)];
      }
      let m: V7Preferences;
      try {
        m = migratePrefs(obj);
        expect(m.version).toBe(7);
        expect(migratePrefs(m)).toEqual(m);
        for (const id of RAIL_PANEL_IDS) {
          expect(m.panelWidths[id]).toBeGreaterThanOrEqual(240);
          expect(m.panelWidths[id]).toBeLessThanOrEqual(720);
        }
      } catch (err) {
        throw new Error(`seed=${seed} case=${i} raw=${JSON.stringify(obj)}: ${String(err)}`);
      }
    }
    for (const [w, h] of [[1920, 1080], [1366, 768], [1024, 640], [390, 844]]) {
      const s = solveShell({ width: w, height: h }, DEFAULT_V7_PREFS);
      expect(s.gate.met).toBe(true);
    }
  });

  test("v6 projects/prefs migrate in meaning; conformance round-trip corpus unchanged; migration doc present", () => {
    // v6 Project IR schemaVersion 1 has no v7-only fields: parse/validate/export unchanged.
    const old = { schemaVersion: 1, id: "v6proj", name: "V6 Project", tree: [{ id: "f1", kind: "file", name: "main", body: [{ id: "s1", kind: "expr", value: { id: "e1", kind: "call", func: { id: "n1", kind: "name", name: "print" }, args: [{ id: "c1", kind: "const", value: "Hello v6", ctype: "str" }] } }] }], settings: { pythonVersion: "3.12" }, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" };
    const parsed = parseProject(JSON.stringify(old));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error("old project rejected");
    expect(validateProject(parsed.project)).toEqual([]);
    expect(generateFileCode(parsed.project.tree[0] as any)).toBe(generateFileCode(JSON.parse(JSON.stringify(old)).tree[0]));
    // v6 prefs (drawerWidth/drawer/fullscreen) map to v7 panelWidths/openPanel/fullscreen.
    const migrated = migratePrefs({ version: 6, drawerWidth: 420, drawer: "code", fullscreen: true, language: "fa", theme: "dark", motion: "reduced" });
    expect(migrated.version).toBe(7);
    expect(migrated.panelWidths.code).toBe(420);
    expect(migrated.openPanel).toBe("code");
    expect(migrated.fullscreen).toBe(true);
    expect(migrated.language).toBe("fa");
    expect(migrated.theme).toBe("dark");
    expect(migrated.motion).toBe("reduced");
    const doc = read("docs/migration-6.0-to-7.0.md");
    const lowDoc = doc.toLowerCase();
    for (const s of ["6.0", "7.0", "schemaversion", "localstorage", "rollback"]) expect(lowDoc).toContain(s);
    const conformance = read("packages/core/tests/conformance500.test.ts");
    expect(conformance).toContain("500");
    expect(conformance).toContain("AST-identical");
  });

  test("contracts are grep-able next to every touched v7 core module + CI runs hardening gates", () => {
    for (const f of ["layout.ts", "panels.ts", "text.ts", "tips.ts", "autosave.ts", "motion-budget.ts", "performance.ts", "clarity.ts"]) {
      const src = read("packages/core/src/" + f);
      expect(src).toContain("requires:");
      expect(src).toContain("ensures:");
    }
    const search = read("apps/desktop/src/blockly/search.ts");
    expect(search).toContain("requires:");
    expect(search).toContain("ensures:");
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["audit:v7-hardening"]).toContain("scripts/shots-stage80.ts");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("audit:v7-hardening");
    // macOS tmpdir /var vs Python canonical /private/var traceback paths.
    expect(relativeToSandbox("/private/var/folders/x/pythonia-run-a/main.py", "/var/folders/x/pythonia-run-a")).toBe("main.py");
    expect(relativeToSandbox("/var/folders/x/pythonia-run-a/main.py", "/private/var/folders/x/pythonia-run-a")).toBe("main.py");
    expect(relativeToSandbox("/usr/lib/python3/os.py", "/var/folders/x/pythonia-run-a")).toBeNull();
  });
});
