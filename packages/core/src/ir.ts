// Versioned Project IR — the single source of truth.
// Exported Python mirrors this tree exactly: folders, files and names.

import { validateNodeName, type NodeKind } from "./identifiers";
export type { NodeKind } from "./identifiers";

export const IR_SCHEMA_VERSION = 1;

export interface SourcePos {
  line: number;
  col: number;
  endLine?: number;
  endCol?: number;
}

export interface NodeBase {
  id: string;
  pos?: SourcePos;
}

// ---------- Expressions ----------
export type BinOp =
  | "+" | "-" | "*" | "/" | "//" | "%" | "**" | "@"
  | "==" | "!=" | "<" | "<=" | ">" | ">="
  | "&" | "|" | "^" | "<<" | ">>";

export interface ConstExpr extends NodeBase { kind: "const"; value: string | number | boolean | null; ctype?: "str" | "int" | "float" | "bool" | "none"; }
export interface NameExpr extends NodeBase { kind: "name"; name: string; }
export interface BinOpExpr extends NodeBase { kind: "binop"; op: BinOp; left: Expr; right: Expr; }
export interface UnaryOpExpr extends NodeBase { kind: "unaryop"; op: "+" | "-" | "~" | "not"; operand: Expr; }
export interface BoolOpExpr extends NodeBase { kind: "boolop"; op: "and" | "or"; values: Expr[]; }
export interface CompareExpr extends NodeBase { kind: "compare"; left: Expr; ops: Array<"==" | "!=" | "<" | "<=" | ">" | ">=" | "in" | "not in" | "is" | "is not">; comparators: Expr[]; }
export interface CallExpr extends NodeBase { kind: "call"; func: Expr; args: Expr[]; keywords?: Array<{ name: string | null; value: Expr }>; }
export interface AttributeExpr extends NodeBase { kind: "attribute"; value: Expr; attr: string; }
export interface SubscriptExpr extends NodeBase { kind: "subscript"; value: Expr; index: Expr; }
export interface SliceExpr extends NodeBase { kind: "slice"; lower?: Expr; upper?: Expr; step?: Expr; }
export interface ListExpr extends NodeBase { kind: "list"; elts: Expr[]; }
export interface TupleExpr extends NodeBase { kind: "tuple"; elts: Expr[]; }
export interface SetExpr extends NodeBase { kind: "set"; elts: Expr[]; }
export interface DictExpr extends NodeBase { kind: "dict"; keys: Array<Expr | null>; values: Expr[]; }
export interface IfExpExpr extends NodeBase { kind: "ifexp"; test: Expr; body: Expr; orelse: Expr; }
export interface LambdaExpr extends NodeBase { kind: "lambda"; params: Param[]; body: Expr; }
export type FStringPart = { text: string } | { expr: Expr; conversion?: "r" | "s" | "a"; format?: string };
export interface JoinedStrExpr extends NodeBase { kind: "joinedstr"; parts: FStringPart[]; }
export interface CompExpr extends NodeBase {
  kind: "listcomp" | "setcomp" | "genexp" | "dictcomp";
  elt: Expr; // for dictcomp this is the value
  key?: Expr; // dictcomp key
  generators: Array<{ target: Expr; iter: Expr; ifs: Expr[]; isAsync?: boolean }>;
}
export interface AwaitExpr extends NodeBase { kind: "await"; value: Expr; }
export interface YieldExpr extends NodeBase { kind: "yield"; value?: Expr; }
export interface YieldFromExpr extends NodeBase { kind: "yieldfrom"; value: Expr; }
export interface NamedExpr extends NodeBase { kind: "namedexpr"; target: NameExpr; value: Expr; }
export interface StarredExpr extends NodeBase { kind: "starred"; value: Expr; }
export interface RawExpr extends NodeBase { kind: "rawexpr"; code: string; }

export type Expr =
  | ConstExpr | NameExpr | BinOpExpr | UnaryOpExpr | BoolOpExpr | CompareExpr | CallExpr
  | AttributeExpr | SubscriptExpr | SliceExpr | ListExpr | TupleExpr | SetExpr | DictExpr
  | IfExpExpr | LambdaExpr | JoinedStrExpr | CompExpr | AwaitExpr | YieldExpr | YieldFromExpr
  | NamedExpr | StarredExpr | RawExpr;

// ---------- Statements ----------
export interface RawStmt extends NodeBase { kind: "raw"; code: string; label?: string; }
export interface ExprStmt extends NodeBase { kind: "expr"; value: Expr; }
export interface AssignStmt extends NodeBase { kind: "assign"; targets: Expr[]; value?: Expr; type?: string; }
export interface AugAssignStmt extends NodeBase { kind: "augassign"; target: Expr; op: "+" | "-" | "*" | "/" | "//" | "%" | "**" | "&" | "|" | "^" | ">>" | "<<"; value: Expr; }
export interface ReturnStmt extends NodeBase { kind: "return"; value?: Expr; }
export interface PassStmt extends NodeBase { kind: "pass"; }
export interface BreakStmt extends NodeBase { kind: "break"; }
export interface ContinueStmt extends NodeBase { kind: "continue"; }
export interface IfStmt extends NodeBase { kind: "if"; test: Expr; body: Stmt[]; orelse?: Stmt[]; }
export interface ForStmt extends NodeBase { kind: "for"; target: Expr; iter: Expr; body: Stmt[]; orelse?: Stmt[]; isAsync?: boolean; }
export interface Param { name: string; type?: string; default?: Expr; kind?: "normal" | "posonly" | "kwonly" | "vararg" | "kwarg"; }
export interface FunctionDefStmt extends NodeBase {
  kind: "functiondef"; name: string; params: Param[]; returns?: string;
  decorators?: string[]; isAsync?: boolean; doc?: string; body: Stmt[];
}
export interface ClassDefStmt extends NodeBase {
  kind: "classdef"; name: string; bases?: string[];
  keywords?: Array<{ name: string | null; value: Expr }>;
  decorators?: string[]; doc?: string; body: Stmt[];
}
export interface ExceptHandler { type?: string; name?: string; body: Stmt[]; }
export interface TryStmt extends NodeBase { kind: "try"; body: Stmt[]; handlers: ExceptHandler[]; orelse?: Stmt[]; finalbody?: Stmt[]; }
export interface RaiseStmt extends NodeBase { kind: "raise"; exc?: Expr; cause?: Expr; }
export interface AssertStmt extends NodeBase { kind: "assert"; test: Expr; msg?: Expr; }
export interface ImportStmt extends NodeBase { kind: "import"; names: Array<{ module: string; alias?: string }>; }
export interface FromImportStmt extends NodeBase { kind: "fromimport"; module: string; names: Array<{ name: string; alias?: string }>; level?: number; }
export interface WithStmt extends NodeBase { kind: "with"; items: Array<{ context: Expr; target?: Expr }>; body: Stmt[]; isAsync?: boolean; }
export interface DeleteStmt extends NodeBase { kind: "delete"; targets: Expr[]; }
export interface GlobalStmt extends NodeBase { kind: "global"; names: string[]; }
export interface NonlocalStmt extends NodeBase { kind: "nonlocal"; names: string[]; }
export interface WhileStmt extends NodeBase { kind: "while"; test: Expr; body: Stmt[]; orelse?: Stmt[]; }
export interface MatchCase { id?: string; pattern: string; guard?: Expr; body: Stmt[]; }
export interface MatchStmt extends NodeBase { kind: "match"; subject: Expr; cases: MatchCase[]; }

export type Stmt =
  | RawStmt | ExprStmt | AssignStmt | AugAssignStmt | ReturnStmt | PassStmt | BreakStmt
  | ContinueStmt | IfStmt | ForStmt | WhileStmt | FunctionDefStmt | ClassDefStmt | TryStmt
  | RaiseStmt | AssertStmt | ImportStmt | FromImportStmt | WithStmt | DeleteStmt
  | GlobalStmt | NonlocalStmt | MatchStmt;

// ---------- Project tree ----------
export interface FolderNode extends NodeBase {
  kind: "folder" | "package";
  name: string;
  children: TreeNode[];
  /** Optional statements for a package's __init__.py (preserved on import). */
  initBody?: Stmt[];
}
export interface FileNode extends NodeBase {
  kind: "file";
  name: string;
  body: Stmt[];
}
export type TreeNode = FolderNode | FileNode;

export interface ProjectIR {
  schemaVersion: typeof IR_SCHEMA_VERSION;
  id: string;
  name: string;
  description?: string;
  tree: TreeNode[];
  settings: { pythonVersion?: string; entry?: string; dependencies?: string[]; env?: string[] };
  createdAt: string;
  updatedAt: string;
}

// ---------- ID helpers ----------
let counter = 0;
export function newId(prefix = "n"): string {
  counter += 1;
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}_${rnd}`;
}

// ---------- Factories ----------
export function constStr(value: string): ConstExpr { return { id: newId("e"), kind: "const", value, ctype: "str" }; }
export function constInt(value: number): ConstExpr { return { id: newId("e"), kind: "const", value, ctype: "int" }; }
export function nameExpr(name: string): NameExpr { return { id: newId("e"), kind: "name", name }; }
export function callExpr(func: string | Expr, args: Expr[] = []): CallExpr {
  return { id: newId("e"), kind: "call", func: typeof func === "string" ? nameExpr(func) : func, args };
}
export function joinedStr(parts: FStringPart[]): JoinedStrExpr { return { id: newId("e"), kind: "joinedstr", parts }; }

export function newFolder(name: string, kind: "folder" | "package" = "folder"): FolderNode {
  return { id: newId(kind === "package" ? "pkg" : "dir"), kind, name, children: [] };
}
export function newFile(name: string, body: Stmt[] = []): FileNode {
  return { id: newId("file"), kind: "file", name, body };
}

export function createProjectIR(id: string, name: string, starter = "blank", now = new Date().toISOString()): ProjectIR {
  const project: ProjectIR = {
    schemaVersion: IR_SCHEMA_VERSION,
    id,
    name,
    tree: starterTree(starter),
    settings: { pythonVersion: "3.12" },
    createdAt: now,
    updatedAt: now,
  };
  return project;
}

export function starterTree(starter: string): TreeNode[] {
  switch (starter) {
    case "hello":
      return [
        newFile("main", [
          {
            id: newId("s"),
            kind: "expr",
            value: callExpr("print", [constStr("Hello, world!")]),
          },
        ]),
      ];
    case "greeter":
      return [
        newFile("main", [
          {
            id: newId("s"),
            kind: "assign",
            targets: [nameExpr("name")],
            value: callExpr("input", [constStr("What's your name? ")]),
          },
          {
            id: newId("s"),
            kind: "expr",
            value: callExpr("print", [
              joinedStr([{ text: "Hello, " }, { expr: nameExpr("name") }, { text: "! Nice to meet you." }]),
            ]),
          },
        ]),
      ];
    case "data":
      return [
        newFile("main", [
          {
            id: newId("s"),
            kind: "assign",
            targets: [nameExpr("numbers")],
            value: { id: newId("e"), kind: "list", elts: [constInt(3), constInt(1), constInt(4), constInt(1), constInt(5)] },
          },
          { id: newId("s"), kind: "assign", targets: [nameExpr("total")], value: constInt(0) },
          {
            id: newId("s"),
            kind: "for",
            target: nameExpr("number"),
            iter: nameExpr("numbers"),
            body: [
              {
                id: newId("s"),
                kind: "assign",
                targets: [nameExpr("total")],
                value: {
                  id: newId("e"),
                  kind: "binop",
                  op: "+",
                  left: nameExpr("total"),
                  right: nameExpr("number"),
                },
              },
            ],
          },
          {
            id: newId("s"),
            kind: "expr",
            value: callExpr("print", [joinedStr([{ text: "Total: " }, { expr: nameExpr("total") }])]),
          },
        ]),
      ];
    case "blank":
    default:
      return [newFile("main", [])];
  }
}

// ---------- Tree queries ----------
export function findTreeNode(tree: TreeNode[], id: string): TreeNode | null {
  for (const node of tree) {
    if (node.id === id) return node;
    if (node.kind !== "file") {
      const found = findTreeNode(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

export function findSiblings(tree: TreeNode[], id: string): { siblings: TreeNode[]; parent: FolderNode | null; index: number } | null {
  const idx = tree.findIndex((n) => n.id === id);
  if (idx >= 0) return { siblings: tree, parent: null, index: idx };
  for (const node of tree) {
    if (node.kind !== "file") {
      const found = findSiblings(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

export function siblingNamesFor(tree: TreeNode[], parentId: string | null): string[] {
  if (parentId === null) return tree.map((n) => n.name);
  const parent = findTreeNode(tree, parentId);
  if (!parent || parent.kind === "file") return [];
  return parent.children.map((n) => n.name);
}

export function parentIdOf(tree: TreeNode[], id: string): string | null | undefined {
  // returns null for root, parent id when nested, undefined when not found
  if (tree.some((n) => n.id === id)) return null;
  for (const node of tree) {
    if (node.kind !== "file") {
      if (node.children.some((c) => c.id === id)) return node.id;
      const deeper = parentIdOf(node.children, id);
      if (deeper !== undefined) return deeper;
    }
  }
  return undefined;
}

export function insertIntoTree(tree: TreeNode[], parentId: string | null, node: TreeNode): TreeNode[] {
  const clone = structuredClone(tree);
  if (parentId === null) {
    clone.push(node);
    return clone;
  }
  const parent = findTreeNode(clone, parentId);
  if (!parent || parent.kind === "file") throw new Error("Parent is not a folder");
  parent.children.push(node);
  return clone;
}

export function removeFromTree(tree: TreeNode[], id: string): { tree: TreeNode[]; removed: TreeNode | null } {
  const clone = structuredClone(tree);
  const rootIdx = clone.findIndex((n) => n.id === id);
  if (rootIdx >= 0) {
    const [removed] = clone.splice(rootIdx, 1);
    return { tree: clone, removed };
  }
  for (const node of clone) {
    if (node.kind !== "file") {
      const res = removeFromTree(node.children, id);
      if (res.removed) {
        node.children = res.tree;
        return { tree: clone, removed: res.removed };
      }
    }
  }
  return { tree: clone, removed: null };
}

export function replaceInTree(tree: TreeNode[], id: string, replacement: TreeNode): TreeNode[] {
  const clone = structuredClone(tree);
  const replace = (list: TreeNode[]): boolean => {
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) { list[i] = replacement; return true; }
      const n = list[i];
      if (n.kind !== "file" && replace(n.children)) return true;
    }
    return false;
  };
  replace(clone);
  return clone;
}

// ---------- Tree operations (pure, validated) ----------
export type TreeOpResult =
  | { ok: true; project: ProjectIR; node?: TreeNode }
  | { ok: false; error: ReturnType<typeof validateNodeName> };

function touch(project: ProjectIR): ProjectIR {
  return { ...project, updatedAt: new Date().toISOString() };
}

export function addTreeNode(
  project: ProjectIR,
  parentId: string | null,
  kind: NodeKind,
  name: string,
): TreeOpResult {
  let parent: TreeNode | null = null;
  if (parentId !== null) {
    parent = findTreeNode(project.tree, parentId);
    if (!parent || parent.kind === "file") {
      return { ok: false, error: { ok: false, code: "empty", value: name } };
    }
  }
  const siblings = parentId === null ? project.tree : (parent as FolderNode).children;
  const check = validateNodeName(name, kind, siblings.map((n) => n.name));
  if (!check.ok) return { ok: false, error: check };
  const node: TreeNode = kind === "file" ? newFile(check.value) : newFolder(check.value, kind);
  return { ok: true, project: touch({ ...project, tree: insertIntoTree(project.tree, parentId, node) }), node };
}

export function renameTreeNode(project: ProjectIR, id: string, newName: string): TreeOpResult {
  const node = findTreeNode(project.tree, id);
  if (!node) return { ok: false, error: { ok: false, code: "empty", value: newName } };
  const found = findSiblings(project.tree, id);
  const siblingNames = (found?.siblings ?? []).filter((n) => n.id !== id).map((n) => n.name);
  const check = validateNodeName(newName, node.kind, siblingNames);
  if (!check.ok) return { ok: false, error: check };
  const next = structuredClone(node);
  next.name = check.value;
  return { ok: true, project: touch({ ...project, tree: replaceInTree(project.tree, id, next) }), node: next };
}

export function deleteTreeNode(project: ProjectIR, id: string): TreeOpResult {
  const res = removeFromTree(project.tree, id);
  if (!res.removed) return { ok: false, error: { ok: false, code: "empty", value: "" } };
  return { ok: true, project: touch({ ...project, tree: res.tree }), node: res.removed };
}

export function moveTreeNode(project: ProjectIR, id: string, newParentId: string | null): TreeOpResult {
  const node = findTreeNode(project.tree, id);
  if (!node) return { ok: false, error: { ok: false, code: "empty", value: "" } };
  // Prevent moving a folder into itself or its descendants.
  if (newParentId !== null) {
    if (newParentId === id) return { ok: false, error: { ok: false, code: "duplicate", value: node.name } };
    const parent = findTreeNode(project.tree, newParentId);
    if (!parent || parent.kind === "file") return { ok: false, error: { ok: false, code: "empty", value: node.name } };
    if (node.kind !== "file" && findTreeNode(node.children, newParentId)) {
      return { ok: false, error: { ok: false, code: "duplicate", value: node.name } };
    }
  }
  const targetSiblings = siblingNamesFor(project.tree, newParentId).filter((_, i) => {
    const list = newParentId === null ? project.tree : (findTreeNode(project.tree, newParentId) as FolderNode).children;
    return list[i].id !== id;
  });
  const check = validateNodeName(node.name, node.kind, targetSiblings);
  if (!check.ok) return { ok: false, error: check };
  const { tree: without } = removeFromTree(project.tree, id);
  const moved = structuredClone(node);
  return { ok: true, project: touch({ ...project, tree: insertIntoTree(without, newParentId, moved) }), node: moved };
}

// ---------- Preview + serialization ----------
export interface PreviewEntry {
  depth: number;
  type: "folder" | "package" | "file";
  name: string; // display name, file adds .py
  path: string;
  virtual?: boolean;
}

export function exportPreviewEntries(tree: TreeNode[], prefix = "", depth = 0): PreviewEntry[] {
  const out: PreviewEntry[] = [];
  for (const node of tree) {
    if (node.kind === "file") {
      out.push({ depth, type: "file", name: `${node.name}.py`, path: prefix ? `${prefix}/${node.name}.py` : `${node.name}.py` });
    } else {
      const path = prefix ? `${prefix}/${node.name}` : node.name;
      out.push({ depth, type: node.kind, name: node.name + "/", path });
      if (node.kind === "package") {
        out.push({ depth: depth + 1, type: "file", name: "__init__.py", path: `${path}/__init__.py`, virtual: true });
      }
      out.push(...exportPreviewEntries(node.children, path, depth + 1));
    }
  }
  return out;
}

export function serializeProject(project: ProjectIR): string {
  return JSON.stringify(project, null, 2);
}

function isObj(v: unknown): v is Record<string, any> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

const MAX_IR_DEPTH = 512;
const BIN_OPS = new Set(["+", "-", "*", "/", "//", "%", "**", "@", "==", "!=", "<", "<=", ">", ">=", "&", "|", "^", "<<", ">>"]);
const UNARY_OPS = new Set(["+", "-", "~", "not"]);
const CMP_OPS = new Set(["==", "!=", "<", "<=", ">", ">=", "in", "not in", "is", "is not"]);
const AUG_OPS = new Set(["+", "-", "*", "/", "//", "%", "**", "&", "|", "^", ">>", "<<"]);
const PARAM_KINDS = new Set(["normal", "posonly", "kwonly", "vararg", "kwarg"]);

function isValidParam(p: unknown): boolean {
  if (!isObj(p) || typeof p.name !== "string") return false;
  if (p.type !== undefined && typeof p.type !== "string") return false;
  if (p.kind !== undefined && (typeof p.kind !== "string" || !PARAM_KINDS.has(p.kind))) return false;
  if (p.default !== undefined && !isValidExpr(p.default)) return false;
  return true;
}

/** Deep structural check for an expression node (used at trust boundaries). */
export function isValidExpr(value: unknown, depth = 0): value is Expr {
  if (depth > MAX_IR_DEPTH) return false;
  if (!isObj(value) || typeof value.id !== "string" || typeof value.kind !== "string") return false;
  const e = value;
  const okExpr = (x: unknown) => isValidExpr(x, depth + 1);
  switch (e.kind) {
    case "const":
      return e.value === null || ["string", "number", "boolean"].includes(typeof e.value);
    case "name":
      return typeof e.name === "string";
    case "binop":
      return typeof e.op === "string" && BIN_OPS.has(e.op) && okExpr(e.left) && okExpr(e.right);
    case "unaryop":
      return typeof e.op === "string" && UNARY_OPS.has(e.op) && okExpr(e.operand);
    case "boolop":
      return (e.op === "and" || e.op === "or") && Array.isArray(e.values) && e.values.every(okExpr);
    case "compare":
      return (
        okExpr(e.left) &&
        Array.isArray(e.ops) &&
        e.ops.every((o: unknown) => typeof o === "string" && CMP_OPS.has(o)) &&
        Array.isArray(e.comparators) &&
        e.comparators.every(okExpr)
      );
    case "call":
      return (
        okExpr(e.func) &&
        Array.isArray(e.args) &&
        e.args.every(okExpr) &&
        (e.keywords === undefined ||
          (Array.isArray(e.keywords) &&
            e.keywords.every(
              (k: any) => isObj(k) && (k.name === null || typeof k.name === "string") && okExpr(k.value),
            )))
      );
    case "attribute":
      return okExpr(e.value) && typeof e.attr === "string";
    case "subscript":
      return okExpr(e.value) && okExpr(e.index);
    case "slice":
      return (
        (e.lower === undefined || okExpr(e.lower)) &&
        (e.upper === undefined || okExpr(e.upper)) &&
        (e.step === undefined || okExpr(e.step))
      );
    case "list":
    case "tuple":
    case "set":
      return Array.isArray(e.elts) && e.elts.every(okExpr);
    case "dict":
      return (
        Array.isArray(e.keys) &&
        Array.isArray(e.values) &&
        e.keys.length === e.values.length &&
        e.keys.every((k: unknown) => k === null || okExpr(k)) &&
        e.values.every(okExpr)
      );
    case "ifexp":
      return okExpr(e.test) && okExpr(e.body) && okExpr(e.orelse);
    case "lambda":
      return (
        Array.isArray(e.params) &&
        e.params.every(isValidParam) &&
        okExpr(e.body)
      );
    case "joinedstr":
      return (
        Array.isArray(e.parts) &&
        e.parts.every(
          (p: any) =>
            isObj(p) &&
            ((typeof p.text === "string" && p.expr === undefined) ||
              (okExpr(p.expr) &&
                (p.conversion === undefined || ["r", "s", "a"].includes(p.conversion)) &&
                (p.format === undefined || typeof p.format === "string"))),
        )
      );
    case "listcomp":
    case "setcomp":
    case "genexp":
    case "dictcomp":
      return (
        (e.kind === "dictcomp" ? okExpr(e.key) && okExpr(e.elt) : okExpr(e.elt)) &&
        Array.isArray(e.generators) &&
        e.generators.every(
          (g: any) =>
            isObj(g) &&
            okExpr(g.target) &&
            okExpr(g.iter) &&
            Array.isArray(g.ifs) &&
            g.ifs.every(okExpr) &&
            (g.isAsync === undefined || typeof g.isAsync === "boolean"),
        )
      );
    case "await":
      return okExpr(e.value);
    case "yield":
      return e.value === undefined || okExpr(e.value);
    case "yieldfrom":
      return okExpr(e.value);
    case "namedexpr":
      return okExpr(e.target) && okExpr(e.value);
    case "starred":
      return okExpr(e.value);
    case "rawexpr":
      return typeof e.code === "string";
    default:
      return false;
  }
}

/** Deep structural check for a statement node (used at trust boundaries). */
export function isValidStmt(value: unknown, depth = 0): value is Stmt {
  if (depth > MAX_IR_DEPTH) return false;
  if (!isObj(value) || typeof value.id !== "string" || typeof value.kind !== "string") return false;
  const s = value;
  const okExpr = (x: unknown) => isValidExpr(x, depth + 1);
  const okBody = (b: unknown) =>
    Array.isArray(b) && b.every((x: unknown) => isValidStmt(x, depth + 1));
  switch (s.kind) {
    case "raw":
      return typeof s.code === "string";
    case "expr":
      return okExpr(s.value);
    case "assign":
      return (
        Array.isArray(s.targets) &&
        s.targets.every(okExpr) &&
        (s.value === undefined || okExpr(s.value)) &&
        (s.type === undefined || typeof s.type === "string")
      );
    case "augassign":
      return (
        typeof s.op === "string" &&
        AUG_OPS.has(s.op) &&
        okExpr(s.target) &&
        okExpr(s.value)
      );
    case "return":
      return s.value === undefined || okExpr(s.value);
    case "pass":
    case "break":
    case "continue":
      return true;
    case "if":
    case "while":
      return okExpr(s.test) && okBody(s.body) && (s.orelse === undefined || okBody(s.orelse));
    case "for":
      return (
        okExpr(s.target) &&
        okExpr(s.iter) &&
        okBody(s.body) &&
        (s.orelse === undefined || okBody(s.orelse)) &&
        (s.isAsync === undefined || typeof s.isAsync === "boolean")
      );
    case "functiondef":
      return (
        typeof s.name === "string" &&
        Array.isArray(s.params) &&
        s.params.every(isValidParam) &&
        (s.returns === undefined || typeof s.returns === "string") &&
        (s.decorators === undefined ||
          (Array.isArray(s.decorators) && s.decorators.every((d: unknown) => typeof d === "string"))) &&
        (s.isAsync === undefined || typeof s.isAsync === "boolean") &&
        (s.doc === undefined || typeof s.doc === "string") &&
        okBody(s.body)
      );
    case "classdef":
      return (
        typeof s.name === "string" &&
        (s.bases === undefined ||
          (Array.isArray(s.bases) && s.bases.every((b: unknown) => typeof b === "string"))) &&
        (s.keywords === undefined ||
          (Array.isArray(s.keywords) &&
            s.keywords.every(
              (k: any) =>
                isObj(k) &&
                (k.name === null || typeof k.name === "string") &&
                okExpr(k.value),
            ))) &&
        (s.decorators === undefined ||
          (Array.isArray(s.decorators) && s.decorators.every((d: unknown) => typeof d === "string"))) &&
        (s.doc === undefined || typeof s.doc === "string") &&
        okBody(s.body)
      );
    case "match":
      return (
        okExpr(s.subject) &&
        Array.isArray(s.cases) &&
        s.cases.every(
          (c: any) =>
            isObj(c) &&
            typeof c.pattern === "string" &&
            c.pattern.trim().length > 0 &&
            (c.guard === undefined || okExpr(c.guard)) &&
            okBody(c.body),
        )
      );
    case "try":
      return (
        okBody(s.body) &&
        Array.isArray(s.handlers) &&
        s.handlers.every(
          (h: any) =>
            isObj(h) &&
            (h.type === undefined || typeof h.type === "string") &&
            (h.name === undefined || typeof h.name === "string") &&
            okBody(h.body),
        ) &&
        (s.orelse === undefined || okBody(s.orelse)) &&
        (s.finalbody === undefined || okBody(s.finalbody))
      );
    case "raise":
      return (s.exc === undefined || okExpr(s.exc)) && (s.cause === undefined || okExpr(s.cause));
    case "assert":
      return okExpr(s.test) && (s.msg === undefined || okExpr(s.msg));
    case "import":
      return (
        Array.isArray(s.names) &&
        s.names.every(
          (n: any) => isObj(n) && typeof n.module === "string" && (n.alias === undefined || typeof n.alias === "string"),
        )
      );
    case "fromimport":
      return (
        typeof s.module === "string" &&
        (s.level === undefined || typeof s.level === "number") &&
        Array.isArray(s.names) &&
        s.names.every(
          (n: any) => isObj(n) && typeof n.name === "string" && (n.alias === undefined || typeof n.alias === "string"),
        )
      );
    case "with":
      return (
        Array.isArray(s.items) &&
        s.items.every(
          (it: any) =>
            isObj(it) &&
            okExpr(it.context) &&
            (it.target === undefined || okExpr(it.target)),
        ) &&
        okBody(s.body) &&
        (s.isAsync === undefined || typeof s.isAsync === "boolean")
      );
    case "delete":
      return Array.isArray(s.targets) && s.targets.every(okExpr);
    case "global":
    case "nonlocal":
      return Array.isArray(s.names) && s.names.every((n: unknown) => typeof n === "string");
    default:
      return false;
  }
}

export function isValidFileNode(value: unknown): value is FileNode {
  if (!isObj(value)) return false;
  return (
    value.kind === "file" &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    Array.isArray(value.body) &&
    value.body.every((s: unknown) => isValidStmt(s))
  );
}

export function isValidProjectIR(value: unknown): value is ProjectIR {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<ProjectIR>;
  if (p.schemaVersion !== IR_SCHEMA_VERSION) return false;
  if (typeof p.id !== "string" || typeof p.name !== "string") return false;
  if (typeof p.createdAt !== "string" || typeof p.updatedAt !== "string") return false;
  if (!isObj(p.settings)) return false;
  if (p.settings.pythonVersion !== undefined && typeof p.settings.pythonVersion !== "string") return false;
  if (p.settings.entry !== undefined && typeof p.settings.entry !== "string") return false;
  if (
    p.settings.dependencies !== undefined &&
    (!Array.isArray(p.settings.dependencies) || !p.settings.dependencies.every((d) => typeof d === "string"))
  ) {
    return false;
  }
  if (
    p.settings.env !== undefined &&
    (!Array.isArray(p.settings.env) || !p.settings.env.every((k) => typeof k === "string"))
  ) {
    return false;
  }
  if (!Array.isArray(p.tree)) return false;
  const checkNode = (n: any): boolean => {
    if (!isObj(n) || typeof n.id !== "string" || typeof n.name !== "string") return false;
    if (n.kind === "file") return Array.isArray(n.body) && n.body.every((s: unknown) => isValidStmt(s));
    if (n.kind === "folder" || n.kind === "package") {
      if (!Array.isArray(n.children) || !n.children.every(checkNode)) return false;
      if (n.initBody !== undefined) {
        if (!Array.isArray(n.initBody) || !n.initBody.every((s: unknown) => isValidStmt(s))) return false;
      }
      return true;
    }
    return false;
  };
  return p.tree.every(checkNode);
}

export function parseProject(json: string): { ok: true; project: ProjectIR } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(json);
    if (!isValidProjectIR(parsed)) return { ok: false, error: "invalid_ir" };
    return { ok: true, project: parsed };
  } catch {
    return { ok: false, error: "corrupt_json" };
  }
}

/** Generates a unique identifier for UI state. */
export function newProjectIRId(): string {
  try {
    return (globalThis.crypto as any)?.randomUUID?.() ?? newId("proj");
  } catch {
    return newId("proj");
  }
}
