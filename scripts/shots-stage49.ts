#!/usr/bin/env bun
// Stage 49 release evidence: v4.0.0 shown in Settings/updates, advanced mode
// reachable, prerequisites panel present, EN/FA screenshots, 0 page errors.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";
import { APP_VERSION } from "../packages/core/src/health";

if (APP_VERSION !== "4.0.0") throw new Error("APP_VERSION is not 4.0.0: " + APP_VERSION);

const port = 4919;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const flow = (lang: string) => `
  (async () => {
    const fails = [];
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 8000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=nav-settings]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=app-version]'), 6000)) fails.push('settings did not load');
    if (!document.querySelector('[data-testid=app-version]')?.textContent?.includes('4.0.0')) fails.push('app version not 4.0.0');
    if (!document.querySelector('[data-testid=prereq-card]')) fails.push('prerequisites panel missing in 4.0');
    click('[data-testid=mode-advanced]'); await wait(350);
    if (document.documentElement.dataset.mode !== 'advanced') fails.push('advanced mode not available');
    if (!document.querySelector('[data-testid=advanced-settings]')?.open) fails.push('advanced settings not open');
    if (!document.querySelector('[data-testid=updates-card]')) fails.push('updates card missing');
    if (!document.querySelector('[data-testid=a11y-card]')) fails.push('accessibility card missing');
    if (${JSON.stringify(lang)} === 'fa') {
      const t = document.querySelector('[data-testid=updates-card]')?.textContent || '';
      if (!/[\\u0600-\\u06FF]/.test(t)) fails.push('updates card not Persian');
      if (document.documentElement.dir !== 'rtl') fails.push('FA not RTL');
    }
    return JSON.stringify({ fails });
  })()
`;
let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&view=settings&lang=${lang}`, `docs/screenshots/stage49-release-${lang}.png`, 1360, 1080, {
      waitMs: 600,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage49 release ${lang}: fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
} finally { server.stop(true); }
if (failures.length) { console.error("Stage 49 failures:", failures); process.exit(1); }
console.log("Stage 49 release 4.0.0 browser flow passed (EN/FA)");
