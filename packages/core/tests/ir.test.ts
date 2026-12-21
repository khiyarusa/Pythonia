import { describe, expect, test } from "bun:test";
import {
  addTreeNode,
  createProjectIR,
  deleteTreeNode,
  exportPreviewEntries,
  findTreeNode,
  moveTreeNode,
  parseProject,
  renameTreeNode,
  serializeProject,
  starterTree,
} from "../src/ir";
import { isPythonIdentifier, suggestIdentifier, validateNodeName } from "../src/identifiers";

describe("identifier validation", () => {
  test("accepts English and Persian identifiers", () => {
    expect(isPythonIdentifier("main")).toBe(true);
    expect(isPythonIdentifier("my_file_2")).toBe(true);
    expect(isPythonIdentifier("پروژه")).toBe(true);
    expect(isPythonIdentifier("نام_متغیر")).toBe(true);
  });
  test("rejects keywords, spaces, leading digits and punctuation", () => {
    expect(isPythonIdentifier("class")).toBe(false);
    expect(isPythonIdentifier("my file")).toBe(false);
    expect(isPythonIdentifier("2fast")).toBe(false);
    expect(isPythonIdentifier("a-b")).toBe(false);
    expect(isPythonIdentifier("")).toBe(false);
  });
  test("node name validation gives localized-ready codes and suggestions", () => {
    expect(validateNodeName("", "file")).toMatchObject({ ok: false, code: "empty" });
    expect(validateNodeName("for", "file")).toMatchObject({ ok: false, code: "keyword", suggestion: "for_" });
    expect(validateNodeName("main.py", "file")).toMatchObject({ ok: false, code: "has_extension", suggestion: "main" });
    expect(validateNodeName("__init__", "file")).toMatchObject({ ok: false, code: "reserved" });
    expect(validateNodeName("My Folder", "folder")).toMatchObject({ ok: false, code: "not_identifier", suggestion: "My_Folder" });
    expect(validateNodeName("2cool", "file")).toMatchObject({ ok: false, suggestion: "_2cool" });
    expect(validateNodeName("main", "file", ["Main"])).toMatchObject({ ok: false, code: "duplicate" });
  });
  test("Persian names are valid and preserved by suggestion", () => {
    expect(validateNodeName("سلام_دنیا", "file").ok).toBe(true);
    expect(suggestIdentifier("سلام دنیا", "file")).toBe("سلام_دنیا");
  });
});

describe("project tree operations", () => {
  const base = () => createProjectIR("p1", "Demo", "blank", "2026-01-01T00:00:00.000Z");

  test("blank starter has main.py; others have runnable statements", () => {
    expect(starterTree("blank").map((n) => n.name)).toEqual(["main"]);
    expect(starterTree("hello")[0].kind).toBe("file");
    const data = starterTree("data")[0];
    expect(data.kind === "file" && data.body.some((s) => s.kind === "for")).toBe(true);
  });

  test("add folder, package and file nested", () => {
    let p = base();
    let r = addTreeNode(p, null, "folder", "app");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    p = r.project;
    const folderId = r.node!.id;
    r = addTreeNode(p, folderId, "package", "utils");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    p = r.project;
    const pkgId = r.node!.id;
    r = addTreeNode(p, pkgId, "file", "helpers");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    p = r.project;
    expect(findTreeNode(p.tree, r.node!.id)?.name).toBe("helpers");
    const preview = exportPreviewEntries(p.tree);
    expect(preview.map((e) => e.path)).toEqual([
      "main.py",
      "app",
      "app/utils",
      "app/utils/__init__.py",
      "app/utils/helpers.py",
    ]);
  });

  test("rejects duplicate sibling names and invalid additions", () => {
    const p = base();
    expect(addTreeNode(p, null, "file", "main").ok).toBe(false);
    expect(addTreeNode(p, null, "file", "bad name").ok).toBe(false);
    expect(addTreeNode(p, null, "file", "def").ok).toBe(false);
  });

  test("rename validates and updates node", () => {
    const p = base();
    const fileId = p.tree[0].id;
    const bad = renameTreeNode(p, fileId, "class");
    expect(bad.ok).toBe(false);
    const good = renameTreeNode(p, fileId, "app");
    expect(good.ok).toBe(true);
    if (good.ok) expect(good.project.tree[0].name).toBe("app");
  });

  test("delete removes nested node", () => {
    let p = base();
    const folder = addTreeNode(p, null, "folder", "pkg");
    if (!folder.ok) throw new Error("add failed");
    p = folder.project;
    const file = addTreeNode(p, folder.node!.id, "file", "mod");
    if (!file.ok) throw new Error("add failed");
    p = file.project;
    const del = deleteTreeNode(p, folder.node!.id);
    expect(del.ok).toBe(true);
    if (del.ok) expect(del.project.tree.map((n) => n.name)).toEqual(["main"]);
  });

  test("move prevents cycles and duplicate names", () => {
    let p = base();
    const a = addTreeNode(p, null, "folder", "a");
    if (!a.ok) throw new Error();
    p = a.project;
    const b = addTreeNode(p, a.node!.id, "folder", "b");
    if (!b.ok) throw new Error();
    p = b.project;
    // moving a into its child b is rejected
    expect(moveTreeNode(p, a.node!.id, b.node!.id).ok).toBe(false);
    // moving b to root is allowed
    const moved = moveTreeNode(p, b.node!.id, null);
    expect(moved.ok).toBe(true);
    if (moved.ok) expect(moved.project.tree.filter((n) => n.name === "b").length).toBe(1);
  });

  test("serialization round-trips and rejects corrupt IR", () => {
    const p = base();
    const parsed = parseProject(serializeProject(p));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.project.tree[0].name).toBe("main");
    expect(parseProject("{oops").ok).toBe(false);
    const bad = JSON.parse(serializeProject(p));
    bad.schemaVersion = 99;
    expect(parseProject(JSON.stringify(bad)).ok).toBe(false);
  });
});
