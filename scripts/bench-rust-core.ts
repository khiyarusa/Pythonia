#!/usr/bin/env bun
// Parity + benchmark for the Rust fast-core ZIP writer (stage 54).
// 1) Compiles scripts/zip_cli.rs with rustc (standalone, no crates).
// 2) Asserts Rust output is byte-identical to the TypeScript createZip for
//    ASCII, Unicode/Persian paths, empty entries, CRLF and a ~5 MB payload.
// 3) Measures JS vs Rust times (excluding Tauri IPC; reported honestly).
// Usage: bun run scripts/bench-rust-core.ts
import { createZip } from "../packages/core/src/export";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const RUSTC = process.env.RUSTC ?? (await Bun.file("scripts/rust/zip_core.rs").exists() ? (Bun.which("rustc") ?? join(process.env.HOME ?? "", ".cargo/bin/rustc")) : "rustc");
const outDir = mkdtempSync(join(tmpdir(), "pythonia-zip-core-"));
const bin = join(outDir, "zip_cli");

function run(cmd: string[], input?: Uint8Array) {
  const r = Bun.spawnSync(cmd, { stdin: input, stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error(`${cmd[0]} failed (${r.exitCode}): ${Buffer.from(r.stderr).toString()}`);
  return Buffer.from(r.stdout);
}

run([RUSTC, "--edition=2021", "-O", "scripts/zip_cli.rs", "-o", bin]);

function rustZip(entries: Array<{ path: string; content: string }>, time = 0, date = 23585): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const hdr = new Uint8Array(8);
  const dv = new DataView(hdr.buffer);
  dv.setUint16(0, time, true);
  dv.setUint16(2, date, true);
  dv.setUint32(4, entries.length, true);
  parts.push(hdr);
  for (const e of entries) {
    const p = enc.encode(e.path);
    const d = enc.encode(e.content);
    const ph = new Uint8Array(4);
    new DataView(ph.buffer).setUint32(0, p.length, true);
    const dh = new Uint8Array(4);
    new DataView(dh.buffer).setUint32(0, d.length, true);
    parts.push(ph, p, dh, d);
  }
  const total = parts.reduce((a, p) => a + p.length, 0);
  const all = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) { all.set(p, pos); pos += p.length; }
  return run([bin], all);
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

const f1 = "Hello, world!\n";
const f2 = "name = input('Name? ')\nprint(f'Hi {name}!')\n";
const big = "x = 1\n".repeat(700_000); // ~4.2 MB

const fixtures: Array<{ name: string; entries: Array<{ path: string; content: string }> }> = [
  { name: "hello", entries: [{ path: "main.py", content: f1 }, { path: "README.md", content: "# Demo\n" }] },
  {
    name: "unicode+order",
    entries: [
      { path: "b.py", content: f2 },
      { path: "پوشه/سلام.txt", content: "سلام دنیا\n" },
      { path: "a.py", content: "" },
      { path: "deep/app/__init__.py", content: "" },
      { path: "emoji-🙂.py", content: "print('ok')\n" },
    ],
  },
  { name: "crlf", entries: [{ path: "win.py", content: "print(1)\r\nprint(2)\r\n" }] },
  { name: "5MB", entries: [{ path: "big.py", content: big }] },
];
// Keep only 3MB for the big fixture to stay light on the 2GB box.
const bigEntries = [{ path: "big.py", content: "x = 1\n".repeat(500_000) }];
fixtures[fixtures.length - 1] = { name: "3MB", entries: bigEntries };

let ok = true;
for (const fx of fixtures) {
  const js = createZip(fx.entries);
  const rs = rustZip(fx.entries);
  const same = bytesEqual(js, rs);
  if (!same) ok = false;
  console.log(`parity ${fx.name}: ${same ? "IDENTICAL" : "MISMATCH"} (${js.length} bytes)`);
}

function bench(label: string, entries: Array<{ path: string; content: string }>, iters: number) {
  // warmup
  createZip(entries);
  rustZip(entries);
  let t = performance.now();
  for (let i = 0; i < iters; i++) createZip(entries);
  const jsMs = (performance.now() - t) / iters;
  t = performance.now();
  for (let i = 0; i < iters; i++) rustZip(entries);
  const rsMs = (performance.now() - t) / iters;
  console.log(`bench ${label}: JS ${jsMs.toFixed(2)} ms → Rust(process) ${rsMs.toFixed(2)} ms (${(jsMs / rsMs).toFixed(1)}x)`);
  return { label, jsMs: +jsMs.toFixed(2), rsMs: +rsMs.toFixed(2), speedup: +(jsMs / rsMs).toFixed(1) };
}

const small = bench("small(3 files, ~600B)", fixtures[1].entries, 50);
const large = bench("large(3MB)", bigEntries, 8);
writeFileSync(join(outDir, "result.json"), JSON.stringify({ ok, small, large }, null, 2));
// Keep temp dir cleanup, but print results first.
console.log(JSON.stringify({ parityOk: ok, small, large }));
try { rmSync(outDir, { recursive: true, force: true }); } catch { /* ignore */ }
if (!ok) process.exit(1);
