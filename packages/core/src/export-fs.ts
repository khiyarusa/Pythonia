// Filesystem export helpers (Node/Bun only; not imported by the browser UI).
import { existsSync, mkdirSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { exportProjectFiles, exportProjectZip, type ExportOptions, type ExportFile } from "./export";
import type { ProjectIR } from "./ir";

export class ExportFsError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

function safeJoin(root: string, relPath: string): string {
  const cleanRel = relPath.replace(/\\/g, "/");
  if (cleanRel.startsWith("/") || isAbsolute(cleanRel) || cleanRel.split("/").includes("..")) {
    throw new ExportFsError("unsafe_path", `Refusing to write outside the export folder: ${relPath}`);
  }
  const target = resolve(root, cleanRel);
  const rootResolved = resolve(root);
  const rel = relative(rootResolved, target);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new ExportFsError("unsafe_path", `Refusing to write outside the export folder: ${relPath}`);
  }
  return target;
}

/** Writes files atomically (temp file + rename) into outDir. */
export function writeExportFiles(files: ExportFile[], outDir: string): string[] {
  const root = resolve(outDir);
  mkdirSync(root, { recursive: true });
  const written: string[] = [];
  for (const f of files) {
    const target = safeJoin(root, f.path);
    mkdirSync(dirname(target), { recursive: true });
    const tmp = `${target}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
    writeFileSync(tmp, f.content, "utf8");
    renameSync(tmp, target);
    written.push(f.path);
  }
  return written;
}

export function ensureEmptyOrForce(outDir: string, force: boolean): void {
  const root = resolve(outDir);
  if (!existsSync(root)) return;
  const entries = readdirSync(root);
  if (entries.length > 0 && !force) {
    throw new ExportFsError(
      "not_empty",
      `The folder "${outDir}" is not empty. Pick a new folder or pass --force to overwrite files.`,
    );
  }
}

export interface WriteExportResult {
  outDir: string;
  files: string[];
  zipPath?: string;
}

export function exportProjectToDirectory(
  project: ProjectIR,
  outDir: string,
  opts: ExportOptions & { force?: boolean; zipPath?: string } = {},
): WriteExportResult {
  const root = resolve(outDir);
  ensureEmptyOrForce(root, !!opts.force);
  const files = exportProjectFiles(project, opts);
  const written = writeExportFiles(files, root);
  let zipPath: string | undefined;
  if (opts.zipPath) {
    const zip = exportProjectZip(project, opts).zip;
    zipPath = resolve(opts.zipPath);
    mkdirSync(dirname(zipPath), { recursive: true });
    const tmp = `${zipPath}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
    writeFileSync(tmp, zip);
    renameSync(tmp, zipPath);
  }
  return { outDir: root, files: written, zipPath };
}

export { exportProjectFiles, exportProjectZip, exportSingleFile } from "./export";
export type { ExportFile, ExportOptions } from "./export";
