#!/usr/bin/env bun
// Stage 18 screenshots + checks: Spanish UI, real keyboard flow, focus traps, shortcuts, live regions.
import { startServer } from "../packages/core/src/server";
import { capture, type CaptureStep } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4881);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4881";

const setup = `
  window.__fails = [];
  window.__check = (cond, msg) => { if (!cond) window.__fails.push(msg); };
  window.__wait = (ms) => new Promise(r => setTimeout(r, ms));
  window.__waitUntil = async (fn, ms = 10000) => { const s = Date.now(); while (Date.now() - s < ms) { if (fn()) return true; await window.__wait(90); } return false; };
  window.__setVal = (el, v) => { const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  true;
`;

const createWorkspace = `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=start-building]'); await __wait(220);
    __setVal(document.querySelector('[data-testid=wizard-name]'), 'Keyboard Lab'); await __wait(100);
    click('[data-testid=starter-data]'); await __wait(100);
    click('[data-testid=wizard-create]'); await __wait(250);
    click('[data-testid=wizard-open-workspace]'); await __wait(1300);
    __check(!!document.querySelector('main#main-content'), 'single main landmark #main-content missing');
    __check(!!document.querySelector('[data-testid=skip-link]'), 'skip link missing');
    __check(document.querySelector('[data-testid=skip-link]')?.getAttribute('href') === '#main-content', 'skip link target wrong');
    __check(document.querySelector('[data-testid=sr-status]')?.getAttribute('role') === 'status', 'sr status role missing');
    __check(document.querySelector('[data-testid=sr-status]')?.getAttribute('aria-live') === 'polite', 'sr status aria-live missing');
    __check((document.querySelector('[data-testid=sr-status]')?.textContent || '').length > 2, 'sr status empty');
    __check(document.querySelector('[data-testid=nav-project]')?.getAttribute('aria-current') === 'page', 'aria-current missing on active nav');
    __check(!!document.querySelector('[data-testid=run-button]')?.getAttribute('aria-keyshortcuts'), 'run shortcut attribute missing');
    __check(document.querySelector('[data-testid=block-search]')?.getAttribute('role') === 'combobox', 'search combobox role missing');
    return 'workspace-ready';
  })()
`;

const keyboardSteps: CaptureStep[] = [
  { type: "evaluate", expression: setup },
  // 1. Skip link is first Tab stop and Enter jumps to main content
  { type: "key", combo: "Tab" },
  {
    type: "evaluate",
    expression: `(() => {
      const el = document.activeElement;
      __check(!!el && (el.dataset?.testid === 'skip-link' || el.classList?.contains('skip-link')), 'first Tab stop is not skip link: ' + (el && (el.dataset?.testid || el.tagName)));
      return 'tabbed';
    })()`,
  },
  { type: "key", combo: "Enter" },
  {
    type: "evaluate",
    expression: `(() => { __check(location.hash === '#main-content', 'skip link did not navigate to main content: ' + location.hash); return location.hash; })()`,
  },
  { type: "evaluate", expression: createWorkspace },
  // 2. Ctrl+K focuses block search
  { type: "key", combo: "Control+k" },
  {
    type: "evaluate",
    expression: `(async () => {
      const input = document.querySelector('[data-testid=block-search]');
      __check(document.activeElement === input, 'Ctrl+K did not focus block search');
      __setVal(input, 'if'); await __wait(300);
      const results = [...document.querySelectorAll('[data-testid=search-result]')];
      __check(results.length > 1, 'search results missing for if: ' + results.length);
      __check(!!document.querySelector('.search-result.active'), 'no active search result highlighted');
      window.__activeBefore = input.getAttribute('aria-activedescendant');
      return results.map(r => r.dataset.type).join(',');
    })()`,
  },
  // ArrowDown moves active option
  { type: "key", combo: "ArrowDown" },
  {
    type: "evaluate",
    expression: `(() => {
      const input = document.querySelector('[data-testid=block-search]');
      const active = input.getAttribute('aria-activedescendant');
      __check(!!active && active !== window.__activeBefore, 'ArrowDown did not move active search option: ' + active);
      window.__expectedType = document.getElementById(active)?.dataset.type;
      window.__beforeCount = window.__pythoniaWorkspace.getAllBlocks(false).length;
      return active;
    })()`,
  },
  // Enter adds selected block
  { type: "key", combo: "Enter" },
  {
    type: "evaluate",
    expression: `(async () => {
      await __wait(500);
      const ws = window.__pythoniaWorkspace;
      const blocks = ws.getAllBlocks(false);
      __check(blocks.length === window.__beforeCount + 1, 'Enter did not add block: ' + blocks.length + ' vs ' + window.__beforeCount);
      __check(blocks.some(b => b.type === window.__expectedType), 'added block is not expected type ' + window.__expectedType);
      const input = document.querySelector('[data-testid=block-search]');
      __check(input.value === '', 'search query not cleared after adding block');
      __setVal(input, 'if'); await __wait(250);
      return 'added';
    })()`,
  },
  // Escape closes search results
  { type: "key", combo: "Escape" },
  {
    type: "evaluate",
    expression: `(() => {
      __check(document.querySelector('[data-testid=block-search]').value === '', 'Escape did not clear search');
      __check(!document.querySelector('[data-testid=search-results]'), 'Escape did not close results');
      document.activeElement?.blur?.();
      return 'escaped';
    })()`,
  },
  // 3. Ctrl+Enter runs the program
  { type: "key", combo: "Control+Enter" },
  {
    type: "evaluate",
    expression: `(async () => {
      const ok = await __waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited', 9000);
      __check(ok, 'Ctrl+Enter did not run program: ' + document.querySelector('[data-testid=runner-status]')?.dataset.status);
      __check(document.querySelector('[data-testid=runner-status]')?.dataset.exit === '0', 'shortcut run failed');
      const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
      __check(out.includes('Total: 14'), 'shortcut run output wrong: ' + out);
      __check(document.querySelector('[data-testid=console-output]')?.getAttribute('aria-live') === 'polite', 'console live region missing');
      return out.trim();
    })()`,
  },
  // 4. Modal focus trap, wrap, Escape close, focus restore
  {
    type: "evaluate",
    expression: `(() => { const b = document.querySelector('[data-testid=packages-open]'); b.focus(); b.click(); return true; })()`,
  },
  { type: "wait", ms: 450 },
  {
    type: "evaluate",
    expression: `(() => {
      const dialog = document.querySelector('[data-testid=packages-dialog]');
      __check(!!dialog, 'packages dialog missing');
      __check(dialog?.getAttribute('role') === 'dialog' && dialog?.getAttribute('aria-modal') === 'true', 'dialog aria attributes missing');
      __check(!!dialog && dialog.contains(document.activeElement), 'focus not moved into dialog');
      const focusables = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(n => n.offsetParent !== null);
      window.__firstFocusable = focusables[0];
      window.__lastFocusable = focusables[focusables.length - 1];
      window.__lastFocusable.focus();
      return focusables.length;
    })()`,
  },
  // Tab from last wraps to first
  { type: "key", combo: "Tab" },
  {
    type: "evaluate",
    expression: `(() => {
      const dialog = document.querySelector('[data-testid=packages-dialog]');
      __check(dialog && dialog.contains(document.activeElement), 'focus escaped dialog after Tab');
      __check(document.activeElement === window.__firstFocusable, 'Tab did not wrap to first focusable');
      return 'wrapped';
    })()`,
  },
  // Shift+Tab from first wraps to last
  { type: "key", combo: "Shift+Tab" },
  {
    type: "evaluate",
    expression: `(() => {
      __check(document.activeElement === window.__lastFocusable, 'Shift+Tab did not wrap to last focusable');
      return 'wrapped-back';
    })()`,
  },
  // Escape closes and restores focus to trigger
  { type: "key", combo: "Escape" },
  { type: "wait", ms: 250 },
  {
    type: "evaluate",
    expression: `(() => {
      __check(!document.querySelector('[data-testid=packages-dialog]'), 'Escape did not close dialog');
      __check(document.activeElement?.dataset?.testid === 'packages-open', 'focus not restored to trigger: ' + (document.activeElement?.dataset?.testid || document.activeElement?.tagName));
      return 'restored';
    })()`,
  },
  // 5. Language switching en/fa/es with dir updates
  {
    type: "evaluate",
    expression: `(async () => {
      const sel = document.querySelector('[data-testid=lang-select]');
      __setVal(sel, 'es'); await __wait(350);
      __check(document.documentElement.lang === 'es', 'html lang not es');
      __check(document.documentElement.dir === 'ltr', 'es dir should be ltr');
      __check((document.querySelector('[data-testid=nav-home]')?.textContent || '') === 'Inicio', 'nav not Spanish: ' + document.querySelector('[data-testid=nav-home]')?.textContent);
      __check((document.body.innerText || '').includes('Espacio de trabajo'), 'workspace Spanish label missing');
      __setVal(sel, 'fa'); await __wait(350);
      __check(document.documentElement.lang === 'fa' && document.documentElement.dir === 'rtl', 'fa dir/lang wrong');
      __setVal(sel, 'en'); await __wait(350);
      __check(document.documentElement.lang === 'en' && document.documentElement.dir === 'ltr', 'en dir/lang wrong');
      return 'langs';
    })()`,
  },
  { type: "evaluate", expression: `JSON.stringify(window.__fails)` },
];

let failures: string[] = [];
try {
  // Keyboard + a11y flow (final evaluate returns failures)
  const flow = await capture(`${base}/?skipTour=1`, "/tmp/stage18-keyboard-flow.png", 1360, 1040, {
    steps: keyboardSteps,
    waitMs: 600,
  });
  const rawFinal = flow.evaluations[flow.evaluations.length - 1];
  try { failures.push(...JSON.parse(rawFinal ?? "[]")); }
  catch { failures.push("final evaluate did not return JSON: " + String(rawFinal)); }
  if (flow.errors.length) failures.push(...flow.errors.map((e: string) => "pageerror: " + e));
  console.log("keyboard flow evaluations:", flow.evaluations.length);

  // Spanish home screenshot
  const esHome = await capture(`${base}/?skipTour=1&lang=es`, "docs/screenshots/stage18-home-es.png", 1360, 900, {
    evaluate: `(async () => {
      ${setup}
      __check((document.querySelector('.hero h1')?.textContent || '').includes('Conecta bloques'), 'Spanish hero missing');
      __check(!!document.querySelector('[data-testid=open-tour]'), 'tour button missing');
      return JSON.stringify(window.__fails);
    })()`,
    waitMs: 1000,
  });
  failures.push(...JSON.parse(esHome.evaluate ?? "[]"));
  if (esHome.errors.length) failures.push(...esHome.errors.map((e: string) => "pageerror: " + e));
  console.log("saved stage18-home-es");

  // Keyboard workspace screenshots EN/FA with search active via Ctrl+K
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage18-keyboard-${lang}.png`, 1440, 1060, {
      waitMs: 700,
      steps: [
        { type: "evaluate", expression: setup },
        {
          type: "evaluate",
          expression: `(async () => {
            const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
            click('[data-testid=start-building]'); await __wait(220);
            __setVal(document.querySelector('[data-testid=wizard-name]'), ${lang === "fa" ? "'آزمایشگاه صفحه‌کلید'" : "'Keyboard Lab'"}); await __wait(100);
            click('[data-testid=starter-data]'); await __wait(100);
            click('[data-testid=wizard-create]'); await __wait(250);
            click('[data-testid=wizard-open-workspace]'); await __wait(1300);
            return JSON.stringify(window.__fails);
          })()`,
        },
        { type: "key", combo: "Control+k" },
        {
          type: "evaluate",
          expression: `(async () => {
            const input = document.querySelector('[data-testid=block-search]');
            __setVal(input, ${lang === "fa" ? "'تکرار'" : "'repeat'"}); await __wait(350);
            return JSON.stringify(window.__fails);
          })()`,
        },
      ],
    });
    for (const ev of res.evaluations) {
      try { failures.push(...JSON.parse(ev ?? "[]")); } catch { /* intermediate */ }
    }
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage18-keyboard-" + lang);
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 18 failures:", failures);
  process.exit(1);
}
console.log("Stage 18 flow passed: skip link + Tab/Enter, Ctrl+K block search + arrows/Enter/Escape, Ctrl+Enter run, modal focus trap/restore, Spanish/fa/en language switching, landmarks/live regions/keyboard attributes");
