#!/usr/bin/env bun
// Stage 24 browser evidence: hot reload, inline output bubbles, live variable
// inspector, time-travel timeline, REPL playground and beginner profiler (EN/FA).
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";
import { closeAllReplSessions } from "../packages/core/src/repl";

const server = startServer(4889);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4889";

const setup = `
  window.__fails = [];
  window.__check = (cond, msg) => { if (!cond) window.__fails.push(msg); };
  window.__wait = (ms) => new Promise(r => setTimeout(r, ms));
  window.__waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await __wait(70); } return false; };
  window.__setVal = (el, v) => { const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'INPUT' && el.type === 'range' ? HTMLInputElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  true;
`;

const buildProject = (name: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=start-building]'); await __wait(220);
    __setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await __wait(100);
    click('[data-testid=starter-blank]'); await __wait(100);
    click('[data-testid=wizard-create]'); await __wait(250);
    click('[data-testid=wizard-open-workspace]'); await __wait(1400);
    const ws = window.__pythoniaWorkspace;
    const mk = (type, fields = {}) => {
      const b = ws.newBlock(type); b.initSvg(); b.render();
      for (const [k, v] of Object.entries(fields)) b.setFieldValue(v, k);
      return b;
    };
    const num = mk('py_number', { NUM: '3' });
    const assign = mk('py_assign', { NAME: 'x' });
    assign.getInput('VALUE').connection.connect(num.outputConnection);
    const v = mk('py_var', { NAME: 'x' });
    const pr = mk('py_print');
    pr.getInput('VALUE').connection.connect(v.outputConnection);
    assign.nextConnection.connect(pr.previousConnection);
    window.__testIds = { num: num.id, assign: assign.id, print: pr.id };
    await __wait(700);
    try { ws.zoomToFit(); } catch {}
    return JSON.stringify(window.__fails);
  })()
`;

const runHotReload = `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    __check(!!document.querySelector('[data-testid=hot-reload-toggle]'), 'hot reload toggle missing');
    click('[data-testid=hot-reload-toggle]'); await __wait(120);
    __check(document.querySelector('[data-testid=hot-reload-toggle]')?.getAttribute('aria-pressed') === 'true', 'hot reload did not turn on');
    __check(localStorage.getItem('pythonia.hotReload') === 'on', 'hot reload setting not persisted');

    click('[data-testid=run-button]');
    let ok = await __waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited' && (document.querySelector('[data-testid=console-output]')?.textContent || '').includes('3'), 12000);
    __check(ok, 'initial run did not print 3');
    ok = await __waitUntil(() => (document.querySelector('[data-testid=inline-output-bubble]')?.textContent || '').includes('3'), 12000);
    __check(ok, 'inline output bubble missing after run');

    const ws = window.__pythoniaWorkspace;
    const numBlock = ws.getBlockById(window.__testIds.num);
    numBlock.setFieldValue('7', 'NUM');
    ok = await __waitUntil(() => {
      const status = document.querySelector('[data-testid=runner-status]')?.dataset.status;
      const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
      return status === 'exited' && out.includes('7') && !out.includes('3');
    }, 15000);
    __check(ok, 'hot reload did not rerun with 7: ' + (document.querySelector('[data-testid=console-output]')?.textContent || ''));
    ok = await __waitUntil(() => (document.querySelector('[data-testid=inline-output-bubble]')?.textContent || '').includes('7'), 12000);
    __check(ok, 'inline output bubble did not update to 7');

    ok = await __waitUntil(() => {
      const vars = [...document.querySelectorAll('[data-testid=live-var]')].map(el => el.textContent || '');
      return vars.some(v => v.includes('x') && v.includes('7'));
    }, 12000);
    if (!ok) {
      click('[data-testid=live-refresh]');
      ok = await __waitUntil(() => [...document.querySelectorAll('[data-testid=live-var]')].some(el => (el.textContent || '').includes('7')), 12000);
    }
    __check(ok, 'live variable inspector did not show x = 7');
    return JSON.stringify(window.__fails);
  })()
`;

const checkDebugTimeline = `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=debug-open]');
    let ok = await __waitUntil(() => document.querySelector('[data-testid=debug-step]')?.dataset.total >= '2', 12000);
    __check(ok, 'debug trace did not load');
    const slider = document.querySelector('[data-testid=debug-timeline]');
    __check(!!slider, 'time-travel timeline missing');
    const last = slider ? Number(slider.getAttribute('max') || '0') : 0;
    __check(last >= 1, 'timeline has no range');
    if (slider) { __setVal(slider, String(last)); await __wait(200); }
    ok = await __waitUntil(() => document.querySelector('[data-testid=debug-step]')?.dataset.step === String(last + 1), 3000);
    __check(ok, 'timeline did not jump to last step');
    const xVar = [...document.querySelectorAll('[data-testid=debug-var]')].find(el => (el.textContent || '').includes('x'));
    __check(!!xVar && (xVar.textContent || '').includes('7'), 'debugger did not show x = 7 at last step');
    __check(xVar?.getAttribute('data-changed') === 'true', 'changed variable not highlighted');
    if (slider) { __setVal(slider, '0'); await __wait(200); }
    ok = await __waitUntil(() => document.querySelector('[data-testid=debug-step]')?.dataset.step === '1', 3000);
    __check(ok, 'time-travel back to step 1 failed');
    click('[data-testid=debug-close]'); await __wait(200);
    return JSON.stringify(window.__fails);
  })()
`;

const checkRepl = (lang: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=repl-open]');
    let ok = await __waitUntil(() => document.querySelector('[data-testid=repl-input]') && !document.querySelector('[data-testid=repl-input]').disabled, 12000);
    __check(ok, 'REPL input never became ready');
    const title = document.querySelector('#repl-title')?.textContent || '';
    __check(${JSON.stringify(lang)} === 'fa' ? /[\u0600-\u06FF]/.test(title) : title.includes('REPL'), 'REPL title not localized: ' + title);
    const input = document.querySelector('[data-testid=repl-input]');
    __setVal(input, 'x = 5'); await __wait(60);
    click('[data-testid=repl-run]');
    ok = await __waitUntil(() => [...document.querySelectorAll('[data-testid=repl-var]')].some(el => (el.textContent || '').includes('5')), 10000);
    __check(ok, 'REPL did not keep variable x = 5');
    __setVal(input, 'x * 2'); await __wait(60);
    click('[data-testid=repl-run]');
    ok = await __waitUntil(() => (document.querySelector('[data-testid=repl-result]')?.textContent || '').trim() === '10', 10000);
    __check(ok, 'REPL result x * 2 was not 10');
    __setVal(input, '1 / 0'); await __wait(60);
    click('[data-testid=repl-run]');
    ok = await __waitUntil(() => (document.querySelector('[data-testid=repl-error]')?.textContent || '').includes('ZeroDivisionError'), 10000);
    __check(ok, 'REPL error not friendly');
    click('[data-testid=repl-close]'); await __wait(250);
    __check(!document.querySelector('[data-testid=repl-dialog]'), 'REPL dialog did not close');
    return JSON.stringify(window.__fails);
  })()
`;

const checkProfiler = `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=profile-open]');
    let ok = await __waitUntil(() => document.querySelectorAll('[data-testid=profile-row]').length > 0 && !document.querySelector('[data-testid=profile-loading]'), 12000);
    __check(ok, 'profiler did not produce rows');
    const row = document.querySelector('[data-testid=profile-row]');
    __check(!!row, 'profile row missing');
    const bar = document.querySelector('[data-testid=profile-bar]');
    __check(!!bar && Number(bar.dataset.percent || '0') > 0, 'profile bar width/percent missing');
    __check(!!document.querySelector('[data-testid=profile-total]'), 'profile total time missing');
    const title = document.querySelector('#profile-title')?.textContent || '';
    __check(/[\u0600-\u06FF]/.test(title), 'profiler title should be Persian check placeholder');
    click('[data-testid=profile-close]'); await __wait(250);
    return JSON.stringify(window.__fails);
  })()
`;

let failures: string[] = [];
try {
  for (const [lang, name] of [["en", "Live Lab"], ["fa", "آزمایشگاه زنده"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage24-live-${lang}.png`, 1440, 1050, {
      waitMs: 700,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: buildProject(name) },
        { type: "evaluate", expression: runHotReload },
        { type: "evaluate", expression: checkDebugTimeline },
        { type: "evaluate", expression: checkRepl(lang) },
        { type: "evaluate", expression: `(async () => {
          const click = (sel) => document.querySelector(sel)?.click();
          click('[data-testid=profile-open]');
          const ok = await __waitUntil(() => document.querySelectorAll('[data-testid=profile-row]').length > 0 && !document.querySelector('[data-testid=profile-loading]'), 12000);
          __check(ok, 'profiler did not produce rows');
          const bar = document.querySelector('[data-testid=profile-bar]');
          __check(!!bar && Number(bar.dataset.percent || '0') > 0, 'profile bar percent missing');
          __check(!!document.querySelector('[data-testid=profile-total]'), 'profile total missing');
          const title = document.querySelector('#profile-title')?.textContent || '';
          if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(title), 'profiler title not Persian: ' + title);
          else __check(title.includes('profiler'), 'profiler title not English: ' + title);
          click('[data-testid=profile-close]'); await __wait(250);
          await __wait(450);
          return JSON.stringify(window.__fails);
        })()` },
      ],
    });
    const last = res.evaluations[res.evaluations.length - 1];
    // Earlier evaluated checks return only their own __fails; combine all failures.
    let allFails = new Set<string>();
    for (const ev of res.evaluations.slice(1)) {
      try {
        const parsed = JSON.parse(String(ev));
        if (Array.isArray(parsed)) for (const m of parsed) allFails.add(m);
      } catch { /* ignore non-JSON evaluate results */ }
    }
    for (const m of allFails) failures.push(`${lang}: ${m}`);
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage24 flow ${lang}: ${res.errors.length} page errors, ${allFails.size} failed checks`);

    // Extra REPL screenshot per language.
    const replShot = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage24-repl-${lang}.png`, 1440, 1000, {
      waitMs: 650,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: `(async () => {
          const click = (sel) => document.querySelector(sel)?.click();
          click('[data-testid=start-building]'); await __wait(220);
          __setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name + " REPL")}); await __wait(100);
          click('[data-testid=starter-blank]'); await __wait(100);
          click('[data-testid=wizard-create]'); await __wait(250);
          click('[data-testid=wizard-open-workspace]'); await __wait(1300);
          click('[data-testid=repl-open]');
          await __waitUntil(() => document.querySelector('[data-testid=repl-input]') && !document.querySelector('[data-testid=repl-input]').disabled, 12000);
          document.querySelector('[data-testid=repl-quick1]')?.click(); await __wait(450);
          __setVal(document.querySelector('[data-testid=repl-input]'), 'x * 2'); await __wait(80);
          document.querySelector('[data-testid=repl-run]')?.click(); await __wait(500);
          return true;
        })()` },
      ],
    });
    if (replShot.errors.length) failures.push(...replShot.errors.map((e: string) => `${lang} repl pageerror: ${e}`));
  }
} finally {
  closeAllReplSessions();
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 24 failures:", [...new Set(failures)]);
  process.exit(1);
}
console.log("Stage 24 flow passed: hot reload, inline bubbles, live inspector, time travel, REPL parity, profiler (EN/FA)");
