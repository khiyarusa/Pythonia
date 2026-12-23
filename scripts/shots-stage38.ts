#!/usr/bin/env bun
// Stage 38 evidence: scripted zero-knowledge beginner scenarios EN/FA:
//  A) first project unaided <5min (build -> run -> change -> save, guided)
//  B) fix a broken block (raw 1/0 -> friendly error -> fix -> run 4)
//  C) add a library (requests) via Packages
//  D) export project and run exported files outside Pythonia with python3
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync, mkdtempSync, writeFileSync, mkdirSync as mkdir, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { parseProject } from "../packages/core/src/ir";
import { exportProjectFiles } from "../packages/core/src/export";

const port = 4900;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const helpers = `
  const fails = [];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  const createProject = async (name, starter) => {
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 7000)) throw new Error('wizard did not load');
    setVal(document.querySelector('[data-testid=wizard-name]'), name); await wait(80);
    click('[data-testid=starter-' + starter + ']'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(250);
    click('[data-testid=wizard-open-workspace]');
  };
`;

const firstProjectFlow = (lang: string) => `
  (async () => {
    ${helpers}
    const t0 = performance.now();
    await createProject('My First App', 'hello');
    if (!await waitUntil(() => document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step') === '0', 9000)) fails.push('guided step 0 missing');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=guided-add-block]'), 3000)) fails.push('guided build button missing');
    click('[data-testid=guided-add-block]');
    if (!await waitUntil(() => document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step') === '1', 5000)) fails.push('guided run step missing');
    click('[data-testid=guided-run-button]');
    if (!await waitUntil(() => document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step') === '2', 12000)) fails.push('guided run did not succeed');
    setVal(document.querySelector('[data-testid=guided-message-input]'), ${JSON.stringify(lang === "fa" ? "سلام از پایتونیا!" : "Hello from Pythonia!")}); await wait(80);
    click('[data-testid=guided-change-apply]');
    if (!await waitUntil(() => document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step') === '3', 4000)) fails.push('guided change step missing');
    click('[data-testid=guided-finish]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=guided-done]'), 4000)) fails.push('guided celebration missing');
    const elapsedMs = Math.round(performance.now() - t0);
    const g = JSON.parse(localStorage.getItem('pythonia.guided.v1') || '{}');
    if (g.status !== 'done') fails.push('guided not marked done');
    const irKey = Object.keys(localStorage).find(k => k.startsWith('pythonia.ir.'));
    if (!irKey) fails.push('project not saved');
    return JSON.stringify({ fails, elapsedMs, guidedMs: g.completedAt - g.startedAt, doneText: document.querySelector('[data-testid=guided-done]')?.textContent?.slice(0,120) || '' });
  })()
`;

const workflowFlow = (lang: string) => `
  (async () => {
    ${helpers}
    await createProject('Workflow Lab', 'hello');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=block-search]'), 9000)) fails.push('workspace did not load');
    // B) broken block
    const search = document.querySelector('[data-testid=block-search]');
    setVal(search, 'raw'); await wait(250);
    const rawResult = document.querySelector('[data-testid=search-result][data-type=py_raw]');
    if (!rawResult) fails.push('raw block not found in search');
    rawResult?.click(); await wait(500);
    const ws = window.__pythoniaWorkspace;
    const rawBlock = ws?.getAllBlocks(false).find(b => b.type === 'py_raw');
    if (!rawBlock) fails.push('raw block not added');
    rawBlock?.setFieldValue('print(1 / 0)', 'CODE'); await wait(500);
    click('[data-testid=run-button]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=runner-error]'), 12000)) fails.push('friendly error did not appear');
    const card = document.querySelector('[data-testid=runner-error]');
    if (card?.dataset.code !== 'zero_division') fails.push('wrong error code: ' + card?.dataset.code);
    const fix = document.querySelector('[data-testid=error-fix-button]');
    if (!fix) fails.push('one-click fix button missing');
    fix?.click(); await wait(300);
    const frame = document.querySelector('[data-testid=error-frame]');
    if (!frame || !ws?.getBlockById(frame.dataset.node)) fails.push('error not mapped to block');
    // fix the raw block and run again
    rawBlock?.setFieldValue('print(2 + 2)', 'CODE'); await wait(600);
    click('[data-testid=run-button]');
    if (!await waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited' && document.querySelector('[data-testid=runner-status]')?.dataset.exit === '0', 12000)) fails.push('fixed program did not run successfully');
    const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
    if (!out.includes('4')) fails.push('fixed output missing 4: ' + out.slice(0,120));
    if (document.querySelector('[data-testid=runner-error]')) fails.push('error card still shown after fix');

    // C) add a library
    click('[data-testid=packages-open]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=packages-dialog]'), 5000)) fails.push('packages dialog did not open');
    const req = document.querySelector('[data-testid=package-toggle-requests]');
    if (!req) fails.push('requests package toggle missing');
    req?.click(); await wait(350);
    const depsText = document.querySelector('[data-testid=deps-list]')?.textContent || '';
    if (!depsText.includes('requests')) fails.push('requests not added to project deps: ' + depsText);
    click('[data-testid=packages-close]'); await wait(250);

    // D) export dialog
    click('[data-testid=export-open]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=export-dialog]'), 5000)) fails.push('export dialog did not open');
    const fileRows = [...document.querySelectorAll('[data-testid=export-file-row]')].map(e => e.textContent || '').join('|');
    if (!fileRows.includes('main.py')) fails.push('export preview missing main.py: ' + fileRows);
    click('[data-testid=export-copy]'); await wait(200);
    const irKey = Object.keys(localStorage).find(k => k.startsWith('pythonia.ir.'));
    const irRaw = irKey ? localStorage.getItem(irKey) || '' : '';
    return JSON.stringify({ fails, irRaw, depsText, fileRows: fileRows.slice(0,200) });
  })()
`;

let failures: string[] = [];
let scenariosRecord: any = {};
try {
  for (const lang of ["en", "fa"]) {
    const a = await capture(`${base}/?lang=${lang}`, `docs/screenshots/stage38-first-project-${lang}.png`, 1440, 1050, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: firstProjectFlow(lang) }],
    });
    const ao = JSON.parse(String(a.evaluations[0] ?? "{}"));
    if (ao.fails?.length) failures.push(...ao.fails.map((f: string) => `first/${lang}: ${f}`));
    if (a.errors.length) failures.push(...a.errors.map((e: string) => `first/${lang} pageerror: ${e}`));
    if (!(ao.elapsedMs > 0 && ao.elapsedMs < 300000)) failures.push(`first/${lang}: elapsed out of 5-min bound: ${ao.elapsedMs}`);
    scenariosRecord[`first_${lang}`] = { elapsedMs: ao.elapsedMs, guidedMs: ao.guidedMs };
    console.log(`stage38 first project ${lang}: ${ao.elapsedMs} ms (guided ${ao.guidedMs} ms), fails=${ao.fails?.length ?? 0}`);

    const b = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage38-workflow-${lang}.png`, 1440, 1080, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: workflowFlow(lang) }],
    });
    const bo = JSON.parse(String(b.evaluations[0] ?? "{}"));
    if (bo.fails?.length) failures.push(...bo.fails.map((f: string) => `workflow/${lang}: ${f}`));
    if (b.errors.length) failures.push(...b.errors.map((e: string) => `workflow/${lang} pageerror: ${e}`));
    console.log(`stage38 workflow ${lang}: fails=${bo.fails?.length ?? 0}`);

    // D continued: export outside Pythonia and run with python3.
    if (bo.irRaw) {
      const parsed = parseProject(bo.irRaw);
      if (!parsed.ok) {
        failures.push(`export/${lang}: stored project failed to parse`);
      } else {
        const files = exportProjectFiles(parsed.project, { includeMeta: true });
        const dir = mkdtempSync(join(tmpdir(), `pythonia-scenario-${lang}-`));
        try {
          for (const f of files) {
            const p = join(dir, f.path);
            mkdir(dirname(p), { recursive: true });
            writeFileSync(p, f.content);
          }
          const req = files.find((f) => f.path === "requirements.txt")?.content || "";
          if (!req.includes("requests")) failures.push(`export/${lang}: requirements.txt missing requests`);
          const proc = Bun.spawnSync(["python3", "main.py"], { cwd: dir, stdout: "pipe", stderr: "pipe" });
          const out = proc.stdout.toString();
          if (proc.exitCode !== 0) failures.push(`export/${lang}: exported program exited ${proc.exitCode}: ${proc.stderr.toString().slice(0,200)}`);
          if (!out.includes("Hello, world!") || !out.includes("4")) failures.push(`export/${lang}: exported output wrong: ${out.slice(0,120)}`);
          scenariosRecord[`export_${lang}`] = { files: files.length, stdout: out.trim().split("\n"), exit: proc.exitCode };
        } finally {
          rmSync(dir, { recursive: true, force: true });
        }
      }
    } else {
      failures.push(`export/${lang}: no project IR captured`);
    }
  }
} finally {
  server.stop(true);
}
mkdirSync("docs/perf", { recursive: true });
writeFileSync("docs/perf/stage38-scenarios.json", JSON.stringify(scenariosRecord, null, 2) + "\n");
if (failures.length) {
  console.error("Stage 38 failures:", failures);
  process.exit(1);
}
console.log("Stage 38 scenarios passed:", JSON.stringify(scenariosRecord));
console.log("Stage 38 passed: first project unaided <5min, fix broken block, add library, export + run outside app (EN/FA)");
