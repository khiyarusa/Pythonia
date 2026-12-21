#!/usr/bin/env bun
// Stage 14 screenshots + browser checks: visual debugger and tests/pytest dialog.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4841);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4841";

const helpers = `
  const failures = [];
  const assert = (cond, msg) => { if (!cond) failures.push(msg); };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { if (fn()) return true; await wait(100); } return false; };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
`;

function debugFlow(name: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=start-building]'); await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await wait(100);
      click('[data-testid=starter-data]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1300);
      click('[data-testid=debug-open]'); await wait(250);
      assert(!!document.querySelector('[data-testid=debug-dialog]'), 'debug dialog missing');
      assert(await waitUntil(() => !!document.querySelector('[data-testid=debug-step]') && !document.querySelector('[data-testid=debug-loading]')), 'debug trace did not load');
      const stepEl = () => document.querySelector('[data-testid=debug-step]');
      const totalSteps = parseInt(stepEl()?.dataset.total || '0', 10);
      assert(totalSteps >= 5, 'expected multiple trace steps, got ' + totalSteps);
      assert(document.querySelectorAll('[data-testid=debug-code-line]').length >= 5, 'debug code lines missing');
      // step forward once and back
      click('[data-testid=debug-next]'); await wait(150);
      assert(parseInt(stepEl()?.dataset.step || '0', 10) === 2, 'next step did not advance: ' + stepEl()?.dataset.step);
      click('[data-testid=debug-back]'); await wait(150);
      assert(parseInt(stepEl()?.dataset.step || '0', 10) === 1, 'back step failed: ' + stepEl()?.dataset.step);
      // breakpoint on line 4 and jump to it
      const line4 = [...document.querySelectorAll('[data-testid=debug-code-line]')].find(l => l.dataset.line === '4');
      assert(!!line4, 'line 4 missing in debug code');
      line4.click(); await wait(150);
      assert(document.querySelector('[data-testid=debug-code-line][data-line="4"]')?.classList.contains('breakpoint'), 'breakpoint not set');
      click('[data-testid=debug-next-breakpoint]'); await wait(200);
      const activeAfterBp = document.querySelector('[data-testid=debug-code-line].active');
      assert(activeAfterBp?.dataset.line === '4', 'next breakpoint did not jump to line 4: ' + activeAfterBp?.dataset.line);
      // jump to last step to inspect final variables & output
      click('[data-testid=debug-last]'); await wait(250);
      const varsText = document.querySelector('[data-testid=debug-vars]')?.textContent || '';
      assert(varsText.includes('total'), 'total variable missing: ' + varsText);
      assert(varsText.includes('14'), 'total value 14 missing: ' + varsText);
      assert(varsText.includes('numbers'), 'numbers variable missing');
      const out = document.querySelector('[data-testid=debug-output]')?.textContent || '';
      assert(out.includes('Total: 14'), 'debug output missing Total: 14: ' + out);
      assert(!!document.querySelector('[data-testid=debug-code-line].active'), 'no active code line');
      return JSON.stringify(failures);
    })()
  `;
}

function testsFlow(name: string, query: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=start-building]'); await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await wait(100);
      click('[data-testid=starter-hello]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1300);

      // search finds testing block with example
      const search = document.querySelector('[data-testid=block-search]');
      setVal(search, ${JSON.stringify(query)}); await wait(300);
      const hits = [...document.querySelectorAll('[data-testid=search-result]')];
      assert(hits.some(r => r.dataset.type === 'py_assert' || r.dataset.type === 'py_test'), 'search missing testing blocks: ' + hits.map(r => r.dataset.type).join(','));
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await wait(150);

      click('[data-testid=tests-open]'); await wait(300);
      assert(!!document.querySelector('[data-testid=tests-dialog]'), 'tests dialog missing');
      assert(!!document.querySelector('[data-testid=tests-empty]'), 'tests empty state missing');
      assert(!!document.querySelector('[data-testid=tests-add-sample]'), 'add sample button missing');
      click('[data-testid=tests-add-sample]'); await wait(500);
      assert(!!document.querySelector('[data-testid=tests-list]'), 'tests list missing after adding sample');
      assert((document.querySelector('[data-testid=tests-inventory]')?.textContent || '').includes('2'), 'inventory should show 2 tests');
      click('[data-testid=tests-run]'); await wait(200);
      assert(await waitUntil(() => !!document.querySelector('[data-testid=tests-summary]')), 'tests results did not appear');
      const summary = document.querySelector('[data-testid=tests-summary]');
      assert(summary?.classList.contains('ok'), 'tests summary not ok: ' + summary?.textContent);
      assert((summary?.textContent || '').includes('2'), 'summary missing passed count');
      const rows = [...document.querySelectorAll('.test-result')];
      assert(rows.length === 2 && rows.every(r => r.dataset.status === 'passed'), 'test rows not all passed');
      assert(!!document.querySelector('[data-testid=test-result-test_addition]') && !!document.querySelector('[data-testid=test-result-test_text]'), 'test row ids missing');

      // the generated test file loads as real test + assert blocks
      const testNode = [...document.querySelectorAll('[data-testid=tree-node]')].find(n => n.dataset.name === 'test_main');
      assert(!!testNode, 'test_main file block missing');
      click('[data-testid=tree-node][data-node-id="' + testNode.dataset.nodeId + '"]'); await wait(1000);
      const ws = window.__pythoniaWorkspace;
      const types = new Set(ws.getAllBlocks(false).map(b => b.type));
      assert(types.has('py_test'), 'py_test block missing: ' + [...types].join(','));
      assert(types.has('py_assert'), 'py_assert block missing');
      assert(types.has('py_compare'), 'py_compare block missing inside assert');
      const code = [...document.querySelectorAll('[data-testid=code-line]')].map(l => l.textContent).join('\\n');
      assert(code.includes('def test_addition():'), 'generated test_addition missing: ' + code);
      assert(code.includes('assert 1 + 1 == 2'), 'generated assert missing');
      assert(code.includes('def test_text():'), 'generated test_text missing');
      return JSON.stringify(failures);
    })()
  `;
}

let failures: string[] = [];
try {
  for (const [lang, name] of [["en", "Debug Lab"], ["fa", "آزمایشگاه اشکال‌زدایی"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}&wizard=1`, `docs/screenshots/stage14-debug-${lang}.png`, 1440, 1100, {
      evaluate: debugFlow(name),
      waitMs: 1600,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage14-debug-" + lang);
  }
  for (const [lang, name, query] of [["en", "Tests Lab", "assert"], ["fa", "آزمایشگاه آزمون", "آزمون"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}&wizard=1`, `docs/screenshots/stage14-tests-${lang}.png`, 1440, 1100, {
      evaluate: testsFlow(name, query),
      waitMs: 1600,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage14-tests-" + lang);
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 14 failures:", failures);
  process.exit(1);
}
console.log("Stage 14 browser flow passed: visual debugger steps/back/breakpoints/variables/output in EN+FA; tests dialog adds sample, runs 2 tests, passes, and generated test file loads as py_test/py_assert blocks with live assert code");
