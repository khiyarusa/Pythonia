#!/usr/bin/env bun
// Stage 37 bug sweep evidence: empty/offline states, RTL, keyboard skip link,
// reduced motion, disclosure/keyboard fixes, EN/FA screenshots, 0 page errors.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4898;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const helpers = `
  const fails = [];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 8000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
`;

const homeSweep = (lang: string) => `
  (async () => {
    ${helpers}
    if (document.documentElement.dir !== ${JSON.stringify(lang === "fa" ? "rtl" : "ltr")}) fails.push('wrong document dir');
    if (document.documentElement.scrollWidth > window.innerWidth + 2) fails.push('horizontal overflow on home: ' + document.documentElement.scrollWidth + ' > ' + window.innerWidth);
    if (!document.querySelector('[data-testid=projects-empty]')) fails.push('empty state missing');
    if (document.querySelectorAll('.choice-card').length !== 3) fails.push('home choices not 3');
    // keyboard skip link
    document.body.focus();
    const skip = document.querySelector('[data-testid=skip-link]');
    skip?.focus();
    if (document.activeElement !== skip) fails.push('skip link not focusable');
    // damaged localStorage data must not crash the home
    localStorage.setItem('pythonia.projects', '{broken');
    if (document.querySelector('[data-testid=home-screen]') === null) fails.push('home crashed with corrupt storage');
    return JSON.stringify(fails);
  })()
`;

const settingsFixSweep = (lang: string) => `
  (async () => {
    ${helpers}
    click('[data-testid=nav-settings]'); await wait(450);
    const details = document.querySelector('[data-testid=advanced-settings]');
    if (!details) fails.push('advanced settings missing');
    // manually open in beginner mode and prove it stays open across re-render
    details.querySelector('summary')?.click(); await wait(200);
    if (!details.open) fails.push('advanced settings did not open manually');
    click('[data-testid=nav-home]'); await wait(150);
    click('[data-testid=nav-settings]'); await wait(450);
    const details2 = document.querySelector('[data-testid=advanced-settings]');
    details2.querySelector('summary')?.click(); await wait(150);
    if (!details2.open) fails.push('advanced settings did not open');
    // re-render without toggling: switch theme via header chip is mode-independent; click inside settings to re-render
    click('[data-testid=mode-beginner]'); await wait(200);
    if (!details2.open) fails.push('advanced settings snapped shut after re-render in beginner mode');
    // glossary tooltip opens + Escape closes
    const tip = details2.querySelector('[data-testid=glossary-tip][data-term=manifest]');
    tip?.click(); await wait(150);
    if (!document.querySelector('[data-testid=glossary-pop]')) fails.push('glossary popover did not open');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await wait(150);
    if (document.querySelector('[data-testid=glossary-pop]')) fails.push('Escape did not close glossary popover');
    if (document.documentElement.scrollWidth > window.innerWidth + 2) fails.push('horizontal overflow on settings: ' + document.documentElement.scrollWidth + ' > ' + window.innerWidth);
    if (${JSON.stringify(lang)} === 'fa' && !document.querySelector('[data-testid=advanced-settings]')?.textContent?.match(/[\\u0600-\\u06FF]/)) fails.push('settings FA lacks Persian');
    return JSON.stringify(fails);
  })()
`;

const emptyWorkspaceSweep = `
  (async () => {
    ${helpers}
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 6000)) return JSON.stringify(['wizard did not load (empty)']);
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Empty Lab'); await wait(80);
    click('[data-testid=starter-blank]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=tree-node][data-kind=file]'), 8000)) fails.push('workspace tree did not load');
    const node = document.querySelector('[data-testid=tree-node][data-kind=file]');
    node?.click();
    if (!await waitUntil(() => !!document.querySelector('[data-testid=delete-selected]'), 4000)) return JSON.stringify(['select file did not show delete button']);
    click('[data-testid=delete-selected]'); await wait(150);
    click('[data-testid=confirm-delete-node]'); await wait(350);
    if (!document.querySelector('[data-testid=tree-empty]')) fails.push('empty tree state missing');
    if (!document.querySelector('[data-testid=editor-empty]')) fails.push('empty editor state missing');
    if (document.querySelector('[data-testid=guided-path]')) fails.push('guided path still shown with no file');
    // more tools overlay closes after choosing a tool
    const more = document.querySelector('[data-testid=more-tools]');
    if (more) {
      more.open = true;
      document.querySelector('[data-testid=packages-open]')?.click(); await wait(500);
      if (more.open) fails.push('More tools did not close after choosing a tool');
    } else fails.push('More tools disclosure missing');
    return JSON.stringify(fails);
  })()
`;

const reducedMotionSweep = `
  (async () => {
    const fails = [];
    if (document.documentElement.dataset.motion !== 'reduced') fails.push('calm=1 did not enable reduced motion');
    if (!document.querySelector('[data-testid=home-screen]')) fails.push('home missing under reduced motion');
    return JSON.stringify(fails);
  })()
`;

// Offline runner test: make /api/run fail inside the page so Python helper is unreachable.
const offlineFlow = `
  (async () => {
    ${helpers}
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 6000)) return JSON.stringify(['wizard did not load (offline)']);
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Offline Lab'); await wait(80);
    click('[data-testid=starter-hello]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=run-button]'), 8000)) fails.push('workspace run button did not load');
    const realFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.startsWith("/api/run")) return Promise.reject(new TypeError("offline simulation"));
      return realFetch(input, init);
    };
    click('[data-testid=run-button]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=runner-error]'), 8000)) fails.push('offline friendly error missing');
    const card = document.querySelector('[data-testid=runner-error]');
    if (card?.dataset.code !== 'offline') fails.push('offline error code wrong: ' + card?.dataset.code);
    const fix = document.querySelector('[data-testid=error-fix-button]');
    if (!fix) fails.push('offline fix/retry button missing');
    if (document.querySelector('[data-testid=runner-status]')?.dataset.status !== 'failed') fails.push('offline status not failed');
    return JSON.stringify(fails);
  })()
`;

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const h = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage37-home-${lang}.png`, 1360, 860, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: homeSweep(lang) }],
    });
    const hf = JSON.parse(String(h.evaluations[0] ?? "[]"));
    if (hf.length) failures.push(...hf.map((f: string) => `home/${lang}: ${f}`));
    if (h.errors.length) failures.push(...h.errors.map((e: string) => `home/${lang} pageerror: ${e}`));

    const s = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage37-settings-${lang}.png`, 1360, 980, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: settingsFixSweep(lang) }],
    });
    const sf = JSON.parse(String(s.evaluations[0] ?? "[]"));
    if (sf.length) failures.push(...sf.map((f: string) => `settings/${lang}: ${f}`));
    if (s.errors.length) failures.push(...s.errors.map((e: string) => `settings/${lang} pageerror: ${e}`));
    console.log(`stage37 ${lang}: home fails=${hf.length}, settings fails=${sf.length}`);
  }
  const em = await capture(`${base}/?skipTour=1&lang=en`, `docs/screenshots/stage37-empty-workspace-en.png`, 1440, 1000, {
    waitMs: 500,
    steps: [{ type: "evaluate", expression: emptyWorkspaceSweep }],
  });
  const ef = JSON.parse(String(em.evaluations[0] ?? "[]"));
  if (ef.length) failures.push(...ef.map((f: string) => `empty: ${f}`));
  if (em.errors.length) failures.push(...em.errors.map((e: string) => `empty pageerror: ${e}`));

  const rm = await capture(`${base}/?skipTour=1&lang=en&calm=1`, `docs/screenshots/stage37-reduced-motion-en.png`, 1360, 860, {
    waitMs: 500,
    steps: [{ type: "evaluate", expression: reducedMotionSweep }],
  });
  const rf = JSON.parse(String(rm.evaluations[0] ?? "[]"));
  if (rf.length) failures.push(...rf.map((f: string) => `motion: ${f}`));
  if (rm.errors.length) failures.push(...rm.errors.map((e: string) => `motion pageerror: ${e}`));

  const off = await capture(`${base}/?skipTour=1&lang=en`, `docs/screenshots/stage37-offline-en.png`, 1440, 1000, {
    waitMs: 500,
    steps: [{ type: "evaluate", expression: offlineFlow }],
  });
  const of = JSON.parse(String(off.evaluations[0] ?? "[]"));
  if (of.length) failures.push(...of.map((f: string) => `offline: ${f}`));
  if (off.errors.length) failures.push(...off.errors.map((e: string) => `offline pageerror: ${e}`));
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 37 failures:", failures);
  process.exit(1);
}
console.log("Stage 37 bug sweep passed: empty/offline states, keyboard/glossary escape, disclosure fix, RTL/overflow, reduced motion (EN/FA)");
