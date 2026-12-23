#!/usr/bin/env bun
// Stage 45 evidence: real-project templates (6), one-click customize wizard
// (name/title/theme/token), live preview, run, export, secrets stay local;
// each template end-to-end headless is also covered in core tests. EN/FA shots.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4915;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const flow = (lang: string) => `
  (async () => {
    const fails = [];
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 9000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    click('[data-testid=nav-templates]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=templates-view]'), 7000)) return JSON.stringify({ fails: ['templates view missing'] });
    for (const id of ['telegram-bot','simple-website','game-2d','file-organizer','weather-dashboard']) {
      if (!document.querySelector('[data-testid=template-card-' + id + ']')) fails.push('missing template card ' + id);
    }
    // 1) website template: customize -> create -> run -> export
    click('[data-testid=template-use-simple-website]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=template-wizard]'), 3000)) fails.push('wizard did not open');
    setVal(document.querySelector('[data-testid=template-wizard-name]'), 'Sara Site'); await wait(60);
    setVal(document.querySelector('[data-testid=template-wizard-title-input]'), 'Sara Studio'); await wait(60);
    setVal(document.querySelector('[data-testid=template-wizard-headline]'), 'Sara makes websites'); await wait(60);
    click('[data-testid=template-wizard-theme-ocean]'); await wait(150);
    const preview = document.querySelector('[data-testid=template-wizard-preview]')?.textContent || '';
    if (!preview.includes('Sara Studio') || !preview.includes('ocean')) fails.push('live preview did not update');
    if (${JSON.stringify(lang)} === 'fa') {
      if (!/[\\u0600-\\u06FF]/.test(document.querySelector('[data-testid=template-wizard]')?.textContent || '')) fails.push('wizard not Persian');
    }
    click('[data-testid=template-wizard-create]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=editor-panel]'), 8000)) fails.push('workspace did not open');
    await wait(400);
    click('[data-testid=run-button]');
    if (!await waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited' && document.querySelector('[data-testid=runner-status]')?.dataset.exit === '0', 14000)) fails.push('website template did not run');
    const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
    if (!out.includes('Built page: Sara Site') && !out.includes('Sara Studio')) fails.push('run output missing customized title: ' + out.slice(0,120));
    // saved project has customization, no token
    const irKey = Object.keys(localStorage).find(k => k.startsWith('pythonia.ir.') && !k.includes('journal') && !k.includes('recovered') && !k.includes('template'));
    const saved = irKey ? localStorage.getItem(irKey) || '' : '';
    if (!saved.includes('Sara Studio')) fails.push('saved project lacks custom title');
    if (document.querySelector('[data-testid=export-open]')) { click('[data-testid=export-open]'); }
    if (!await waitUntil(() => !!document.querySelector('[data-testid=export-dialog]'), 5000)) fails.push('export dialog missing');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(150);
    // 2) telegram bot: token validation + local-only token
    click('[data-testid=workspace-home]'); await wait(200);
    click('[data-testid=nav-templates]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=template-use-telegram-bot]'), 5000)) fails.push('templates reload failed');
    click('[data-testid=template-use-telegram-bot]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=template-wizard-token]'), 3000)) fails.push('telegram token field missing');
    const token = ['777777777', 'AAbbCCddEEffGGhhIIjjKKllMMnnOOpp'].join(':');
    setVal(document.querySelector('[data-testid=template-wizard-token]'), 'bad token'); await wait(120);
    if (!document.querySelector('[data-testid=template-wizard-error]')) fails.push('bad token not rejected');
    if (document.querySelector('[data-testid=template-wizard-create]')?.disabled !== true) fails.push('create not disabled on bad token');
    setVal(document.querySelector('[data-testid=template-wizard-token]'), token); await wait(120);
    if (document.querySelector('[data-testid=template-wizard-create]')?.disabled) fails.push('create disabled on good token');
    click('[data-testid=template-wizard-create]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=editor-panel]'), 8000)) fails.push('bot workspace did not open');
    await wait(250);
    const anyProjectHasToken = Object.keys(localStorage).filter(k => k.startsWith('pythonia.ir.') && !k.includes('local.env')).some(k => (localStorage.getItem(k) || '').includes(token));
    if (anyProjectHasToken) fails.push('token leaked into project storage');
    const envKeys = Object.keys(localStorage).filter(k => k.startsWith('pythonia.local.env.'));
    if (envKeys.length === 0) fails.push('local env token not saved separately');
    // 3) reopen website wizard for screenshot (live preview visible)
    click('[data-testid=workspace-home]'); await wait(200);
    click('[data-testid=nav-templates]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=template-use-simple-website]'), 5000)) fails.push('templates reload 2 failed');
    click('[data-testid=template-use-simple-website]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=template-wizard]'), 3000)) fails.push('wizard screenshot open failed');
    setVal(document.querySelector('[data-testid=template-wizard-name]'), ${JSON.stringify(lang === "fa" ? "سایت سارا" : "Sara Site")}); await wait(60);
    setVal(document.querySelector('[data-testid=template-wizard-title-input]'), ${JSON.stringify(lang === "fa" ? "استودیو سارا" : "Sara Studio")}); await wait(60);
    click('[data-testid=template-wizard-theme-ocean]'); await wait(200);
    return JSON.stringify({ fails, runOut: out.slice(0, 80), envKeys: envKeys.length });
  })()
`;
let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage45-template-wizard-${lang}.png`, 1440, 980, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage45 templates ${lang}: envKeys=${out.envKeys} fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
} finally { server.stop(true); }
if (failures.length) { console.error("Stage 45 failures:", failures); process.exit(1); }
console.log("Stage 45 real-project templates & customize wizard passed (EN/FA)");
