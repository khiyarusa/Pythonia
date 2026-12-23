// Project export: exact mirrored Python files + generated metadata, single-file,
// and a dependency-free deterministic ZIP writer (STORE method).

import { entryFile, generateFileCode, generateProjectFiles } from "./codegen";
import { findTreeNode, type FileNode, type ProjectIR, type TreeNode } from "./ir";
import { toSafeFolderName } from "./projectName";
import { dependenciesOf, parseRequirementName } from "./packages";
import { collectTests } from "./testing";

export interface ExportFile {
  path: string;
  content: string;
  source: "blocks" | "package" | "generated";
}

export interface ExportOptions {
  includeMeta?: boolean;
  zipDate?: Date;
}

function tomlEscape(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, " ");
}

function markdownEscape(s: string): string {
  return s.replace(/([\\`*_{}[\]()#+\-.!|>])/g, "\\$1");
}

export function runCommandFor(project: ProjectIR): string {
  const entry = entryFile(project);
  if (!entry) return "python main.py";
  if (entry.endsWith("/__init__.py")) return `python -m ${entry.slice(0, -"/__init__.py".length).replace(/\//g, ".")}`;
  if (entry.includes("/")) return `python -m ${entry.replace(/\.py$/, "").replace(/\//g, ".")}`;
  return `python ${entry}`;
}

export function generateReadme(project: ProjectIR, generatedFiles?: Array<{ path: string; content: string }>): string {
  const files = generatedFiles ?? generateProjectFiles(project);
  const entry = entryFile(project);
  const desc = markdownEscape(project.description?.trim() || "A Python project built with Pythonia.");
  const lines: string[] = [];
  lines.push(`# ${markdownEscape(project.name)}`, "");
  lines.push(desc, "");
  lines.push("## Run", "", "```bash", runCommandFor(project), "```", "");
  lines.push("## Files", "");
  for (const f of files) {
    lines.push(`- \`${f.path}\`${f.path === entry ? " — start file" : ""}`);
  }
  lines.push("");
  const inventory = collectTests(project);
  if (inventory.files.length > 0) {
    lines.push("## Test", "");
    lines.push("Tests are plain pytest functions in the exported files:", "");
    for (const tf of inventory.files) lines.push(`- \`${tf.filePath}\` (${tf.testCount} test${tf.testCount === 1 ? "" : "s"})`);
    lines.push("", "```bash", "pip install pytest", "pytest -q", "```", "");
  }
  lines.push("Made with Pythonia. The Python files mirror the project's block tree exactly: same folders, same files, same names.");
  lines.push("");
  return lines.join("\n");
}

export function generatePyproject(project: ProjectIR): string {
  const name = toSafeFolderName(project.name).slice(0, 64) || "pythonia-project";
  const desc = tomlEscape(project.description?.trim() || "A Python project built with Pythonia");
  const deps = dependenciesOf(project);
  const depsToml = deps.length ? `[${deps.map((d) => `"${tomlEscape(d)}"`).join(", ")}]` : "[]";
  const hasTests = collectTests(project).files.length > 0;
  const lines = [
    "[project]",
    `name = "${tomlEscape(name)}"`,
    'version = "0.1.0"',
    `description = "${desc}"`,
    'requires-python = ">=3.10"',
    `dependencies = ${depsToml}`,
  ];
  if (hasTests) {
    lines.push("", "[project.optional-dependencies]", 'dev = ["pytest>=8.0"]');
  }
  lines.push(
    "",
    "[tool.ruff]",
    "line-length = 100",
    'target-version = "py310"',
  );
  if (hasTests) {
    lines.push(
      "",
      "[tool.pytest.ini_options]",
      'testpaths = ["."]',
      'python_files = ["test_*.py"]',
      'addopts = "-q"',
    );
  }
  lines.push("");
  return lines.join("\n");
}

export function generateRequirements(project: ProjectIR): string {
  const deps = dependenciesOf(project);
  const lines = [`# Dependencies for ${project.name.replace(/[\r\n]/g, " ")}`];
  if (deps.length) {
    lines.push(...deps);
  } else {
    lines.push("# Add packages with pip or Pythonia's Packages panel.");
  }
  return lines.join("\n") + "\n";
}

export function generateEnvExample(project: ProjectIR, generatedFiles?: Array<{ path: string; content: string }>): string | null {
  const deps = dependenciesOf(project);
  const usesDotenv = deps.some((d) => parseRequirementName(d) === "python-dotenv");
  const envKeys: string[] = [];
  const addKey = (raw: unknown) => {
    const key = String(raw ?? "").trim();
    if (/^[A-Z][A-Z0-9_]{1,60}$/.test(key) && !envKeys.includes(key)) envKeys.push(key);
  };
  for (const raw of project.settings?.env ?? []) addKey(raw);
  // Also list environment keys read via os.getenv("KEY") in generated code, so
  // manually snapped .env blocks never miss their .env.example entry.
  const filesForEnv = generatedFiles ?? generateProjectFiles(project);
  const hasEnvReads = deps.length > 0 || (project.settings?.env?.length ?? 0) > 0 || filesForEnv.some((f) => f.path.endsWith(".py") && /os\.getenv\(/.test(f.content));
  if (!hasEnvReads) return null;
  for (const file of filesForEnv) {
    if (!file.path.endsWith(".py")) continue;
    for (const m of file.content.matchAll(/os\.getenv\(\s*["']([A-Z][A-Z0-9_]{1,60})["']/g)) addKey(m[1]);
  }
  if (!usesDotenv && envKeys.length === 0) return null;
  const lines = [
    "# Copy this file to .env and fill in your own values.",
    "# Never commit .env or paste real secrets into blocks or project files.",
  ];
  if (envKeys.length) {
    for (const key of envKeys) lines.push(`${key}=replace-me`);
  } else {
    lines.push("EXAMPLE_TOKEN=replace-me");
  }
  lines.push("");
  return lines.join("\n");
}

export function generateGitignore(): string {
  return [".venv/", "__pycache__/", "*.pyc", ".env", ".DS_Store", ""].join("\n");
}

/** Returns all files for a full project export (Python tree mirror + metadata). */
export function exportProjectFiles(project: ProjectIR, opts: ExportOptions = {}): ExportFile[] {
  const files: ExportFile[] = generateProjectFiles(project).map((f) => ({
    path: f.path,
    content: f.content,
    source: f.kind === "package-init" ? "package" : "blocks",
  }));
  if (opts.includeMeta !== false) {
    const generated = files.map((f) => ({ path: f.path, content: f.content }));
    files.push({ path: "README.md", content: generateReadme(project, generated), source: "generated" });
    files.push({ path: "pyproject.toml", content: generatePyproject(project), source: "generated" });
    files.push({ path: "requirements.txt", content: generateRequirements(project), source: "generated" });
    files.push({ path: ".gitignore", content: generateGitignore(), source: "generated" });
    const envExample = generateEnvExample(project, generated);
    if (envExample) files.push({ path: ".env.example", content: envExample, source: "generated" });
  }
  return files;
}

function findFileByPath(tree: TreeNode[], target: string): { file: FileNode; path: string } | null {
  const rec = (nodes: TreeNode[], prefix: string): { file: FileNode; path: string } | null => {
    for (const n of nodes) {
      if (n.kind === "file") {
        const p = prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
        if (p === target) return { file: n, path: p };
      } else {
        const found = rec(n.children, prefix ? `${prefix}/${n.name}` : n.name);
        if (found) return found;
      }
    }
    return null;
  };
  return rec(tree, "");
}

/** Exports one Python file (selected block, or the entry/first file). */
export function exportSingleFile(project: ProjectIR, fileId?: string): { path: string; content: string } | null {
  let file: FileNode | null = null;
  let path: string | null = null;
  if (fileId) {
    const node = findTreeNode(project.tree, fileId);
    if (node && node.kind === "file") {
      const walk = (nodes: TreeNode[], prefix: string): string | null => {
        for (const n of nodes) {
          if (n.id === node.id) return prefix ? `${prefix}/${n.name}.py` : `${n.name}.py`;
          if (n.kind !== "file") {
            const p = walk(n.children, prefix ? `${prefix}/${n.name}` : n.name);
            if (p) return p;
          }
        }
        return null;
      };
      path = walk(project.tree, "");
      file = node;
    }
  }
  if (!file) {
    const entry = entryFile(project);
    if (!entry) return null;
    const found = findFileByPath(project.tree, entry);
    if (!found) return null;
    file = found.file;
    path = found.path;
  }
  return { path: path!, content: generateFileCode(file) };
}

// ---------- ZIP (STORE, deterministic) ----------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.max(1980, date.getUTCFullYear());
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = Math.floor(date.getUTCSeconds() / 2);
  const time = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { time, date: dosDate };
}

export interface ZipEntry {
  path: string;
  content: string | Uint8Array;
}

/** Creates a valid ZIP archive (STORE method) with deterministic ordering. */
export function createZip(entries: ZipEntry[], opts: { date?: Date } = {}): Uint8Array {
  const encoder = new TextEncoder();
  const { time, date } = dosDateTime(opts.date ?? new Date(Date.UTC(2026, 0, 1, 0, 0, 0)));
  const sorted = [...entries].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  interface Prepared {
    name: Uint8Array;
    data: Uint8Array;
    crc: number;
    offset: number;
  }
  const prepared: Prepared[] = [];
  const chunks: Uint8Array[] = [];
  let offset = 0;

  const writeU16 = (arr: number[], v: number) => arr.push(v & 0xff, (v >>> 8) & 0xff);
  const writeU32 = (arr: number[], v: number) => arr.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff);

  for (const entry of sorted) {
    const cleanPath = entry.path.replace(/\\/g, "/").replace(/^\/+/, "");
    const name = encoder.encode(cleanPath);
    const data = typeof entry.content === "string" ? encoder.encode(entry.content) : entry.content;
    const crc = crc32(data);
    const header: number[] = [];
    writeU32(header, 0x04034b50);
    writeU16(header, 20); // version needed
    writeU16(header, 0x0800); // UTF-8 names
    writeU16(header, 0); // stored
    writeU16(header, time);
    writeU16(header, date);
    writeU32(header, crc);
    writeU32(header, data.length);
    writeU32(header, data.length);
    writeU16(header, name.length);
    writeU16(header, 0);
    const headerBytes = new Uint8Array(header);
    prepared.push({ name, data, crc, offset });
    chunks.push(headerBytes, name, data);
    offset += headerBytes.length + name.length + data.length;
  }

  const centralStart = offset;
  let centralSize = 0;
  for (const p of prepared) {
    const rec: number[] = [];
    writeU32(rec, 0x02014b50);
    writeU16(rec, 20); // made by
    writeU16(rec, 20); // needed
    writeU16(rec, 0x0800);
    writeU16(rec, 0);
    writeU16(rec, time);
    writeU16(rec, date);
    writeU32(rec, p.crc);
    writeU32(rec, p.data.length);
    writeU32(rec, p.data.length);
    writeU16(rec, p.name.length);
    writeU16(rec, 0); // extra
    writeU16(rec, 0); // comment
    writeU16(rec, 0); // disk
    writeU16(rec, 0); // internal attrs
    writeU32(rec, 0); // external attrs
    writeU32(rec, p.offset);
    const recBytes = new Uint8Array(rec);
    chunks.push(recBytes, p.name);
    centralSize += recBytes.length + p.name.length;
  }

  const eocd: number[] = [];
  writeU32(eocd, 0x06054b50);
  writeU16(eocd, 0);
  writeU16(eocd, 0);
  writeU16(eocd, prepared.length);
  writeU16(eocd, prepared.length);
  writeU32(eocd, centralSize);
  writeU32(eocd, centralStart);
  writeU16(eocd, 0);
  chunks.push(new Uint8Array(eocd));

  const total = chunks.reduce((a, c) => a + c.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

export function exportProjectZip(
  project: ProjectIR,
  opts: ExportOptions = {},
): { zip: Uint8Array; files: ExportFile[] } {
  const files = exportProjectFiles(project, opts);
  const zip = createZip(
    files.map((f) => ({ path: f.path, content: f.content })),
    { date: opts.zipDate },
  );
  return { zip, files };
}
