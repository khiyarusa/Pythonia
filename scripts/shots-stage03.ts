#!/usr/bin/env bun
// Stage 03 screenshots + real browser checks for the Blockly block editor.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4731;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

async function openStarter(name: string, starter: string, extra = ""): Promise<string> {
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
      click('[data-testid=start-building]');
      await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)});
      await wait(100);
      click('[data-testid=starter-${starter}]');
      await wait(100);
      click('[data-testid=wizard-create]');
      await wait(250);
      click('[data-testid=wizard-open-workspace]');
      await wait(1200);
      ${extra}
      return JSON.stringify(failures);
    })()
  `;
}

let failures: string[] = [];

try {
  // EN screenshot with data starter (rich blocks: assign, list, for, math, print)
  const enRes = await capture(`${base}/?skipTour=1&wizard=1`, "docs/screenshots/stage03-editor-en.png", 1360, 900, {
    evaluate: await openStarter("Data Playground", "data", `
      const ws = window.__pythoniaWorkspace;
      assert(!!ws, 'blockly workspace not exposed');
      const blocks = ws.getAllBlocks(false);
      assert(blocks.length >= 8, 'expected data starter blocks, got ' + blocks.length);
      assert(blocks.some(b => b.type === 'py_for'), 'for block missing');
      assert(blocks.some(b => b.type === 'py_list'), 'list block missing');
      assert(!!document.querySelector('[data-testid=minimap]'), 'minimap missing');
    `),
    waitMs: 1300,
  });
  failures.push(...JSON.parse(enRes.evaluate ?? "[]"));
  if (enRes.errors.length) failures.push(...enRes.errors.map((e: string) => "pageerror: " + e));
  console.log("saved stage03-editor-en");

  // FA screenshot (fresh profile, RTL)
  const faRes = await capture(`${base}/?skipTour=1&lang=fa&wizard=1`, "docs/screenshots/stage03-editor-fa.png", 1360, 900, {
    evaluate: await openStarter("زمین بازی داده", "data", `
      const ws = window.__pythoniaWorkspace;
      assert(!!ws, 'blockly workspace missing in FA');
      // search in Persian finds the print block
      const search = document.querySelector('[data-testid=block-search]');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(search, 'چاپ');
      search.dispatchEvent(new Event('input', { bubbles: true }));
      await wait(250);
      const results = [...document.querySelectorAll('[data-testid=search-result]')];
      assert(results.some(r => r.dataset.type === 'py_print'), 'Persian search did not find print block');
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    `),
    waitMs: 1300,
  });
  failures.push(...JSON.parse(faRes.evaluate ?? "[]"));
  if (faRes.errors.length) failures.push(...faRes.errors.map((e: string) => "pageerror: " + e));
  console.log("saved stage03-editor-fa");

  // E2E: typing, search add, block->IR sync, minimap toggle, undo
  const e2e = await capture(`${base}/?skipTour=1&wizard=1`, "/tmp/opencode/e2e-stage03.png", 1360, 900, {
    evaluate: await openStarter("Block Lab", "hello", `
      const ws = window.__pythoniaWorkspace;
      const all = () => ws.getAllBlocks(false);
      const textBlock = all().find(b => b.type === 'py_text');
      const printBlock = all().find(b => b.type === 'py_print');
      assert(!!printBlock && !!textBlock, 'starter hello blocks missing');
      assert(printBlock.getInputTargetBlock('VALUE') === textBlock, 'print not connected to text');
      assert(textBlock.getFieldValue('TEXT') === 'Hello, world!', 'starter text wrong');

      // edit block field -> IR autosave, then undo via toolbar reverts both block and IR
      textBlock.setFieldValue('Hello, Pythonia!', 'TEXT');
      await wait(450);
      const projects = JSON.parse(localStorage.getItem('pythonia.projects'));
      const ir = JSON.parse(localStorage.getItem('pythonia.ir.' + projects[0].id));
      const printStmt = ir.tree[0].body.find(s => s.kind === 'expr');
      assert(printStmt && printStmt.value.args[0].value === 'Hello, Pythonia!', 'block edit did not sync to IR');
      const undoBtn = document.querySelector('[aria-label=Undo]');
      assert(!!undoBtn, 'undo button missing');
      undoBtn.click();
      await wait(500);
      const irUndo = JSON.parse(localStorage.getItem('pythonia.ir.' + projects[0].id));
      assert(textBlock.getFieldValue('TEXT') === 'Hello, world!', 'undo did not restore field');
      assert(irUndo.tree[0].body[0].value.args[0].value === 'Hello, world!', 'undo not reflected in saved IR');

      // search adds an if block; typed socket check: Boolean condition rejects String
      const search = document.querySelector('[data-testid=block-search]');
      setVal(search, 'if');
      await wait(220);
      const first = document.querySelector('[data-testid=search-result][data-type=py_if]');
      assert(!!first, 'search did not return py_if');
      first.click();
      await wait(500);
      const ifBlock = all().find(b => b.type === 'py_if');
      assert(!!ifBlock, 'if block not added from search');
      const condConn = ifBlock.getInput('COND').connection;
      const check = condConn.getCheck();
      assert(Array.isArray(check) && check.includes('Boolean'), 'condition socket is not typed Boolean: ' + JSON.stringify(check));
      assert(ws.connectionChecker.canConnect(textBlock.outputConnection, condConn, false) === false, 'String connected to Boolean socket');
      const BlocklyMod = window.__pythoniaBlockly;
      BlocklyMod.Events.disable();
      const boolB = ws.newBlock('py_bool'); boolB.initSvg(); boolB.render();
      assert(ws.connectionChecker.canConnect(boolB.outputConnection, condConn, false) === true, 'Boolean did not connect to Boolean socket');
      boolB.dispose(false);
      BlocklyMod.Events.enable();
      await wait(200);
      const irIf = JSON.parse(localStorage.getItem('pythonia.ir.' + projects[0].id));
      assert(irIf.tree[0].body.some(s => s.kind === 'if'), 'added if block not synced to IR');

      // minimap toggle
      const mapBefore = document.querySelectorAll('[data-testid=minimap]').length;
      document.querySelector('[data-testid=toggle-minimap]').click();
      await wait(150);
      const mapHidden = document.querySelectorAll('[data-testid=minimap]').length;
      assert(mapBefore === 1 && mapHidden === 0, 'minimap toggle failed');
      document.querySelector('[data-testid=toggle-minimap]').click();
      await wait(150);
      assert(document.querySelectorAll('[data-testid=minimap]').length === 1, 'minimap did not come back');

      // undo removes the if block from both workspace and saved IR
      const countBefore = all().length;
      undoBtn.click();
      await wait(550);
      assert(all().length === countBefore - 1, 'undo did not remove the if block');
      const ir2 = JSON.parse(localStorage.getItem('pythonia.ir.' + projects[0].id));
      assert(!ir2.tree[0].body.some(s => s.kind === 'if'), 'undo not reflected in saved IR');
    `),
    waitMs: 1400,
  });
  failures.push(...JSON.parse(e2e.evaluate ?? "[]"));
  if (e2e.errors.length) failures.push(...e2e.errors.map((e: string) => "pageerror: " + e));
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 03 failures:", failures);
  process.exit(1);
}
console.log("Stage 03 browser flow passed: Blockly zelos loads starter, typed sockets enforce Boolean vs String, search adds blocks (EN+FA), edits sync to IR, minimap toggles, undo syncs");
