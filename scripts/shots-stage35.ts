#!/usr/bin/env bun
// Stage 35 evidence: friendly error card with one-click fix, mapped block,
// what-changed hint, copy-details, safe fix undo; EN/FA.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";
import { createProjectIR } from "../packages/core/src/ir";
import { encodeShareBundle } from "../packages/core/src/collab";

const port = 4895;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const helpers = `
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
`;

const errorFlow = (lang: string) => `
  (async () => {
    ${helpers}
    const fails = [];
    click('[data-testid=start-building]'); await wait(220);
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Human Debug'); await wait(80);
    click('[data-testid=starter-hello]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]'); await wait(1100);
    const search = document.querySelector('[data-testid=block-search]');
    setVal(search, 'raw'); await wait(250);
    const rawResult = document.querySelector('[data-testid=search-result][data-type=py_raw]');
    if (!rawResult) fails.push('raw block search result missing');
    rawResult?.click(); await wait(500);
    const ws = window.__pythoniaWorkspace;
    const rawBlock = ws?.getAllBlocks(false).find(b => b.type === 'py_raw');
    if (!rawBlock) fails.push('raw block not added');
    rawBlock?.setFieldValue('print(1 / 0)', 'CODE'); await wait(500);
    click('[data-testid=run-button]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=runner-error]'), 12000)) fails.push('friendly error card missing');
    const card = document.querySelector('[data-testid=runner-error]');
    if (card?.dataset.code !== 'zero_division') fails.push('wrong error code: ' + card?.dataset.code);
    const frame = document.querySelector('[data-testid=error-frame]');
    if (!frame) fails.push('mapped block frame missing');
    if (frame && !ws?.getBlockById(frame.dataset.node)) fails.push('frame node not in workspace');
    const fix = document.querySelector('[data-testid=error-fix-button]');
    if (!fix) fails.push('one-click fix button missing');
    if (fix?.dataset.action !== 'show-block') fails.push('wrong fix action: ' + fix?.dataset.action);
    const changed = document.querySelector('[data-testid=what-changed]');
    if (!changed) fails.push('what-changed hint missing');
    const changedTxt = changed?.textContent || '';
    if (${JSON.stringify(lang)} === 'en' && !/block was added|block was changed/i.test(changedTxt)) fails.push('what-changed text wrong: ' + changedTxt);
    if (${JSON.stringify(lang)} === 'fa' && !/[\\u0600-\\u06FF]/.test(changedTxt)) fails.push('what-changed not Persian');
    const cardText = card?.textContent || '';
    if (${JSON.stringify(lang)} === 'en' && !/Show the block to fix/i.test(cardText)) fails.push('fix label not plain English');
    if (${JSON.stringify(lang)} === 'fa' && !/[\\u0600-\\u06FF]/.test(cardText)) fails.push('error card not Persian');
    fix?.click(); await wait(350);
    if (document.querySelector('[data-testid=runner-status]')?.dataset.status !== 'exited') fails.push('run did not finish');
    const copy = document.querySelector('[data-testid=copy-error-details]');
    if (!copy) fails.push('copy details button missing');
    copy?.click(); await wait(200);
    // open packages action wiring is present on module_not_found path; verified via unit tests + source
    return JSON.stringify(fails);
  })()
`;

const undoFlow = `
  (async () => {
    ${helpers}
    const fails = [];
    // Shared project arrives with two files named main.py so validator offers a one-click rename fix.
    if (!await waitUntil(() => !!document.querySelector('[data-testid=diagnostic-duplicate-name]'), 8000)) fails.push('duplicate-name diagnostic missing');
    const fix = document.querySelector('[data-testid=apply-fix]');
    if (!fix) fails.push('validator apply-fix button missing');
    fix?.click(); await wait(400);
    if (document.querySelector('[data-testid=diagnostic-duplicate-name]')) fails.push('duplicate-name not fixed');
    const undo = document.querySelector('[data-testid=undo-fix]');
    if (!undo) fails.push('safe undo button missing after fix');
    undo?.click(); await wait(400);
    if (!await waitUntil(() => !!document.querySelector('[data-testid=diagnostic-duplicate-name]'), 4000)) fails.push('undo did not restore previous project');
    if (document.querySelector('[data-testid=undo-fix]')) fails.push('undo button still visible after undo');
    return JSON.stringify(fails);
  })()
`;


const dupProject = createProjectIR("dup-project", "Undo Lab", "blank");
const dupClone = structuredClone(dupProject.tree[0]);
dupClone.id = "dup_main_file_2";
dupProject.tree.push(dupClone);
const shareToken = encodeShareBundle({ project: dupProject }).ok ? (encodeShareBundle({ project: dupProject }) as any).token : "";

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage35-error-${lang}.png`, 1440, 1120, {
      waitMs: 600,
      steps: [{ type: "evaluate", expression: errorFlow(lang) }],
    });
    const fails = JSON.parse(String(res.evaluations[0] ?? "[]"));
    if (fails.length) failures.push(...fails.map((f: string) => `error/${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `error/${lang} pageerror: ${e}`));
    console.log(`stage35 error ${lang}: ${fails.length} fails`);
  }
  const undo = await capture(`${base}/?skipTour=1&lang=en&share=${encodeURIComponent(shareToken)}`, `docs/screenshots/stage35-undo-en.png`, 1440, 1000, {
    waitMs: 600,
    steps: [{ type: "evaluate", expression: undoFlow }],
  });
  const uf = JSON.parse(String(undo.evaluations[0] ?? "[]"));
  if (uf.length) failures.push(...uf.map((f: string) => `undo: ${f}`));
  if (undo.errors.length) failures.push(...undo.errors.map((e: string) => `undo pageerror: ${e}`));
  console.log(`stage35 safe undo: ${uf.length} fails`);
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 35 failures:", failures);
  process.exit(1);
}
console.log("Stage 35 browser flow passed: mapped block, one-click fix, what-changed, copy details, safe fix undo (EN/FA)");
