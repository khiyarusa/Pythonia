#!/usr/bin/env bun
// Stage 36 lightness gate: initial bundle budget (raw + gzip), core operation
// timings, memory RSS; writes docs/perf/3.0-after.json and fails on regressions.
import { gzipSync } from "node:zlib";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { PERF_BUDGETS, withinBudget } from "../packages/core/src/performance";
import { createProjectIR, parseProject, serializeProject, exportPreviewEntries } from "../packages/core/src/ir";
import { generateFileCode } from "../packages/core/src/codegen";
import { validateProject } from "../packages/core/src/validator";

const ROOT = join(import.meta.dir, "..");
const DIST = join(ROOT, "apps/desktop/dist");
const failures: string[] = [];

function measure(label: string, fn: () => void): number {
  const t0 = performance.now();
  fn();
  return performance.now() - t0;
}

let bundle: { jsRaw: number; jsGzip: number; cssRaw: number; cssGzip: number; files: number } | null = null;
if (existsSync(join(DIST, "index.html"))) {
  const html = readFileSync(join(DIST, "index.html"), "utf8");
  const scripts = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
  let jsRaw = 0, jsGzip = 0, cssRaw = 0, cssGzip = 0, files = 0;
  for (const ref of scripts) {
    const p = join(DIST, ref.replace(/^\.\//, ""));
    const buf = readFileSync(p);
    const gz = gzipSync(buf, { level: 9 }).length;
    if (ref.endsWith(".js")) { jsRaw += buf.length; jsGzip += gz; files += 1; }
    else { cssRaw += buf.length; cssGzip += gz; }
  }
  bundle = { jsRaw, jsGzip, cssRaw, cssGzip, files };
  if (!withinBudget(jsRaw, PERF_BUDGETS.entryJsRawBytes)) failures.push(`entry JS raw ${jsRaw} > budget ${PERF_BUDGETS.entryJsRawBytes}`);
  if (!withinBudget(jsGzip, PERF_BUDGETS.entryJsGzipBytes)) failures.push(`entry JS gzip ${jsGzip} > budget ${PERF_BUDGETS.entryJsGzipBytes}`);
  if (!withinBudget(cssGzip, PERF_BUDGETS.cssGzipBytes)) failures.push(`CSS gzip ${cssGzip} > budget ${PERF_BUDGETS.cssGzipBytes}`);
} else {
  failures.push("apps/desktop/dist/index.html missing — run `bun run build:web` first");
}

// Core operation budgets (500-statement project).
const project = createProjectIR("perf", "Perf", "blank");
const file = project.tree[0];
if (file.kind !== "file") throw new Error("blank starter must have a file");
file.body = Array.from({ length: 500 }, (_, i) => ({
  id: "s" + i,
  kind: "expr" as const,
  value: {
    id: "c" + i,
    kind: "call" as const,
    func: { id: "f" + i, kind: "name" as const, name: "print" },
    args: [{ id: "a" + i, kind: "const" as const, value: "line " + i, ctype: "str" as const }],
  },
}));
let code = "";
const codegenMs = measure("codegen", () => { code = generateFileCode(file); });
const validateMs = measure("validate", () => { validateProject(project); });
const serialized = serializeProject(project);
let parseMs = 0;
measure("parse", () => {
  const t0 = performance.now();
  const parsed = parseProject(serialized);
  parseMs = performance.now() - t0;
  if (!parsed.ok) throw new Error("valid project rejected");
});
exportPreviewEntries(project.tree);
const rss = process.memoryUsage().rss;
if (!withinBudget(codegenMs, PERF_BUDGETS.codegen500Ms)) failures.push(`codegen ${codegenMs.toFixed(1)}ms > ${PERF_BUDGETS.codegen500Ms}ms`);
if (!withinBudget(validateMs, PERF_BUDGETS.validate500Ms)) failures.push(`validate ${validateMs.toFixed(1)}ms > ${PERF_BUDGETS.validate500Ms}ms`);
if (!withinBudget(parseMs, PERF_BUDGETS.parse500Ms)) failures.push(`parse ${parseMs.toFixed(1)}ms > ${PERF_BUDGETS.parse500Ms}ms`);
if (!withinBudget(rss, PERF_BUDGETS.memoryRssBytes)) failures.push(`RSS ${rss} > ${PERF_BUDGETS.memoryRssBytes}`);
if (code.split("\n").length < 500) failures.push("codegen produced too little output");

const report = {
  stage: 36,
  versionTarget: "3.0.0",
  bundle,
  core: {
    codegen500Ms: Number(codegenMs.toFixed(2)),
    validate500Ms: Number(validateMs.toFixed(2)),
    parse500Ms: Number(parseMs.toFixed(2)),
    generatedLines: code.split("\n").length,
  },
  memory: { rssBytes: rss, rssMb: Number((rss / (1024 * 1024)).toFixed(1)) },
  budgets: PERF_BUDGETS,
  passed: failures.length === 0,
};
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });
writeFileSync(join(ROOT, "docs/perf/3.0-after.json"), JSON.stringify(report, null, 2) + "\n");

console.log("Stage 36 performance report");
if (bundle) {
  console.log(`  entry bundle: ${(bundle.jsRaw / 1024).toFixed(1)} KB raw / ${(bundle.jsGzip / 1024).toFixed(1)} KB gzip JS; CSS ${(bundle.cssGzip / 1024).toFixed(1)} KB gzip`);
}
console.log(`  codegen 500 stmts: ${codegenMs.toFixed(1)} ms (budget ${PERF_BUDGETS.codegen500Ms})`);
console.log(`  validate 500 stmts: ${validateMs.toFixed(1)} ms (budget ${PERF_BUDGETS.validate500Ms})`);
console.log(`  parse 500 stmts: ${parseMs.toFixed(1)} ms (budget ${PERF_BUDGETS.parse500Ms})`);
console.log(`  process RSS: ${(rss / (1024 * 1024)).toFixed(1)} MB (budget ${(PERF_BUDGETS.memoryRssBytes / (1024 * 1024)).toFixed(0)} MB)`);
if (failures.length) {
  console.error("Performance budget failures:");
  for (const f of failures) console.error(" - " + f);
  process.exit(1);
}
console.log("Performance budgets passed.");
