#!/usr/bin/env bun
// Stage 46 evidence: 6 curated one-click library packs, install/remove/update
// in-app, plain size/compat, offline cache, lockfile, failure recovery; EN/FA.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4916;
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
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 7000)) return JSON.stringify({ fails: ['wizard missing'] });
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Packs Lab'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(200);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=editor-panel]'), 9000)) fails.push('workspace missing');
    click('[data-testid=packages-open]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=packages-dialog]'), 6000)) fails.push('packages dialog missing');
    for (const id of ['web','bot','data','game','automation','ai-lite']) {
      if (!document.querySelector('[data-testid=library-pack-' + id + ']')) fails.push('missing pack ' + id);
    }
    if (!document.querySelector('[data-testid=pack-size-web]')?.textContent?.match(/3\\.8|MB|مگابایت/)) fails.push('size not shown plainly');
    if (!document.querySelector('[data-testid=pack-compat-web]')?.textContent?.includes('3.10')) fails.push('python compat not shown');
    // install web pack one click
    click('[data-testid=pack-install-web]'); await wait(250);
    if (document.querySelector('[data-testid=library-pack-web]')?.getAttribute('data-installed') !== '1') fails.push('web pack not marked installed');
    const deps = document.querySelector('[data-testid=deps-list]')?.textContent || '';
    if (!deps.includes('flask') || !deps.includes('requests')) fails.push('web pack deps not added: ' + deps);
    if (!document.querySelector('[data-testid=pack-message]')) fails.push('pack success message missing');
    const cache = JSON.parse(localStorage.getItem('pythonia.librarypackcache.v4') || '{}');
    if (Object.keys(cache.packs || {}).length !== 6) fails.push('offline cache not populated');
    const lockText = document.querySelector('[data-testid=pack-lockfile]')?.textContent || '';
    if (!lockText.includes('flask') && !document.querySelector('[data-testid=pack-lockfile] pre')?.textContent?.includes('flask')) fails.push('lockfile missing deps');
    // remove, then reinstall for final state
    click('[data-testid=pack-remove-web]'); await wait(200);
    const depsAfter = document.querySelector('[data-testid=deps-list]')?.textContent || '';
    if (depsAfter.includes('flask')) fails.push('remove did not drop pack deps');
    click('[data-testid=pack-install-web]'); await wait(200);
    // test update action wiring: force old installed version in state then reload? core tests cover update logic
    const state = JSON.parse(localStorage.getItem('pythonia.librarypacks.v4') || '{}');
    const anyProject = Object.keys(state)[0];
    if (!anyProject || !JSON.parse(state[anyProject]).installed.web) fails.push('pack state not saved locally');
    if (${JSON.stringify(lang)} === 'fa') {
      if (!/[\\u0600-\\u06FF]/.test(document.querySelector('[data-testid=library-packs]')?.textContent || '')) fails.push('packs section not Persian');
    }
    return JSON.stringify({ fails, packs: Object.keys(cache.packs || {}).length });
  })()
`;
let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage46-library-packs-${lang}.png`, 1440, 1040, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage46 packs ${lang}: cached=${out.packs} fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
} finally { server.stop(true); }
if (failures.length) { console.error("Stage 46 failures:", failures); process.exit(1); }
console.log("Stage 46 one-click library packs passed (EN/FA)");
