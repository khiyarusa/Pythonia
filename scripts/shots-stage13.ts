#!/usr/bin/env bun
// Stage 13 screenshots + browser checks: Learn view, lesson modal, quest modal, workspace hints, progress.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4831);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4831";

const helpers = `
  const failures = [];
  const assert = (cond, msg) => { if (!cond) failures.push(msg); };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 10000) => { const s = Date.now(); while (Date.now() - s < ms) { if (fn()) return true; await wait(90); } return false; };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
`;

function learnFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=nav-learn]'); await wait(500);
      assert(!!document.querySelector('[data-testid=learn-view]'), 'learn view missing');
      assert(document.querySelectorAll('[data-testid^=quest-card-]').length === 4, 'expected 4 quest cards');
      assert(document.querySelectorAll('[data-testid^=lesson-card-]').length >= 5, 'expected 5 lesson cards');
      assert((document.querySelector('[data-testid=learn-xp]')?.textContent || '').includes('0'), 'initial xp should be 0');
      ${lang === "fa" ? `assert((document.querySelector('.learn-page h1')?.textContent || '').includes('آموزش'), 'Persian title missing');` : `assert((document.querySelector('.learn-page h1')?.textContent || '').includes('Learn'), 'English title missing');`}
      return JSON.stringify(failures);
    })()
  `;
}

function lessonFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=nav-learn]'); await wait(450);
      click('[data-testid=lesson-start-first-10-minutes]'); await wait(300);
      assert(!!document.querySelector('[data-testid=lesson-modal]'), 'lesson modal missing');
      const t1 = document.querySelector('[data-testid=lesson-slide-title]')?.textContent || '';
      assert(t1.length > 2, 'lesson title missing');
      click('[data-testid=lesson-next]'); await wait(300);
      const t2 = document.querySelector('[data-testid=lesson-slide-title]')?.textContent || '';
      assert(t2 !== t1, 'lesson did not advance');
      assert(!!document.querySelector('.lesson-tip') || document.querySelectorAll('.lesson-modal .dot').length >= 4, 'lesson content missing');
      return JSON.stringify(failures);
    })()
  `;
}

function questFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=nav-learn]'); await wait(450);
      click('[data-testid=quest-open-first-steps]'); await wait(300);
      assert(!!document.querySelector('[data-testid=quest-modal]'), 'quest modal missing');
      assert(document.querySelectorAll('.quest-task').length >= 3, 'quest tasks missing');
      assert(!!document.querySelector('[data-testid=quest-go-create-project]'), 'show-me action missing');
      return JSON.stringify(failures);
    })()
  `;
}

function workspaceHintFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=start-building]'); await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), ${lang === "fa" ? "'پروژه راهنما'" : "'Hint Lab'"}); await wait(100);
      click('[data-testid=starter-hello]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1300);
      assert(!!document.querySelector('[data-testid=hint-bar]'), 'hint bar missing');
      const h1 = document.querySelector('[data-testid=hint-bar] p')?.textContent || '';
      assert(h1.length > 15, 'hint text too short');
      click('[data-testid=hint-next]'); await wait(250);
      const h2 = document.querySelector('[data-testid=hint-bar] p')?.textContent || '';
      assert(h2 !== h1, 'next hint did not change text');
      return JSON.stringify(failures);
    })()
  `;
}

const progressFlow = `
  (async () => {
    ${helpers}
    click('[data-testid=nav-learn]'); await wait(450);
    click('[data-testid=quest-open-first-steps]'); await wait(300);
    click('[data-testid=quest-go-create-project]'); await wait(350);
    assert(!!document.querySelector('[data-testid=wizard]'), 'Show me did not open the wizard');
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Quest Lab'); await wait(100);
    click('[data-testid=starter-hello]'); await wait(100);
    click('[data-testid=wizard-create]'); await wait(250);
    click('[data-testid=wizard-open-workspace]'); await wait(1300);
    assert(!!document.querySelector('[data-testid=hint-bar]'), 'hint bar missing in workspace');
    const hint1 = document.querySelector('[data-testid=hint-bar] p')?.textContent || '';

    // edit block value in main.py
    const ws = window.__pythoniaWorkspace;
    const tb = ws.getAllBlocks(false).find(b => b.type === 'py_text');
    assert(!!tb, 'py_text block missing');
    tb.setFieldValue('Hi from Quest', 'TEXT');
    await wait(650);
    const codeNow = [...document.querySelectorAll('[data-testid=code-line]')].map(l => l.textContent).join('\\n');
    assert(codeNow.includes('Hi from Quest'), 'block edit did not update live code');

    // add a helper file
    click('[data-testid=add-file]'); await wait(200);
    setVal(document.querySelector('[data-testid=tree-name-input]'), 'helper'); await wait(100);
    click('[data-testid=tree-confirm]'); await wait(900);

    // select main.py again and run it
    const mainNode = [...document.querySelectorAll('[data-testid=tree-node]')].find(n => n.dataset.name === 'main');
    click('[data-testid=tree-node][data-node-id="' + mainNode.dataset.nodeId + '"]'); await wait(900);
    click('[data-testid=run-button]');
    assert(await waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited'), 'program did not finish');
    assert(document.querySelector('[data-testid=runner-status]')?.dataset.exit === '0', 'program failed');
    const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
    assert(out.includes('Hi from Quest'), 'edited greeting missing from output: ' + out);
    await wait(300);
    const hintAfterRun = document.querySelector('[data-testid=hint-bar] p')?.textContent || '';
    assert(hintAfterRun !== hint1, 'hint did not react to progress');

    // export downloads zip -> records export-project
    window.__downloads = [];
    URL.createObjectURL = () => 'blob:captured';
    URL.revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = function () { window.__downloads.push(this.download); };
    click('[data-testid=export-open]'); await wait(350);
    click('[data-testid=export-zip]'); await wait(350);
    assert(window.__downloads.length === 1 && window.__downloads[0].endsWith('.zip'), 'zip download not triggered');
    click('[data-testid=export-close]'); await wait(250);

    const prog = JSON.parse(localStorage.getItem('pythonia.progress.v1') || '{}');
    for (const ev of ['create-project', 'add-file', 'edit-blocks', 'run-program', 'export-project']) {
      assert(!!prog.events?.[ev], 'progress event missing: ' + ev);
    }

    // learn view reflects xp and completes quest 1
    click('[data-testid=nav-learn]'); await wait(500);
    const xp = parseInt(document.querySelector('[data-testid=learn-xp] strong')?.textContent || '0', 10);
    assert(xp >= 75, 'xp too low after actions: ' + xp);
    assert(document.querySelector('[data-testid=quest-card-first-steps]')?.classList.contains('complete'), 'first quest should be complete');
    assert(!document.querySelector('[data-testid=quest-card-run-and-share]')?.classList.contains('complete'), 'run-and-share should still need the tour');
    const xpAmount = xp;

    // finish a lesson and verify persistent completion
    click('[data-testid=lesson-start-choices-and-loops]'); await wait(250);
    const dots = document.querySelectorAll('[data-testid=lesson-modal] .dots .dot').length;
    for (let i = 0; i < dots - 1; i++) { click('[data-testid=lesson-next]'); await wait(180); }
    click('[data-testid=lesson-finish]'); await wait(350);
    const prog2 = JSON.parse(localStorage.getItem('pythonia.progress.v1') || '{}');
    assert(!!prog2.lessons?.['choices-and-loops'], 'lesson completion not saved');
    assert(document.querySelector('[data-testid=lesson-card-choices-and-loops]')?.classList.contains('done'), 'lesson card not marked done');
    // reload-free summary should still show lesson done; xp unchanged
    assert((document.querySelector('[data-testid=learn-summary]')?.textContent || '').includes(String(xpAmount)), 'xp changed unexpectedly after lesson');
    return JSON.stringify(failures);
  })()
`;

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const specs: Array<[string, string]> = [
      [`stage13-learn-${lang}`, learnFlow(lang)],
      [`stage13-lesson-${lang}`, lessonFlow(lang)],
      [`stage13-quest-${lang}`, questFlow(lang)],
      [`stage13-workspace-hint-${lang}`, workspaceHintFlow(lang)],
    ];
    for (const [name, flow] of specs) {
      const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/${name}.png`, 1440, 1050, {
        evaluate: flow,
        waitMs: 1400,
      });
      failures.push(...JSON.parse(res.evaluate ?? "[]"));
      if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
      console.log("saved", name);
    }
  }
  const progRes = await capture(`${base}/?skipTour=1`, "docs/screenshots/stage13-progress-en.png", 1440, 1050, {
    evaluate: progressFlow,
    waitMs: 1300,
  });
  failures.push(...JSON.parse(progRes.evaluate ?? "[]"));
  if (progRes.errors.length) failures.push(...progRes.errors.map((e: string) => "pageerror: " + e));
  console.log("saved stage13-progress-en");
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 13 failures:", failures);
  process.exit(1);
}
console.log("Stage 13 browser flow passed: learn view EN/FA, lesson slides, quest modal, contextual hint bar + cycling, real actions record progress events, quest completes + XP + lesson completion persisted");
