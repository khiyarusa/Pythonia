#!/usr/bin/env bun
// Stage 48 evidence: one-click executable export plan (.exe / .app / .AppImage)
// with name/icon/version wizard, size report, app package download, local
// toolchain detection + graceful fallback; EN/FA screenshots.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4918;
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
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 7000)) return JSON.stringify({ fails: ['wizard'] });
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Pack Lab'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(200);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=editor-panel]'), 9000)) fails.push('workspace');
    click('[data-testid=export-open]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=exe-section]'), 6000)) fails.push('exe section missing');
    await wait(400); // toolchain status fetch
    const tc = document.querySelector('[data-testid=exe-toolchain]');
    if (tc?.getAttribute('data-local') !== '0') fails.push('toolchain detection unexpected: ' + tc?.getAttribute('data-local'));
    const art = () => document.querySelector('[data-testid=exe-artifact]')?.textContent || '';
    if (!art().includes('.exe')) fails.push('default windows artifact missing .exe: ' + art());
    if (Number(document.querySelector('[data-testid=exe-size]')?.getAttribute('data-size')) < 30) fails.push('size estimate missing');
    if (document.querySelectorAll('[data-testid=exe-steps] li').length < 4) fails.push('steps missing');
    click('[data-testid=exe-target-linux]'); await wait(120);
    if (!art().includes('.AppImage')) fails.push('linux artifact wrong: ' + art());
    click('[data-testid=exe-target-macos]'); await wait(120);
    if (!art().includes('.dmg')) fails.push('mac artifact wrong: ' + art());
    setVal(document.querySelector('[data-testid=exe-name]'), 'Sara App'); await wait(60);
    setVal(document.querySelector('[data-testid=exe-version]'), 'v1'); await wait(100);
    if (!document.querySelector('[data-testid=exe-error]')) fails.push('invalid version not rejected');
    if (document.querySelector('[data-testid=exe-package]')?.disabled !== true) fails.push('package button not disabled on invalid');
    setVal(document.querySelector('[data-testid=exe-version]'), '2.0.1'); await wait(100);
    if (!art().includes('Sara-App_2.0.1')) fails.push('artifact name not customized: ' + art());
    if (!document.querySelector('[data-testid=exe-steps]')?.textContent?.includes('2.0.1')) fails.push('steps not updated');
    click('[data-testid=exe-target-windows]'); await wait(100);
    click('[data-testid=exe-package]'); await wait(200);
    if (!document.querySelector('[data-testid=exe-success]')) fails.push('package success message missing');
    if (${JSON.stringify(lang)} === 'fa') {
      if (!/[\\u0600-\\u06FF]/.test(document.querySelector('[data-testid=exe-section]')?.textContent || '')) fails.push('exe section not Persian');
    }
    return JSON.stringify({ fails, artifact: art(), size: document.querySelector('[data-testid=exe-size]')?.getAttribute('data-size') });
  })()
`;
let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage48-executable-export-${lang}.png`, 1440, 1040, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage48 exe ${lang}: artifact=${out.artifact} size=${out.size}MB fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
} finally { server.stop(true); }
if (failures.length) { console.error("Stage 48 failures:", failures); process.exit(1); }
console.log("Stage 48 executable export + perf pass passed (EN/FA)");
