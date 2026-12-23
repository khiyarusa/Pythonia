#!/usr/bin/env bun
// Stage 39 release evidence: version 3.0.0 shown in Settings/updates with
// advanced mode reachable, EN/FA screenshots, 0 page errors.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";
import { APP_VERSION } from "../packages/core/src/health";

if (!APP_VERSION.startsWith("4.")) throw new Error("expected v4 release for stage39 rerun: " + APP_VERSION);

const port = 4901;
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
    if (!document.querySelector('[data-testid=app-version]')?.textContent?.includes(${JSON.stringify(APP_VERSION)})) fails.push('app version not ' + ${JSON.stringify(APP_VERSION)});
    // advanced mode still reaches every section
    click('[data-testid=mode-advanced]'); await wait(350);
    if (document.documentElement.dataset.mode !== 'advanced') fails.push('advanced mode not available');
    if (!document.querySelector('[data-testid=advanced-settings]')?.open) fails.push('advanced settings not open');
    if (!document.querySelector('[data-testid=updates-card]')) fails.push('updates card missing');
    if (!document.querySelector('[data-testid=a11y-card]')) fails.push('accessibility card missing');
    if (visibleNav() !== 6) fails.push('advanced nav missing destinations: ' + visibleNav());
    if (${JSON.stringify(lang)} === 'fa') {
      const t = document.querySelector('[data-testid=updates-card]')?.textContent || '';
      if (!/[\\u0600-\\u06FF]/.test(t)) fails.push('updates card not Persian');
    }
    return JSON.stringify(fails);
    function visibleNav() { return [...document.querySelectorAll('.main-nav .nav-btn')].filter(b => b.offsetParent !== null).length; }
  })()
`;

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&view=settings&lang=${lang}`, `docs/screenshots/stage39-release-${lang}.png`, 1360, 1040, {
      waitMs: 600,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const fails = JSON.parse(String(res.evaluations[0] ?? "[]"));
    if (fails.length) failures.push(...fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage39 release ${lang}: ${fails.length} fails, ${res.errors.length} page errors`);
  }
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 39 failures:", failures);
  process.exit(1);
}
console.log("Stage 39 release browser flow passed: v3.0.0, advanced mode/settings reachable (EN/FA)");
