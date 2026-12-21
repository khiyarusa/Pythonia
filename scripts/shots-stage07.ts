#!/usr/bin/env bun
// Stage 07 screenshots + browser checks: runner console, input, friendly errors, stop.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4771);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4771";

const helperFns = `
  const failures = [];
  const assert = (cond, msg) => { if (!cond) failures.push(msg); };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 8000) => {
    const start = Date.now();
    while (Date.now() - start < ms) { if (fn()) return true; await wait(80); }
    return false;
  };
  const setVal = (el, v) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
`;

function openStarter(name: string, starter: string, extra = ""): string {
  return `
    (async () => {
      ${helperFns}
      click('[data-testid=start-building]'); await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await wait(100);
      click('[data-testid=starter-${starter}]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1300);
      ${extra}
      return JSON.stringify(failures);
    })()
  `;
}

const runGreeter = (name: string, inputValue: string) => `
  const status = () => document.querySelector('[data-testid=runner-status]');
  const output = () => document.querySelector('[data-testid=console-output]')?.textContent || '';
  assert(status()?.dataset.status === 'idle', 'initial status not idle');
  assert(document.querySelector('[data-testid=console-input]').disabled, 'input should be disabled before run');
  click('[data-testid=run-button]');
  assert(await waitUntil(() => output().includes("What's your name?")), 'prompt did not appear: ' + output());
  assert(['running','exited'].includes(status()?.dataset.status || ''), 'status not running while waiting for input');
  assert(!document.querySelector('[data-testid=console-input]').disabled, 'input should be enabled while running');
  setVal(document.querySelector('[data-testid=console-input]'), ${JSON.stringify(inputValue)});
  click('[data-testid=console-send]');
  assert(await waitUntil(() => output().includes('Hello, ${inputValue}!')), 'greeting missing: ' + output());
  assert(await waitUntil(() => status()?.dataset.status === 'exited'), 'did not finish: ' + status()?.dataset.status);
  assert(status()?.dataset.exit === '0', 'exit code not 0: ' + status()?.dataset.exit);
  assert(document.querySelector('[data-testid=console-input]').disabled, 'input should disable after finish');
  assert(!document.querySelector('[data-testid=runner-error]'), 'no error card expected on success');
  assert(output().includes('> ${inputValue}'), 'typed input not echoed in console');
`;

const errorFlow = (name: string) => `
  (async () => {
  ${helperFns}
  click('[data-testid=start-building]'); await wait(220);
  setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await wait(100);
  click('[data-testid=starter-hello]'); await wait(100);
  click('[data-testid=wizard-create]'); await wait(250);
  click('[data-testid=wizard-open-workspace]'); await wait(1300);
  // add a raw code block that divides by zero
  const search = document.querySelector('[data-testid=block-search]');
  setVal(search, 'raw'); await wait(250);
  const rawResult = document.querySelector('[data-testid=search-result][data-type=py_raw]');
  assert(!!rawResult, 'raw code block not found in search');
  rawResult.click(); await wait(500);
  const ws = window.__pythoniaWorkspace;
  const rawBlock = ws.getAllBlocks(false).find(b => b.type === 'py_raw');
  assert(!!rawBlock, 'raw block not added');
  rawBlock.setFieldValue('print(1 / 0)', 'CODE');
  await wait(600);
  click('[data-testid=run-button]');
  assert(await waitUntil(() => !!document.querySelector('[data-testid=runner-error]')), 'friendly error card did not appear');
  const card = document.querySelector('[data-testid=runner-error]');
  assert(card.dataset.code === 'zero_division', 'wrong error code: ' + card.dataset.code);
  const cardText = card.textContent || '';
  assert(/divide by zero|صفر/.test(cardText), 'friendly title missing: ' + cardText);
  assert(cardText.length > 40, 'friendly explanation too short');
  const frame = document.querySelector('[data-testid=error-frame]');
  assert(!!frame, 'no error frame mapped to block');
  assert(!!ws.getBlockById(frame.dataset.node), 'frame node id does not exist in workspace: ' + frame.dataset.node);
  assert(frame.dataset.path === 'main.py', 'frame path wrong: ' + frame.dataset.path);
  frame.click(); await wait(250);
  assert(await waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited'), 'process did not exit');
  assert(document.querySelector('[data-testid=runner-status]')?.dataset.exit === '1', 'expected exit 1');
  return JSON.stringify(failures);
  })()
`;

let failures: string[] = [];
try {
  for (const [lang, name, inputVal] of [["en", "Runner Lab", "Ada"], ["fa", "آزمایشگاه اجرا", "سارا"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}&wizard=1`, `docs/screenshots/stage07-runner-${lang}.png`, 1440, 1040, {
      evaluate: openStarter(name, "greeter", runGreeter(name, inputVal)),
      waitMs: 1800,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage07-runner-" + lang);
  }

  // Error state screenshots EN + FA
  for (const [lang, name] of [["en", "Error Lab"], ["fa", "آزمایشگاه خطا"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}&wizard=1`, `docs/screenshots/stage07-error-${lang}.png`, 1440, 1180, {
      evaluate: errorFlow(name),
      waitMs: 2000,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage07-error-" + lang);
  }

  // Stop + clear flow
  const stopFlow = `
    (async () => {
      ${helperFns}
      click('[data-testid=start-building]'); await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), 'Stop Lab'); await wait(100);
      click('[data-testid=starter-blank]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1200);
      const search = document.querySelector('[data-testid=block-search]');
      setVal(search, 'raw'); await wait(250);
      document.querySelector('[data-testid=search-result][data-type=py_raw]').click(); await wait(500);
      const ws = window.__pythoniaWorkspace;
      const rawBlock = ws.getAllBlocks(false).find(b => b.type === 'py_raw');
      rawBlock.setFieldValue('while True: pass', 'CODE');
      await wait(600);
      click('[data-testid=run-button]');
      assert(await waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'running'), 'did not start running');
      await wait(350);
      click('[data-testid=stop-button]');
      assert(await waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'stopped'), 'did not stop: ' + document.querySelector('[data-testid=runner-status]')?.dataset.status);
      assert(!document.querySelector('[data-testid=runner-error]'), 'no error card expected for user stop');
      await wait(200);
      click('[data-testid=clear-console]');
      await wait(200);
      assert(document.querySelector('[data-testid=runner-status]')?.dataset.status === 'idle', 'clear did not reset status');
      assert((document.querySelector('[data-testid=console-output]')?.textContent || '').length > 10, 'placeholder missing after clear');
      return JSON.stringify(failures);
    })()
  `;
  const stopRes = await capture(`${base}/?skipTour=1&wizard=1`, "/tmp/opencode/e2e-stage07.png", 1440, 1040, {
    evaluate: stopFlow,
    waitMs: 1400,
  });
  failures.push(...JSON.parse(stopRes.evaluate ?? "[]"));
  if (stopRes.errors.length) failures.push(...stopRes.errors.map((e: string) => "pageerror: " + e));
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 07 failures:", failures);
  process.exit(1);
}
console.log("Stage 07 browser flow passed: interactive input greeter, friendly ZeroDivisionError mapped to raw block, stop runaway loop, clear console (EN+FA, 0 page errors)");
