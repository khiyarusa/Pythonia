#!/usr/bin/env bun
// Stage 42 evidence: simple 4-step flow, whole-project undo/redo, autosave
// journal, fix-all wiring, cleaner workspace; EN/FA screenshots.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4912;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const flow = (lang: string) => `
  (async () => {
    const fails = [];
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 9000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 7000)) return JSON.stringify({ fails: ['wizard did not load'] });
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Flow Lab'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(200);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=flow-strip]'), 9000)) fails.push('flow strip missing');
    const strip = document.querySelector('[data-testid=flow-strip]');
    if (!['build','run'].includes(strip?.getAttribute('data-step') || '')) fails.push('expected build/run step, got ' + strip?.getAttribute('data-step'));
    if ((document.querySelector('[data-testid=flow-hint]')?.textContent || '').trim().length < 5) fails.push('flow hint missing');
    // Run step opens console overlay
    click('[data-testid=flow-step-run]'); await wait(150);
    if (document.querySelector('[data-drawer-panel=console]')?.getAttribute('data-open') !== '1') fails.push('run step did not open console drawer');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(120);
    // Add a file via Files drawer, then whole-project undo/redo
    click('[data-testid=drawer-files]'); await wait(150);
    click('[data-testid=add-file]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=tree-name-input]'), 3000)) fails.push('name dialog missing');
    setVal(document.querySelector('[data-testid=tree-name-input]'), 'extra'); await wait(60);
    click('[data-testid=tree-confirm]'); await wait(250);
    const beforeUndo = document.querySelectorAll('[data-testid=tree-node]').length;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(120);
    if (document.querySelector('[data-testid=undo-project]')?.disabled) fails.push('undo button stayed disabled');
    click('[data-testid=undo-project]'); await wait(200);
    const afterUndo = document.querySelectorAll('[data-testid=tree-node]').length;
    if (afterUndo >= beforeUndo) fails.push('undo did not remove file: ' + beforeUndo + ' -> ' + afterUndo);
    if (document.querySelector('[data-testid=redo-project]')?.disabled) fails.push('redo button not enabled');
    click('[data-testid=redo-project]'); await wait(200);
    const afterRedo = document.querySelectorAll('[data-testid=tree-node]').length;
    if (afterRedo !== beforeUndo) fails.push('redo did not restore file: ' + afterRedo);
    // Autosave journal exists
    const keys = Object.keys(localStorage);
    if (!keys.some(k => k.startsWith('pythonia.ir.journal.'))) fails.push('autosave journal missing');
    if (!keys.some(k => k.startsWith('pythonia.ir.'))) fails.push('project save missing');
    if (${JSON.stringify(lang)} === 'fa') {
      if (!/[\\u0600-\\u06FF]/.test(document.querySelector('[data-testid=flow-strip]')?.textContent || '')) fails.push('flow strip not Persian');
    }
    // clean view for screenshot: close files drawer, stay on canvas
    if (document.querySelector('[data-drawer-panel=files]')?.getAttribute('data-open') === '1') click('[data-testid=drawer-close]');
    await wait(200);
    return JSON.stringify({ fails, step: strip?.getAttribute('data-step'), files: afterRedo });
  })()
`;
let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage42-simple-flow-${lang}.png`, 1440, 900, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage42 flow ${lang}: step=${out.step} files=${out.files} fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
} finally { server.stop(true); }
if (failures.length) { console.error("Stage 42 failures:", failures); process.exit(1); }
console.log("Stage 42 simple & strong core passed (EN/FA)");
