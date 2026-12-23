#!/usr/bin/env bun
// Stage 36 evidence: lazy-loaded views/dialogs, initial home loads only the
// entry chunk, workspace lazy chunk loads on demand; cold-start + interaction
// timing + browser heap measurement (EN/FA).
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4896;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const helpers = `
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(60); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
`;

const homeMeasure = (lang: string) => `
  (async () => {
    ${helpers}
    const fails = [];
    if (!await waitUntil(() => !!document.querySelector('[data-testid=home-screen]'), 6000)) fails.push('home screen missing');
    const nav = performance.getEntriesByType('navigation')[0];
    const jsResources = performance.getEntriesByType('resource').filter(r => /\\.js(\\?|$)/.test(r.name));
    const heap = performance.memory ? performance.memory.usedJSHeapSize : null;
    if (jsResources.length !== 1) fails.push('home should load only 1 JS chunk, got ' + jsResources.length + ': ' + jsResources.map(r => r.name).join(','));
    if (!document.querySelector('[data-testid=start-building]')) fails.push('home not interactive');
    const title = document.querySelector('.hero-calm h1')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa' && !/[\\u0600-\\u06FF]/.test(title)) fails.push('home title not Persian');
    return JSON.stringify({ fails, domContentLoadedMs: Math.round(nav?.domContentLoadedEventEnd ?? 0), loadMs: Math.round(nav?.loadEventEnd ?? 0), nowMs: Math.round(performance.now()), jsChunks: jsResources.map(r => r.name.split('/').pop()), heapMb: heap ? Number((heap / 1048576).toFixed(1)) : null });
  })()
`;

const workspaceFlow = (lang: string) => `
  (async () => {
    ${helpers}
    const fails = [];
    click('[data-testid=start-building]'); await wait(220);
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Light App'); await wait(80);
    click('[data-testid=starter-hello]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    const t0 = performance.now();
    click('[data-testid=wizard-open-workspace]');
    const ok = await waitUntil(() => !!document.querySelector('[data-testid=workspace]') && !!document.querySelector('.blockly-workspace-container'), 8000);
    const openMs = Math.round(performance.now() - t0);
    if (!ok) fails.push('workspace did not load');
    const jsResources = performance.getEntriesByType('resource').filter(r => /\\.js(\\?|$)/.test(r.name));
    if (jsResources.length < 2) fails.push('workspace lazy chunk did not load on demand');
    // advanced dialog chunks must not be loaded until opened
    const dialogChunks = jsResources.filter(r => /(PackagesDialog|MarketplaceDialog|DataDialog|DebugDialog|ReplDialog|Settings)-/.test(r.name));
    if (dialogChunks.length !== 0) fails.push('advanced dialog chunks loaded eagerly: ' + dialogChunks.map(r => r.name).join(','));
    const heap = performance.memory ? performance.memory.usedJSHeapSize : null;
    return JSON.stringify({ fails, openMs, jsChunks: jsResources.length, heapMb: heap ? Number((heap / 1048576).toFixed(1)) : null });
  })()
`;

let failures: string[] = [];
const metrics: any = {};
try {
  for (const lang of ["en", "fa"]) {
    const h = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage36-home-${lang}.png`, 1360, 860, {
      waitMs: 250,
      steps: [{ type: "evaluate", expression: homeMeasure(lang) }],
    });
    const ho = JSON.parse(String(h.evaluations[0] ?? "{}"));
    if (ho.fails?.length) failures.push(...ho.fails.map((f: string) => `home/${lang}: ${f}`));
    if (h.errors.length) failures.push(...h.errors.map((e: string) => `home/${lang} pageerror: ${e}`));
    metrics[`home_${lang}`] = ho;
    const w = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage36-workspace-${lang}.png`, 1440, 1000, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: workspaceFlow(lang) }],
    });
    const wo = JSON.parse(String(w.evaluations[0] ?? "{}"));
    if (wo.fails?.length) failures.push(...wo.fails.map((f: string) => `workspace/${lang}: ${f}`));
    if (w.errors.length) failures.push(...w.errors.map((e: string) => `workspace/${lang} pageerror: ${e}`));
    metrics[`workspace_${lang}`] = wo;
    console.log(`stage36 ${lang}: home dom ${ho.domContentLoadedMs}ms heap ${ho.heapMb}MB chunks ${ho.jsChunks?.length}; workspace open ${wo.openMs}ms lazy chunks ${wo.jsChunks}`);
  }
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 36 failures:", failures);
  process.exit(1);
}
console.log("Stage 36 metrics:", JSON.stringify(metrics));
console.log("Stage 36 browser flow passed: single entry chunk on home, lazy workspace/dialog chunks on demand, EN/FA");
