#!/usr/bin/env bun
// Stage 04 screenshots + real-browser checks for validator diagnostics and fixes.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4741);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4741";

function flow(projectName: string): string {
  return `
    (async () => {
      const failures = [];
      const assert = (cond, msg) => { if (!cond) failures.push(msg); };
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const setVal = (el, v) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
      click('[data-testid=start-building]'); await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(projectName)}); await wait(100);
      click('[data-testid=starter-blank]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1200);

      // add helper.py via the tree dialog
      click('[data-testid=add-file]'); await wait(200);
      setVal(document.querySelector('[data-testid=tree-name-input]'), 'helper'); await wait(120);
      click('[data-testid=tree-confirm]'); await wait(900);
      assert(!!document.querySelector('[data-testid=workspace]'), 'workspace missing');

      // helper.py: add an import block for main
      let search = document.querySelector('[data-testid=block-search]');
      setVal(search, 'import'); await wait(250);
      let res = document.querySelector('[data-testid=search-result][data-type=py_import]');
      assert(!!res, 'search did not find py_import');
      res.click(); await wait(550);
      let ws = window.__pythoniaWorkspace;
      let imp = ws.getAllBlocks(false).find(b => b.type === 'py_import');
      assert(!!imp, 'import block not added to helper');
      imp.setFieldValue('main', 'MODULE');
      await wait(700);

      // select main.py and add an import block for helper -> circular import
      const mainNode = [...document.querySelectorAll('[data-testid=tree-node]')].find(n => n.dataset.name === 'main');
      click('[data-testid=tree-node][data-node-id="' + mainNode.dataset.nodeId + '"]');
      await wait(900);
      search = document.querySelector('[data-testid=block-search]');
      setVal(search, 'import'); await wait(250);
      res = document.querySelector('[data-testid=search-result][data-type=py_import]');
      assert(!!res, 'search did not find py_import on main');
      res.click(); await wait(550);
      ws = window.__pythoniaWorkspace;
      imp = ws.getAllBlocks(false).find(b => b.type === 'py_import');
      assert(!!imp, 'import block not added to main');
      imp.setFieldValue('helper', 'MODULE');
      await wait(900);

      assert(!!document.querySelector('[data-testid=problems-panel]'), 'problems panel missing');
      const cycle = document.querySelector('[data-testid=diagnostic-circular-import]');
      assert(!!cycle, 'circular import diagnostic missing');
      assert(cycle?.dataset.severity === 'error', 'circular diagnostic is not an error');
      const panelText = document.querySelector('[data-testid=problems-panel]')?.textContent || '';
      assert(panelText.includes('main.py') && panelText.includes('helper.py'), 'cycle paths missing in panel');
      assert(!!document.querySelector('[data-testid=apply-fix]'), 'one-click fix button missing');
      window.__stage04 = { ready: true };
      return JSON.stringify(failures);
    })()
  `;
}

let failures: string[] = [];
try {
  for (const [lang, name] of [["en", "Validator Lab"], ["fa", "آزمایش اعتبارسنجی"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}&wizard=1`, `docs/screenshots/stage04-validator-${lang}.png`, 1360, 1040, {
      evaluate: flow(name),
      waitMs: 1500,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage04-validator-" + lang);
  }

  // Apply fix end-to-end in EN
  const fixFlow = flow("Fix It Now").replace(
    'window.__stage04 = { ready: true };',
    `document.querySelector('[data-testid=apply-fix]').click();
     await wait(900);
     assert(!document.querySelector('[data-testid=diagnostic-circular-import]'), 'cycle diagnostic still present after fix');
     assert(!document.querySelector('[data-testid=problems-panel]'), 'problems panel still shown after fix');
     const toggle = document.querySelector('[data-testid=problems-toggle]')?.textContent || '';
     assert(toggle.includes('No problems'), 'clean state not shown: ' + toggle);
     const ws2 = window.__pythoniaWorkspace;
     assert(ws2.getAllBlocks(false).length === 0, 'editor did not sync after external fix, blocks=' + ws2.getAllBlocks(false).length);
     const projects = JSON.parse(localStorage.getItem('pythonia.projects'));
     const ir = JSON.parse(localStorage.getItem('pythonia.ir.' + projects[0].id));
     const mainFile = ir.tree.find(n => n.kind === 'file' && n.name === 'main');
     assert(mainFile && mainFile.body.length === 0, 'fixed file still has import in saved IR');`,
  );
  const e2e = await capture(`${base}/?skipTour=1&wizard=1`, "/tmp/opencode/e2e-stage04.png", 1360, 1040, {
    evaluate: fixFlow,
    waitMs: 1500,
  });
  failures.push(...JSON.parse(e2e.evaluate ?? "[]"));
  if (e2e.errors.length) failures.push(...e2e.errors.map((e: string) => "pageerror: " + e));
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 04 failures:", failures);
  process.exit(1);
}
console.log("Stage 04 browser flow passed: import blocks sync to IR, circular import detected with paths in EN+FA, one-click fix breaks loop, editor syncs externally, IR cleaned");
