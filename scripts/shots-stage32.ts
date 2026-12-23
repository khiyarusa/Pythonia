#!/usr/bin/env bun
// Stage 32 evidence: beginner mode default, advanced opt-in remembered,
// nav & settings progressive disclosure, curated beginner toolbox vs full
// advanced toolbox (all blocks reachable under More/search), EN/FA.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4892;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const helpers = `
  const fails = [];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 9000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(90); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  const visibleNav = () => [...document.querySelectorAll('.main-nav .nav-btn')].filter(b => b.offsetParent !== null).length;
`;

const settingsFlow = (lang: string, toAdvanced: boolean) => `
  (async () => {
    ${helpers}
    if (visibleNav() !== 3) fails.push('beginner nav should show 3 buttons, got ' + visibleNav());
    if (document.documentElement.dataset.mode !== 'beginner') fails.push('default mode is not beginner');
    click('[data-testid=nav-settings]'); await wait(350);
    if (document.querySelector('[data-testid=mode-beginner]')?.getAttribute('aria-pressed') !== 'true') fails.push('beginner option not pressed');
    const details = document.querySelector('[data-testid=advanced-settings]');
    if (details?.open) fails.push('advanced settings should start collapsed');
    if (!details?.querySelector('[data-testid=update-url]')) fails.push('updates not reachable inside advanced settings');
    if (${toAdvanced}) {
      click('[data-testid=mode-advanced]'); await wait(350);
      if (document.documentElement.dataset.mode !== 'advanced') fails.push('mode did not switch to advanced');
      if (localStorage.getItem('pythonia.mode') !== 'advanced') fails.push('advanced mode not remembered');
      if (visibleNav() !== 6) fails.push('advanced nav should show 6 buttons, got ' + visibleNav());
      if (!document.querySelector('[data-testid=advanced-settings]')?.open) fails.push('advanced settings should open in advanced mode');
    } else {
      const cards = [...document.querySelectorAll('.page.narrow > .settings-grid > section.setting-card')].length;
      if (cards !== 3) fails.push('beginner settings visible cards should be 3, got ' + cards);
      const txt = document.querySelector('[data-testid=mode-card] h2')?.textContent || '';
      if (${JSON.stringify(lang)} === 'fa' && !/[\\u0600-\\u06FF]/.test(txt)) fails.push('mode heading not Persian');
    }
    return JSON.stringify(fails);
  })()
`;

const workspaceFlow = (advanced: boolean, lang: string) => `
  (async () => {
    ${helpers}
    click('[data-testid=start-building]'); await wait(220);
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Toolbox Test'); await wait(80);
    click('[data-testid=starter-hello]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]'); await wait(1100);
    const ok = await waitUntil(() => document.querySelectorAll('.blocklyToolboxCategory').length > 0, 8000);
    if (!ok) fails.push('toolbox categories did not render');
    const labels = [...document.querySelectorAll('.blocklyToolboxCategoryLabel')].map(e => (e.textContent || '').trim());
    if (${advanced}) {
      if (!labels.some(l => /Classes & Objects|کلاس/.test(l))) fails.push('advanced toolbox missing class family: ' + labels.join('|'));
      if (labels.some(l => /More blocks|بلوک‌های بیشتر/.test(l))) fails.push('advanced toolbox should not have More category: ' + labels.join('|'));
      if (document.querySelector('.shell')?.getAttribute('data-mode') !== 'advanced') fails.push('workspace not in advanced mode');
    } else {
      if (labels.some(l => /Classes & Objects|کلاس/.test(l))) fails.push('beginner toolbox leaked advanced family: ' + labels.join('|'));
      if (labels.some(l => /Raw Code|کد خام/.test(l))) fails.push('beginner toolbox leaked raw code');
      if (!labels.some(l => /More blocks|بلوک‌های بیشتر/.test(l))) fails.push('beginner toolbox missing More blocks: ' + labels.join('|'));
      if (labels.length > 5) fails.push('beginner toolbox has too many categories: ' + labels.join('|'));
      const moreBlocks = document.querySelectorAll('.blocklyToolboxCategory').length;
      if (moreBlocks < 5) fails.push('expected 5 beginner categories, got ' + moreBlocks);
      const inp = document.querySelector('[data-testid=block-search]');
      if (!inp) fails.push('search missing in beginner mode');
    }
    const navTxt = ${JSON.stringify(lang)} === 'fa' ? (/[\\u0600-\\u06FF]/.test(labels.join(''))) : (!/[\\u0600-\\u06FF]/.test(labels.join('')));
    if (!navTxt) fails.push('toolbox labels wrong language: ' + labels.join('|'));
    return JSON.stringify(fails);
  })()
`;

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    for (const advanced of [false, true]) {
      const label = advanced ? "advanced" : "beginner";
      // settings screenshots
      const sres = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage32-settings-${label}-${lang}.png`, 1360, 980, {
        waitMs: 600,
        steps: [{ type: "evaluate", expression: settingsFlow(lang, advanced) }],
      });
      const sf = JSON.parse(String(sres.evaluations[0] ?? "[]"));
      if (sf.length) failures.push(...sf.map((f: string) => `settings/${label}/${lang}: ${f}`));
      if (sres.errors.length) failures.push(...sres.errors.map((e: string) => `settings/${label}/${lang} pageerror: ${e}`));
      // workspace screenshots
      const wres = await capture(`${base}/?skipTour=1&lang=${lang}${advanced ? "&mode=advanced" : ""}`, `docs/screenshots/stage32-workspace-${label}-${lang}.png`, 1440, 1000, {
        waitMs: 600,
        steps: [{ type: "evaluate", expression: workspaceFlow(advanced, lang) }],
      });
      const wf = JSON.parse(String(wres.evaluations[0] ?? "[]"));
      if (wf.length) failures.push(...wf.map((f: string) => `workspace/${label}/${lang}: ${f}`));
      if (wres.errors.length) failures.push(...wres.errors.map((e: string) => `workspace/${label}/${lang} pageerror: ${e}`));
      console.log(`stage32 ${label} ${lang}: settings fails=${sf.length}, workspace fails=${wf.length}`);
    }
  }
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 32 failures:", failures);
  process.exit(1);
}
console.log("Stage 32 browser flow passed: beginner default, advanced opt-in remembered, curated toolbox + More, settings disclosure (EN/FA)");
