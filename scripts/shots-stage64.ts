#!/usr/bin/env bun
// Stage 64 browser evidence: EN/FA synonym block search + insert, Ctrl+D
// duplicate, tidy blocks, shortcut guide (?), RTL/phone screenshots.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4964;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const setupFlow = (lang: string) => `
(async () => {
  const fails = [];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 14000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  if (!await waitUntil(() => !!document.querySelector('[data-testid=start-building]'))) return JSON.stringify({ fails: ['home missing'] });
  click('[data-testid=start-building]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'))) throw new Error('wizard missing');
  setVal(document.querySelector('[data-testid=wizard-name]'), 'Search Lab'); await wait(60);
  click('[data-testid=starter-hello]'); await wait(50);
  click('[data-testid=wizard-create]'); await wait(180);
  click('[data-testid=wizard-open-workspace]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=blockly-container] svg'), 15000)) return JSON.stringify({ fails: ['workspace missing'] });
  await wait(700);
  const ws = window.__pythoniaWorkspace;
  const before = ws.getAllBlocks(false).length;
  const q = ${JSON.stringify(lang === "fa" ? "چاپ کن" : "show")};
  setVal(document.querySelector('[data-testid=block-search]'), q);
  if (!await waitUntil(() => !!document.querySelector('[data-testid=search-result]'), 3000)) fails.push('no search result for ' + q);
  else {
    const first = document.querySelector('[data-testid=search-result]');
    if (first.getAttribute('data-type') !== 'py_print') fails.push('wrong search result: ' + first.getAttribute('data-type'));
    first.click(); await wait(300);
    const after = ws.getAllBlocks(false).length;
    if (after <= before) fails.push('insert from search failed: ' + before + ' -> ' + after);
  }
  const tops = ws.getTopBlocks(true);
  if (tops[0]) { try { tops[0].select(); } catch {} }
  window.__stage64Pre = ws.getAllBlocks(false).length;
  return JSON.stringify({ fails, blocksBefore: before });
})()
`;
const finishFlow = (lang: string) => `
(async () => {
  const fails = [];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 4000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  const ws = window.__pythoniaWorkspace;
  const postDup = ws.getAllBlocks(false).length;
  if (postDup <= (window.__stage64Pre ?? 0)) fails.push('Ctrl+D duplicate did not add a block: ' + window.__stage64Pre + ' -> ' + postDup);
  click('[data-testid=tidy-blocks]'); await wait(180);
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', shiftKey: true, bubbles: true }));
  if (!await waitUntil(() => !!document.querySelector('[data-testid=shortcuts-dialog]'))) fails.push('shortcut guide did not open from ?');
  else {
    const rows = document.querySelectorAll('.shortcut-row').length;
    if (rows < 10) fails.push('shortcut rows too few: ' + rows);
    setVal(document.querySelector('[data-testid=shortcuts-search]'), ${JSON.stringify(lang === "fa" ? "جستجو" : "search")}); await wait(150);
    const filtered = document.querySelectorAll('.shortcut-row').length;
    if (filtered >= rows || filtered < 1) fails.push('shortcut search did not filter: ' + rows + ' -> ' + filtered);
    if (document.querySelector('[data-testid=shortcuts-list] kbd')?.getAttribute('dir') !== 'ltr') fails.push('shortcut keys not LTR');
    click('[data-testid=shortcuts-close]'); await wait(150);
  }
  if (document.documentElement.dir !== ${JSON.stringify(lang === "fa" ? "rtl" : "ltr")}) fails.push('dir wrong');
  if (document.documentElement.scrollWidth > innerWidth + 1) fails.push('horizontal overflow');
  return JSON.stringify({ fails, blocksBefore: window.__stage64Pre, blocksAfter: postDup });
})()
`;

let failures: string[] = [];
async function run(label: string, url: string, width: number, height: number, lang: string, shot: string) {
  const res = await capture(url, shot, width, height, {
    waitMs: 600,
    steps: [
      { type: "evaluate", expression: setupFlow(lang) },
      { type: "key", combo: "Control+d" },
      { type: "evaluate", expression: finishFlow(lang) },
    ],
  });
  const a = JSON.parse(String(res.evaluations[0] ?? "{}"));
  const b = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
  const fails = [...(a.fails ?? []), ...(b.fails ?? [])];
  if (fails.length) failures.push(...fails.map((f: string) => `${label}: ${f}`));
  if (res.errors.length) failures.push(...res.errors.map((e: string) => `${label} pageerror: ${e}`));
  console.log(`stage64 ${label}: fails=${fails.length} blocks=${b.blocksBefore ?? "-"}->${b.blocksAfter ?? "-"}`);
}
try {
  for (const lang of ["en", "fa"]) {
    await run(`desktop-${lang}`, `${base}/?skipTour=1&guided=0&lang=${lang}`, 1280, 820, lang, `docs/screenshots/stage64-canvas-${lang}.png`);
    await run(`phone-${lang}`, `${base}/?skipTour=1&guided=0&lang=${lang}`, 390, 844, lang, `docs/screenshots/stage64-canvas-phone-${lang}.png`);
  }
} finally { server.stop(true); }
if (failures.length) { console.error("Stage 64 failures:", failures); process.exit(1); }
console.log("Stage 64 canvas power passed (EN/FA search+insert, Ctrl+D, tidy, shortcuts ?).");
