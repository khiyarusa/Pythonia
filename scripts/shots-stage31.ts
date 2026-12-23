#!/usr/bin/env bun
// Stage 31 evidence: one-screen beginner home — exactly 3 choices, no feature
// wall, learn navigation works, first project appears in recent projects (EN/FA).
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4891;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const flow = (lang: string) => `
  (async () => {
    const fails = [];
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 5000) => { const s = Date.now(); while (Date.now() - s < ms) { if (fn()) return true; await wait(80); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    const choices = document.querySelectorAll('.choice-row .choice-card');
    if (choices.length !== 3) fails.push('expected 3 home choices, got ' + choices.length);
    if (document.querySelector('.steps-grid')) fails.push('steps wall still on home');
    if (document.querySelector('[data-testid=open-tour]')) fails.push('tour CTA still competing on home');
    if (document.querySelector('[data-testid=projects-empty]')?.querySelector('button')) fails.push('empty state has duplicate button');
    const title = document.querySelector('.hero-calm h1')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa' && !/[\\u0600-\\u06FF]/.test(title)) fails.push('home title not Persian');
    if (${JSON.stringify(lang)} === 'en' && /[\\u0600-\\u06FF]/.test(title)) fails.push('EN home title has Persian');
    // New project opens wizard
    click('[data-testid=start-building]'); await wait(220);
    if (!document.querySelector('[data-testid=wizard]')) fails.push('New project did not open wizard');
    // create first project
    setVal(document.querySelector('[data-testid=wizard-name]'), 'My First App'); await wait(80);
    click('[data-testid=starter-hello]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]'); await wait(900);
    if (!document.querySelector('[data-testid=workspace]')) fails.push('workspace did not open');
    // back home and recent project card appears
    click('[data-testid=workspace-home]'); await wait(300);
    if (!document.querySelector('[data-testid="project-card-My First App"]')) fails.push('recent project card missing');
    // Learn is reachable in one click from home
    click('[data-testid=home-learn]'); await wait(300);
    if (!document.querySelector('[data-testid=learn-view]')) fails.push('Learn choice did not open learn view');
    return JSON.stringify(fails);
  })()
`;

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage31-home-${lang}.png`, 1360, 860, {
      waitMs: 600,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const fails = JSON.parse(String(res.evaluations[0] ?? "[]"));
    if (fails.length) failures.push(...fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage31 home flow ${lang}: ${fails.length} fails, ${res.errors.length} page errors`);
  }
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 31 failures:", failures);
  process.exit(1);
}
console.log("Stage 31 browser flow passed: 3-choice home, wizard, recent project, learn navigation (EN/FA)");
