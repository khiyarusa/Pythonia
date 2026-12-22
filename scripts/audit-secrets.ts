#!/usr/bin/env bun
// CI secret audit: scans the source tree for embedded secrets and real .env files.
import { resolve } from "node:path";
import { scanDirectoryForSecrets } from "../packages/core/src/audit-fs";

const root = resolve(process.argv[2] ?? resolve(import.meta.dir, ".."));
const findings = scanDirectoryForSecrets(root);
if (findings.length) {
  for (const f of findings) {
    console.error(`${f.file}:${f.line} ${f.kind} — ${f.preview}`);
  }
  console.error(`Secret audit failed: ${findings.length} finding(s).`);
  process.exit(1);
}
console.log(`Secret audit passed: no embedded secrets or real .env files found in ${root}.`);
