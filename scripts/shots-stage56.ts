#!/usr/bin/env bun
// Stage 56 evidence: zero-knowledge beginner first-success scenario.
// Desktop: home (<=3 big choices) → new project → live 4-step guide (add a
// block, run real Python, change the message, finish) → export dialog shows
// the changed Python code. Phone/Android: same path with the honest
// "run on your computer" step instead of fake execution.
// EN/FA screenshots + 0 page errors.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4975;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const scenario = (lang: string, android: boolean) => `
  (async () => {
    const started = performance.now();
    const fails = [];
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    // Wait for the lazy/initial render to finish before asserting home.
    if (!await waitUntil(() => !!document.querySelector('[data-testid=home-screen]'), 12000)) {
      return JSON.stringify({ fails: ['home screen did not render'] });
    }
    // Home: max 3 big choices, secondary options behind More.
    const cards = [...document.querySelectorAll('.choice-row .choice-card')];
    if (cards.length > 3 || cards.length < 2) fails.push('home choices out of budget: ' + cards.length);
    if (!document.querySelector('[data-testid=start-building]')) fails.push('new project choice missing');
    if (!document.querySelector('[data-testid=home-more]')) fails.push('more options missing');
    if (${JSON.stringify(lang)} === 'fa') {
      if (document.documentElement.dir !== 'rtl') fails.push('FA not RTL');
      if (!/[\\u0600-\\u06FF]/.test(document.querySelector('.hero-calm h1')?.textContent || '')) fails.push('home title not Persian');
    }
    // New project (hello starter is the default ready project).
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 8000)) return JSON.stringify({ fails: [...fails, 'wizard missing'] });
    setVal(document.querySelector('[data-testid=wizard-name]'), 'First App'); await wait(80);
    click('[data-testid=starter-hello]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace]'), 12000)) return JSON.stringify({ fails: [...fails, 'workspace missing'] });
    // Live guide step 1: add a block
    if (!await waitUntil(() => !!document.querySelector('[data-testid=guided-path]'), 8000)) fails.push('guided path missing');
    const step0 = document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step');
    if (step0 !== '0') fails.push('guided did not start at step 0: ' + step0);
    click('[data-testid=guided-add-block]'); await wait(300);
    // Step 2: run (desktop) or honest run-on-computer guide (Android/phone)
    if (document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step') === '1') {
      click('[data-testid=guided-run-button]'); await wait(400);
      if (${android}) {
        if (!await waitUntil(() => document.querySelector('[data-testid=run-console]')?.getAttribute('data-mode') === 'android-guide', 7000)) fails.push('android guide did not open from guide');
        if (document.querySelector('[data-testid=run-button]')) fails.push('fake run button on android');
        if (!document.querySelector('[data-testid=guided-message-input]')) {
          // guide advances to step 2 after opening the guide
          await wait(500);
        }
      } else {
        if (!await waitUntil(() => {
          const s = document.querySelector('[data-testid=runner-status]')?.getAttribute('data-status');
          return s && s !== 'idle' && s !== 'starting' && s !== 'running';
        }, 12000)) fails.push('guided run did not finish');
        else {
          const st = document.querySelector('[data-testid=runner-status]')?.getAttribute('data-status');
          const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
          if (st !== 'exited' || !out.includes('Hello')) fails.push('guided run wrong result: ' + st + ' / ' + out.slice(0, 60));
        }
      }
    }
    if (!await waitUntil(() => !!document.querySelector('[data-testid=guided-message-input]'), 8000)) fails.push('guided change step missing');
    // Step 3: change the message
    const msg = document.querySelector('[data-testid=guided-message-input]');
    if (msg) {
      setVal(msg, ${JSON.stringify(lang === "fa" ? "سلام دنیا" : "My first app!")}); await wait(100);
      click('[data-testid=guided-change-apply]'); await wait(350);
    }
    // Step 4: finish
    if (!await waitUntil(() => !!document.querySelector('[data-testid=guided-finish]'), 7000)) fails.push('guided finish step missing');
    click('[data-testid=guided-finish]'); await wait(350);
    if (!document.querySelector('[data-testid=guided-done]')) fails.push('guided completion missing');
    // See the live code sheet changed by the one-block edit
    if (document.querySelector('[data-testid=drawer-close]')) click('[data-testid=drawer-close]');
    await wait(150);
    click('[data-testid=drawer-code]'); await wait(350);
    const code = document.querySelector('[data-drawer-panel=code]')?.textContent || '';
    const expected = ${JSON.stringify(lang === "fa" ? "سلام دنیا" : "My first app!")};
    if (!code.includes(expected)) fails.push('changed message missing in live code');
    if (document.querySelector('[data-testid=drawer-code-close]')) click('[data-testid=drawer-code-close]');
    await wait(200);
    // Export dialog shows real project code/files
    click('[data-testid=export-open]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=export-dialog]'), 8000)) fails.push('export dialog missing');
    const preview = document.querySelector('[data-testid=export-code-preview]')?.textContent || '';
    if (!preview.includes(expected)) fails.push('export preview missing changed code');
    if (document.querySelector('[data-testid=export-close]')) click('[data-testid=export-close]');
    const elapsedMs = Math.round(performance.now() - started);
    if (elapsedMs > 5 * 60 * 1000) fails.push('automated first success slower than 5 minutes');
    return JSON.stringify({ fails, elapsedMs, android: ${android} });
  })()
`;

let failures: string[] = [];
async function run(label: string, url: string, shot: string, width: number, height: number, expr: string) {
  const res = await capture(url, shot, width, height, { waitMs: 500, steps: [{ type: "evaluate", expression: expr }] });
  const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
  if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${label}: ${f}`));
  if (res.errors.length) failures.push(...res.errors.map((e: string) => `${label} pageerror: ${e}`));
  console.log(`stage56 ${label}: fails=${out.fails?.length ?? 0} errors=${res.errors.length} elapsedMs=${out.elapsedMs}`);
}

try {
  for (const lang of ["en", "fa"]) {
    await run(`desktop-${lang}`, `${base}/?skipTour=1&guided=1&lang=${lang}`, `docs/screenshots/stage56-beginner-desktop-${lang}.png`, 1280, 820, scenario(lang, false));
    await run(`android-phone-${lang}`, `${base}/?skipTour=1&guided=1&platform=android&lang=${lang}`, `docs/screenshots/stage56-beginner-phone-${lang}.png`, 390, 844, scenario(lang, true));
  }
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 56 failures:", failures);
  process.exit(1);
}
console.log("Stage 56 zero-knowledge beginner scenario passed (desktop + phone/Android, EN/FA)");
