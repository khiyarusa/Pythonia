import { describe, expect, test } from "bun:test";
import {
  createProjectIR,
  newFile,
  newFolder,
  type FromImportStmt,
  type FunctionDefStmt,
  type ImportStmt,
  type ProjectIR,
} from "../src/ir";
import { applyFix, summarizeDiagnostics, validateProject } from "../src/validator";
import { diagnosticText, fixLabel } from "../src/diagnostics-i18n";

const imp = (module: string): ImportStmt => ({ id: "imp_" + Math.random().toString(36).slice(2), kind: "import", names: [{ module }] });
const fromImp = (module: string, names: string[], level = 0): FromImportStmt => ({
  id: "fimp_" + Math.random().toString(36).slice(2),
  kind: "fromimport",
  module,
  names: names.map((name) => ({ name })),
  level,
});
const fn = (name: string, body: any[] = [], params: any[] = []): FunctionDefStmt => ({
  id: "fn_" + Math.random().toString(36).slice(2),
  kind: "functiondef",
  name,
  params,
  body: body.length ? body : [{ id: "p_" + Math.random().toString(36).slice(2), kind: "pass" }],
});

describe("validator: clean projects", () => {
  test("all starters validate with zero diagnostics", () => {
    for (const starter of ["blank", "hello", "greeter", "data"]) {
      expect(validateProject(createProjectIR("p", "Demo", starter))).toEqual([]);
    }
  });
  test("valid internal and relative imports pass", () => {
    const p = createProjectIR("p", "Demo", "blank");
    p.tree = [];
    const app = newFolder("app", "package");
    const util = newFile("util", [fn("helper")]);
    const main = newFile("main", [fromImp("util", ["helper"], 1)]);
    app.children.push(util, main);
    p.tree.push(app);
    expect(validateProject(p)).toEqual([]);
  });
});

describe("validator: names and definitions", () => {
  test("invalid file name has a rename fix that resolves it", () => {
    const p = createProjectIR("p", "Demo", "blank");
    p.tree[0].name = "2bad";
    const diags = validateProject(p);
    const d = diags.find((x) => x.code === "invalid-name")!;
    expect(d).toBeTruthy();
    expect(d.severity).toBe("error");
    expect(d.fix?.kind).toBe("rename-node");
    const fixed = applyFix(p, d);
    expect(fixed.ok).toBe(true);
    if (fixed.ok) expect(validateProject(fixed.project)).toEqual([]);
  });
  test("duplicate sibling names are errors and fixed uniquely", () => {
    const p = createProjectIR("p", "Demo", "blank");
    p.tree.push(newFile("main"));
    const diags = validateProject(p);
    const d = diags.find((x) => x.code === "duplicate-name")!;
    expect(d).toBeTruthy();
    expect(d.fix?.value).not.toBe("main");
    const fixed = applyFix(p, d);
    if (fixed.ok) expect(validateProject(fixed.project)).toEqual([]);
    else throw new Error("fix failed");
  });
  test("keyword-named node gives a keyword diagnostic", () => {
    const p = createProjectIR("p", "Demo", "blank");
    p.tree[0].name = "class";
    const diags = validateProject(p);
    expect(diags.some((d) => d.code === "keyword-name")).toBe(true);
    const d = diags.find((x) => x.code === "keyword-name")!;
    const fixed = applyFix(p, d);
    if (fixed.ok) expect(validateProject(fixed.project)).toEqual([]);
  });
  test("reserved __init__ node is rejected without auto-rename", () => {
    const p = createProjectIR("p", "Demo", "blank");
    p.tree[0].name = "__init__";
    const diags = validateProject(p);
    const d = diags.find((x) => x.code === "reserved-name");
    expect(d).toBeTruthy();
    expect(d!.fix).toBeUndefined();
  });
  test("keyword and duplicate definitions plus duplicate params have fixes", () => {
    const p = createProjectIR("p", "Demo", "blank");
    p.tree[0].kind === "file" && p.tree[0].body.push(
      fn("class"),
      fn("twice"),
      fn("twice", [], [{ name: "x" }, { name: "x" }]),
    );
    const diags = validateProject(p);
    const kw = diags.find((d) => d.code === "keyword-name")!;
    const dupDef = diags.find((d) => d.code === "duplicate-definition")!;
    const dupParam = diags.find((d) => d.code === "duplicate-parameter")!;
    expect(kw && dupDef && dupParam).toBeTruthy();
    for (const d of [kw, dupDef, dupParam]) {
      const fixed = applyFix(p, d);
      expect(fixed.ok).toBe(true);
    }
    // apply all three in sequence
    let cur = p;
    for (const code of ["keyword-name", "duplicate-definition", "duplicate-parameter"]) {
      const d = validateProject(cur).find((x) => x.code === code)!;
      const fixed = applyFix(cur, d);
      if (!fixed.ok) throw new Error("fix failed " + code);
      cur = fixed.project;
    }
    expect(validateProject(cur)).toEqual([]);
  });
});

describe("validator: imports and cycles", () => {
  test("missing internal module is an error with remove fix", () => {
    const p = createProjectIR("p", "Demo", "blank");
    p.tree.unshift(newFolder("app", "package"));
    const f = p.tree[1];
    if (f.kind !== "file") throw new Error();
    f.body.push(imp("app.nope"));
    const diags = validateProject(p);
    const d = diags.find((x) => x.code === "missing-module")!;
    expect(d).toBeTruthy();
    expect(d.params?.module).toBe("app.nope");
    const fixed = applyFix(p, d);
    if (fixed.ok) expect(validateProject(fixed.project)).toEqual([]);
  });
  test("external imports are ignored", () => {
    const p = createProjectIR("p", "Demo", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error();
    f.body.push(imp("os"), imp("requests"), fromImp("typing", ["List"]), fromImp("__future__", ["annotations"]));
    expect(validateProject(p)).toEqual([]);
  });
  test("relative import above project root is an error", () => {
    const p = createProjectIR("p", "Demo", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error();
    f.body.push(fromImp("x", ["y"], 2));
    const diags = validateProject(p);
    expect(diags.some((d) => d.code === "invalid-relative-import")).toBe(true);
  });
  test("missing symbol is a warning with remove fix", () => {
    const p = createProjectIR("p", "Demo", "blank");
    const a = newFile("a", [fn("foo")]);
    const b = newFile("b", [fromImp("a", ["bar"])]);
    p.tree = [a, b];
    const diags = validateProject(p);
    const d = diags.find((x) => x.code === "missing-symbol")!;
    expect(d).toBeTruthy();
    expect(d.severity).toBe("warning");
    expect(d.params).toMatchObject({ module: "a", name: "bar" });
    const fixed = applyFix(p, d);
    if (fixed.ok) expect(validateProject(fixed.project)).toEqual([]);
  });
  test("circular absolute imports are detected and fixed", () => {
    const p = createProjectIR("p", "Demo", "blank");
    const a = newFile("a", [imp("b")]);
    const b = newFile("b", [imp("a")]);
    p.tree = [a, b];
    const diags = validateProject(p);
    const cycles = diags.filter((d) => d.code === "circular-import");
    expect(cycles.length).toBe(1);
    expect(cycles[0].severity).toBe("error");
    expect(cycles[0].params?.path).toContain("a.py");
    expect(cycles[0].params?.path).toContain("b.py");
    expect(cycles[0].fix?.kind).toBe("remove-import");
    const fixed = applyFix(p, cycles[0]);
    if (fixed.ok) {
      const after = validateProject(fixed.project);
      expect(after.some((d) => d.code === "circular-import")).toBe(false);
    } else throw new Error("cycle fix failed");
  });
  test("circular relative imports across packages are detected", () => {
    const p = createProjectIR("p", "Demo", "blank");
    p.tree = [];
    const pkg = newFolder("pkg", "package");
    const one = newFile("one", [fromImp("two", ["b"], 1)]);
    const two = newFile("two", [fn("b"), fromImp("one", ["a"], 1)]);
    one.body.unshift(fn("a"));
    pkg.children.push(one, two);
    p.tree.push(pkg);
    const diags = validateProject(p);
    expect(diags.some((d) => d.code === "circular-import")).toBe(true);
  });
});

describe("validator: entry, schema, localization, ordering", () => {
  test("missing entry file is an error with set-entry fix", () => {
    const p = createProjectIR("p", "Demo", "blank");
    p.settings.entry = "ghost.py";
    const diags = validateProject(p);
    const d = diags.find((x) => x.code === "missing-entry")!;
    expect(d).toBeTruthy();
    expect(d.fix?.kind).toBe("set-entry");
    const fixed = applyFix(p, d);
    if (fixed.ok) {
      expect(fixed.project.settings.entry).toBe("main.py");
      expect(validateProject(fixed.project)).toEqual([]);
    }
  });
  test("empty tree warns about no files", () => {
    const p = createProjectIR("p", "Demo", "blank");
    p.tree = [];
    const diags = validateProject(p);
    expect(diags.some((d) => d.code === "no-files" && d.severity === "warning")).toBe(true);
  });
  test("unsupported schema is rejected clearly", () => {
    const p = createProjectIR("p", "Demo", "blank") as any;
    p.schemaVersion = 7;
    const diags = validateProject(p);
    expect(diags.length).toBe(1);
    expect(diags[0].code).toBe("unsupported-schema");
  });
  test("errors sort before warnings and diagnostics are deterministic", () => {
    const p = createProjectIR("p", "Demo", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error();
    f.body.push(fromImp("x", ["y"], 5), fn("twice"), fn("twice"));
    const a = validateProject(p);
    const b = validateProject(p);
    expect(a.map((d) => d.code)).toEqual(b.map((d) => d.code));
    const firstWarning = a.findIndex((d) => d.severity === "warning");
    const lastError = a.map((d) => d.severity).lastIndexOf("error");
    expect(lastError < firstWarning).toBe(true);
    expect(summarizeDiagnostics(a).errors).toBeGreaterThan(0);
  });
  test("every diagnostic code has friendly EN and FA text and fix labels", () => {
    const p = createProjectIR("p", "Demo", "blank");
    const f = p.tree[0];
    if (f.kind !== "file") throw new Error();
    f.body.push(fromImp("x", ["y"], 5), fn("class"), fn("twice"), fn("twice", [], [{ name: "x" }, { name: "x" }]), imp("app.nope"));
    p.tree.push(newFolder("app", "folder"));
    p.settings.entry = "ghost.py";
    const diags = validateProject(p);
    const codes = new Set(diags.map((d) => d.code));
    for (const code of ["invalid-relative-import", "keyword-name", "duplicate-definition", "duplicate-parameter", "missing-module", "missing-entry"]) {
      expect(codes.has(code)).toBe(true);
    }
    for (const d of diags) {
      const en = diagnosticText(d, "en");
      const fa = diagnosticText(d, "fa");
      expect(en.title.length).toBeGreaterThan(3);
      expect(en.detail.length).toBeGreaterThan(10);
      expect(fa.title.length).toBeGreaterThan(3);
      expect(/[\u0600-\u06FF]/.test(fa.title)).toBe(true);
      if (d.fix) {
        expect(fixLabel(d, "en")!.length).toBeGreaterThan(2);
        expect(/[\u0600-\u06FF]/.test(fixLabel(d, "fa")!)).toBe(true);
      }
    }
  });
});
