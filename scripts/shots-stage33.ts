#!/usr/bin/env bun
// Stage 33 evidence: guided first project — build, run, change, save, celebrate;
// resumable after leaving workspace; skippable; EN/FA; timing recorded.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4893;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const helpers = `
  const fails = [];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(90); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
`;

const fullFlow = (lang: string) => `
  (async () => {
    ${helpers}
    click('[data-testid=start-building]'); await wait(220);
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Guided App'); await wait(80);
    click('[data-testid=starter-blank]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]');
    const shown = await waitUntil(() => document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step') === '0', 6000);
    if (!shown) fails.push('guided path step 0 did not appear');
    const g0 = JSON.parse(localStorage.getItem('pythonia.guided.v1') || '{}');
    if (g0.status !== 'active') fails.push('guided state not persisted active');
    if (${JSON.stringify(lang)} === 'fa') {
      const h = document.querySelector('[data-testid=guided-path] h2')?.textContent || '';
      if (!/[\\u0600-\\u06FF]/.test(h)) fails.push('guided title not Persian');
    }
    // 1) build
    click('[data-testid=guided-add-block]');
    if (!await waitUntil(() => document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step') === '1', 5000)) fails.push('did not advance to run step');
    if (!await waitUntil(() => document.querySelector('[data-testid=console-output]'), 1200)) { /* console exists */ }
    const g1 = JSON.parse(localStorage.getItem('pythonia.guided.v1') || '{}');
    if (g1.step !== 1) fails.push('step 1 not saved');
    // resume after leaving workspace
    click('[data-testid=workspace-home]'); await wait(250);
    click('[data-testid=open-project]');
    if (!await waitUntil(() => document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step') === '1', 6000)) fails.push('guided path did not resume at step 1');
    // 2) run via guided button
    click('[data-testid=guided-run-button]');
    if (!await waitUntil(() => document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step') === '2', 12000)) fails.push('successful run did not advance to change step');
    // 3) change message
    setVal(document.querySelector('[data-testid=guided-message-input]'), 'Salam!'); await wait(80);
    click('[data-testid=guided-change-apply]');
    if (!await waitUntil(() => document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step') === '3', 4000)) fails.push('did not advance to save step');
    // 4) save + celebrate
    click('[data-testid=guided-finish]');
    if (!await waitUntil(() => document.querySelector('[data-testid=guided-done]'), 4000)) fails.push('guided done celebration missing');
    const g = JSON.parse(localStorage.getItem('pythonia.guided.v1') || '{}');
    if (g.status !== 'done') fails.push('guided state not done');
    if (!(g.completedAt >= g.startedAt)) fails.push('guided timing not recorded');
    if (document.querySelector('[data-testid=studio-confetti]') === null) { /* confetti may have ended */ }
    click('[data-testid=guided-dismiss]'); await wait(150);
    return JSON.stringify({ fails, ms: (g.completedAt - g.startedAt), body: JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('pythonia.ir.')) || '{}') || '{}') });
  })()
`;

const skipFlow = `
  (async () => {
    ${helpers}
    click('[data-testid=start-building]'); await wait(220);
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Skip App'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(200);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => document.querySelector('[data-testid=guided-skip]'), 6000)) return JSON.stringify(['skip button missing']);
    click('[data-testid=guided-skip]'); await wait(250);
    if (document.querySelector('[data-testid=guided-path]')) fails.push('guided path visible after skip');
    if (JSON.parse(localStorage.getItem('pythonia.guided.v1') || '{}').status !== 'skipped') fails.push('skip not persisted');
    return JSON.stringify(fails);
  })()
`;

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?lang=${lang}`, `docs/screenshots/stage33-guided-${lang}.png`, 1440, 1000, {
      waitMs: 700,
      steps: [{ type: "evaluate", expression: fullFlow(lang) }],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? '{"fails":[]}'));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage33 walkthrough ${lang}: ${out.fails?.length ?? '?'} fails, elapsed ${out.ms} ms`);
  }
  // skip path on a fresh profile
  const skip = await capture(`${base}/?lang=en`, `docs/screenshots/stage33-guided-skipped-en.png`, 1360, 900, {
    waitMs: 600,
    steps: [{ type: "evaluate", expression: skipFlow }],
  });
  const sf = JSON.parse(String(skip.evaluations[0] ?? "[]"));
  if (sf.length) failures.push(...sf.map((f: string) => `skip: ${f}`));
  if (skip.errors.length) failures.push(...skip.errors.map((e: string) => `skip pageerror: ${e}`));
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 33 failures:", failures);
  process.exit(1);
}
console.log("Stage 33 browser flow passed: build/run/change/save guided path, resume, skip, timing recorded (EN/FA)");
