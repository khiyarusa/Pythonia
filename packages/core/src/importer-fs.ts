// Filesystem helpers for importing Python projects (Node/Bun only).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { importPythonFiles, type ImportFileInput, type ImportResult } from "./importer";

const IGNORED_DIRS = new Set([
  "__pycache__", ".git", ".hg", ".svn", ".venv", "venv", "env", "node_modules",
  "dist", "build", ".idea", ".vscode", ".mypy_cache", ".pytest_cache", ".ruff_cache",
]);

export interface DirectoryImportOptions {
  name?: string;
  maxFiles?: number;
  maxTotalBytes?: number;
}

export function importPythonDirectory(dirPath: string, opts: DirectoryImportOptions = {}): ImportResult {
  const root = resolve(dirPath);
  const name = opts.name ?? basename(root) ?? "Imported Project";
  const maxFiles = opts.maxFiles ?? 800;
  const maxTotalBytes = opts.maxTotalBytes ?? 8 * 1024 * 1024;
  const files: ImportFileInput[] = [];
  const skipped: string[] = [];
  let totalBytes = 0;

  const walk = (current: string) => {
    let entries: string[];
    try {
      entries = readdirSync(current).sort();
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(current, entry);
      let st: ReturnType<typeof statSync>;
      try { st = statSync(full); } catch { continue; }
      const rel = relative(root, full).replace(/\\/g, "/");
      if (st.isDirectory()) {
        if (IGNORED_DIRS.has(entry) || entry.startsWith(".")) {
          skipped.push(rel + "/");
          continue;
        }
        walk(full);
      } else if (st.isFile()) {
        if (!entry.endsWith(".py")) {
          if (!entry.startsWith(".")) skipped.push(rel);
          continue;
        }
        if (files.length >= maxFiles) {
          skipped.push(rel);
          continue;
        }
        if (st.size > maxTotalBytes || totalBytes + st.size > maxTotalBytes) {
          skipped.push(rel);
          continue;
        }
        totalBytes += st.size;
        try {
          files.push({ path: rel, content: readFileSync(full, "utf8") });
        } catch {
          skipped.push(rel);
        }
      }
    }
  };
  walk(root);

  if (files.length === 0) {
    return {
      ok: false,
      report: { files: [], skipped, errors: [], rawStatements: 0, rawExpressions: 0, commentsPreserved: 0, renamed: [] },
      errorCode: "no_python_files",
    };
  }
  const result = importPythonFiles(files, { name });
  result.report.skipped.unshift(...skipped);
  return result;
}

export function importPythonFile(filePath: string, opts: { name?: string } = {}): ImportResult {
  const root = resolve(filePath);
  let content: string;
  try {
    content = readFileSync(root, "utf8");
  } catch {
    return {
      ok: false,
      report: { files: [], skipped: [], errors: [], rawStatements: 0, rawExpressions: 0, commentsPreserved: 0, renamed: [] },
      errorCode: "read_failed",
    };
  }
  return importPythonFiles([{ path: basename(root), content }], { name: opts.name ?? basename(root).replace(/\.py$/, "") });
}
