#!/usr/bin/env bun
// Stage 06 screenshots + browser checks for live code preview and block<->code mapping.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4761);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4761";

function flow(name: string, extra = ""): string {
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
      setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await wait(100);
      click('[data-testid=starter-data]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1300);
      const ws = window.__pythoniaWorkspace;
      assert(!!document.querySelector('[data-testid=live-code-panel]'), 'live code panel missing');
      const lines = [...document.querySelectorAll('[data-testid=code-line]')];
      assert(lines.length >= 5, 'expected code lines, got ' + lines.length);
      const lineByText = (txt) => lines.find(l => l.textContent.includes(txt));
      const forLine = lineByText('for number in numbers:');
      assert(!!forLine, 'for line not rendered');
      const forOwner = forLine?.dataset.owner;
      assert(!!forOwner, 'for line has no owner id');
      const forBlock = ws.getBlockById(forOwner || '');
      assert(!!forBlock && forBlock.type === 'py_for', 'code owner does not map to py_for block: ' + (forBlock && forBlock.type));
      const innerLine = lineByText('total = total + number');
      assert(!!innerLine && innerLine.dataset.owner && innerLine.dataset.owner !== forOwner, 'nested line should map to inner block');
      const innerBlock = ws.getBlockById(innerLine.dataset.owner || '');
      assert(!!innerBlock && innerBlock.type === 'py_assign', 'inner line owner is not py_assign');
      const printLine = lineByText('print(f"Total: {total}")');
      assert(!!printLine && !!printLine.dataset.owner, 'print line unmapped');
      assert(document.querySelectorAll('.tok-kw').length >= 2, 'syntax highlighting keywords missing');
      assert(document.querySelectorAll('.tok-str').length >= 1, 'syntax highlighting strings missing');

      // code hover highlights corresponding block line state
      innerLine.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      await wait(180);
      assert(innerLine.classList.contains('active'), 'hovered code line not active');
      innerLine.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
      await wait(180);

      // block hover/selection highlights code line
      const forDom = document.querySelector('.blocklyDraggable[data-id="' + forOwner + '"]');
      assert(!!forDom, 'for block DOM missing');
      forDom.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      await wait(200);
      assert(forLine.classList.contains('active'), 'hovered block line not active');
      forDom.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
      forDom.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
      await wait(200);

      // click code line centers block
      let centered = null;
      const origCenter = ws.centerOnBlock.bind(ws);
      ws.centerOnBlock = (id, ...rest) => { centered = id; return origCenter(id, ...rest); };
      printLine.click();
      await wait(200);
      assert(centered === printLine.dataset.owner, 'clicking code line did not center its block: ' + centered);

      // live update from block field edit
      const printBlock = ws.getBlockById(printLine.dataset.owner || '');
      assert(!!printBlock, 'print block missing');
      const numBlock = ws.getAllBlocks(false).find(b => b.type === 'py_number' && b.getFieldValue('NUM') === '0');
      assert(!!numBlock, 'number 0 block missing');
      numBlock.setFieldValue('5', 'NUM');
      await wait(550);
      const lines2 = [...document.querySelectorAll('[data-testid=code-line]')];
      assert(lines2.some(l => l.textContent.includes('total = 5')), 'live code did not update after block edit: ' + lines2.map(l=>l.textContent.trim()).join(' | '));
      ${extra}
      return JSON.stringify(failures);
    })()
  `;
}

let failures: string[] = [];
try {
  for (const [lang, name] of [["en", "Live Preview Lab"], ["fa", "آزمایشگاه پیش‌نمایش زنده"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}&wizard=1`, `docs/screenshots/stage06-live-${lang}.png`, 1440, 940, {
      evaluate: flow(name),
      waitMs: 1500,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage06-live-" + lang);
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 06 failures:", failures);
  process.exit(1);
}
console.log("Stage 06 browser flow passed: live code renders with highlighting, lines map to exact block ids (nested py_assign inside py_for), hover/selection glow both ways, click line centers block, block edits update code live");
