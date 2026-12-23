import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");

describe("stage 54 — Rust fast-core decision and honest benchmarks", () => {
  test("BENCHMARKS records JS profile, Rust ZIP loss and what stayed/moved to Rust", () => {
    const doc = readFileSync(join(ROOT, "BENCHMARKS.md"), "utf8");
    expect(doc).toContain("Stage 54 core profile");
    expect(doc).toMatch(/Codegen 2,000 statements.*6\.\d+ ms/);
    expect(doc).toContain("0.64×");
    expect(doc).toContain("Decision (stage 54)");
    expect(doc).toContain("save_export_file");
    expect(doc).toContain("core_info");
    expect(doc).toContain("scripts/rust/zip_core.rs");
    expect(doc).toContain("3.8× faster");
  });

  test("ZIP experiment is reproducible but NOT compiled into the app", () => {
    for (const rel of ["scripts/rust/zip_core.rs", "scripts/zip_cli.rs", "scripts/bench-rust-core.ts", "scripts/bench-v5.ts"]) {
      expect(existsSync(join(ROOT, rel))).toBe(true);
    }
    expect(existsSync(join(ROOT, "src-tauri/src/zip_core.rs"))).toBe(false);
    const lib = readFileSync(join(ROOT, "src-tauri/src/lib.rs"), "utf8");
    expect(lib).not.toContain("zip_core");
    expect(lib).toContain("core: \"javascript+native-io\"");
  });

  test("export metadata reuses generated files instead of regenerating the tree three times", () => {
    const src = readFileSync(join(ROOT, "packages/core/src/export.ts"), "utf8");
    expect(src).toContain("generatedFiles?: Array<{ path: string; content: string }>");
    expect(src).toContain("generateReadme(project, generated)");
    expect(src).toContain("generateEnvExample(project, generated)");
  });
});
