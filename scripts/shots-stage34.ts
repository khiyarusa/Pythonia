#!/usr/bin/env bun
// Stage 34 evidence: plain-language renames + in-place glossary tooltips EN/FA.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4894;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const helpers = `
  const fails = [];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 8000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
`;

const settingsFlow = (lang: string) => `
  (async () => {
    ${helpers}
    click('[data-testid=nav-settings]'); await wait(350);
    if (!document.querySelector('[data-testid=advanced-settings]')?.open) click('[data-testid=mode-advanced]'); await wait(300);
    const label = document.querySelector('label[for=update-url]')?.textContent || '';
    if (/manifest/i.test(label)) fails.push('manifest jargon still in update label: ' + label);
    if (${JSON.stringify(lang)} === 'fa' && !/اطلاعات انتشار/.test(label)) fails.push('FA update label not rewritten: ' + label);
    const tip = document.querySelector('[data-testid=glossary-tip][data-term=manifest]');
    if (!tip) fails.push('manifest glossary tip missing');
    tip?.click(); await wait(200);
    const pop = document.querySelector('[data-testid=glossary-pop][data-term=manifest]')?.textContent || '';
    if (pop.length < 40) fails.push('glossary popover empty');
    if (${JSON.stringify(lang)} === 'fa' && !/[\\u0600-\\u06FF]/.test(pop)) fails.push('glossary popover not Persian');
    if (${JSON.stringify(lang)} === 'en' && !/text file|newest version/i.test(pop)) fails.push('glossary popover not plain English: ' + pop);
    return JSON.stringify(fails);
  })()
`;

const packagesFlow = (lang: string) => `
  (async () => {
    ${helpers}
    click('[data-testid=start-building]'); await wait(220);
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Plain App'); await wait(80);
    click('[data-testid=starter-blank]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]'); await wait(900);
    click('[data-testid=packages-open]');
    if (!await waitUntil(() => document.querySelector('[data-testid=packages-dialog]'), 5000)) fails.push('packages dialog did not open');
    const subtitle = document.querySelector('[data-testid=packages-dialog] p.muted')?.textContent || '';
    if (/Python environment/i.test(subtitle)) fails.push('scary environment phrase still in packages subtitle');
    const tip = document.querySelector('[data-testid=packages-dialog] [data-testid=glossary-tip][data-term=environment]');
    if (!tip) fails.push('environment glossary tip missing in packages');
    tip?.click(); await wait(200);
    const pop = document.querySelector('[data-testid=glossary-pop][data-term=environment]')?.textContent || '';
    if (pop.length < 30) fails.push('environment glossary popover empty');
    if (${JSON.stringify(lang)} === 'fa' && !/[\\u0600-\\u06FF]/.test(pop)) fails.push('environment popover not Persian');
    return JSON.stringify(fails);
  })()
`;

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    for (const [name, flow, route] of [
      ["settings", settingsFlow(lang), `/?skipTour=1&lang=${lang}`],
      ["packages", packagesFlow(lang), `/?skipTour=1&lang=${lang}`],
    ] as const) {
      const res = await capture(`${base}${route}`, `docs/screenshots/stage34-${name}-${lang}.png`, 1360, 980, {
        waitMs: 600,
        steps: [{ type: "evaluate", expression: flow }],
      });
      const fails = JSON.parse(String(res.evaluations[0] ?? "[]"));
      if (fails.length) failures.push(...fails.map((f: string) => `${name}/${lang}: ${f}`));
      if (res.errors.length) failures.push(...res.errors.map((e: string) => `${name}/${lang} pageerror: ${e}`));
      console.log(`stage34 ${name} ${lang}: ${fails.length} fails`);
    }
  }
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 34 failures:", failures);
  process.exit(1);
}
console.log("Stage 34 browser flow passed: plain renames + glossary tooltips EN/FA");
