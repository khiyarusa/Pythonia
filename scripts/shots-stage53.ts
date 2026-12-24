#!/usr/bin/env bun
// Stage 53 evidence: phone-width (390x844) clean UI — 4-item bottom nav,
// full-screen block canvas, slide-up sheets, >=44px touch targets, RTL Persian,
// Android honest "Run on your computer" guide (no fake run button).
// EN/FA phone screenshots + 0 page errors.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4971;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const phoneFlow = (lang: string, android = false) => `
  (async () => {
    const fails = [];
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    const nav = document.querySelector('[data-testid=mobile-nav]');
    if (!nav) fails.push('mobile bottom nav missing');
    else {
      if (getComputedStyle(nav).display === 'none') fails.push('mobile nav hidden at 390px');
      const btns = [...nav.querySelectorAll('.mobile-nav-btn')];
      if (btns.length !== 4) fails.push('expected 4 bottom destinations, got ' + btns.length);
      for (const b of btns) if (b.getBoundingClientRect().height < 44) fails.push('bottom nav target < 44px');
    }
    const choices = [...document.querySelectorAll('.choice-row .choice-card')];
    if (choices.length !== 3) fails.push('expected 3 home choices, got ' + choices.length);
    for (const c of choices) if (c.getBoundingClientRect().height < 44) fails.push('choice target < 44px');
    if (document.documentElement.scrollWidth > innerWidth + 2) fails.push('horizontal overflow on phone home');
    if (!document.querySelector('[data-testid=home-more]')) fails.push('more options missing');
    if (${JSON.stringify(lang)} === 'fa') {
      if (document.documentElement.dir !== 'rtl') fails.push('FA not RTL');
      if (!/[\\u0600-\\u06FF]/.test(nav?.textContent || '')) fails.push('mobile nav not Persian');
    }
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 7000)) return JSON.stringify({ fails: [...fails, 'wizard missing'] });
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Phone Demo'); await wait(80);
    click('[data-testid=starter-hello]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace]'), 10000)) return JSON.stringify({ fails: [...fails, 'workspace missing'] });
    if (document.querySelector('[data-testid=guided-skip]')) { click('[data-testid=guided-skip]'); await wait(200); }
    await wait(350);
    const grid = document.querySelector('[data-testid=workspace-grid]').getBoundingClientRect();
    if (grid.width < innerWidth - 12) fails.push('canvas not full width: ' + Math.round(grid.width));
    const editor = document.querySelector('[data-testid=editor-panel]').getBoundingClientRect();
    if (editor.width < innerWidth - 20) fails.push('editor column squeezed: ' + Math.round(editor.width));
    for (const sel of ['[data-testid=drawer-files]', '[data-testid=drawer-code]', '[data-testid=drawer-console]']) {
      const el = document.querySelector(sel);
      if (!el) fails.push('toolbar missing ' + sel);
      else if (el.getBoundingClientRect().height < 40) fails.push('toolbar target small: ' + sel);
    }
    // Open code sheet and verify it is a bottom sheet
    click('[data-testid=drawer-code]'); await wait(450);
    const codePanel = document.querySelector('[data-drawer-panel=code]');
    const cr = codePanel.getBoundingClientRect();
    if (codePanel.dataset.open !== '1') fails.push('code sheet did not open');
    if (cr.width < innerWidth - 2) fails.push('code sheet not full width: ' + Math.round(cr.width));
    if (cr.top < innerHeight * 0.12) fails.push('code panel is not a bottom sheet (top=' + Math.round(cr.top) + ')');
    if (cr.bottom > innerHeight + 2) fails.push('code sheet overflows bottom');
    if (!codePanel.textContent.includes('print(')) fails.push('generated Python missing in code sheet');
    if (!document.querySelector('[data-testid=drawer-scrim]')) fails.push('sheet scrim missing');
    if (${JSON.stringify(lang)} === 'fa' && !/[\\u0600-\\u06FF]/.test(codePanel.textContent || '')) fails.push('code sheet not Persian');
    return JSON.stringify({ fails, sheetTop: Math.round(cr.top), android: ${android} });
  })()
`;

const runOrGuideFlow = (android: boolean) => `
  (async () => {
    const fails = [];
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const close = document.querySelector('[data-testid=drawer-code-close]');
    if (close) close.click(); await wait(250);
    click('[data-testid=drawer-console]'); await wait(400);
    const panel = document.querySelector('[data-drawer-panel=console]');
    if (!panel || panel.dataset.open !== '1') return JSON.stringify({ fails: ['console sheet did not open'] });
    if (${android}) {
      const guide = panel.querySelector('[data-testid=run-console]');
      if (!guide || guide.dataset.mode !== 'android-guide') fails.push('android guide missing');
      if (panel.querySelector('[data-testid=run-button]')) fails.push('fake run button present on Android');
      if (!panel.querySelector('[data-testid=android-export-cta]')) fails.push('export CTA missing in Android guide');
      if (!/[\\u0600-\\u06FF]/.test(guide?.textContent || '')) fails.push('Android guide not Persian');
      return JSON.stringify({ fails });
    }
    // Web/desktop: Run really executes Python through the local service.
    const runBtn = panel.querySelector('[data-testid=run-button]');
    if (!runBtn) return JSON.stringify({ fails: [...fails, 'run button missing on web'] });
    runBtn.click();
    if (!await waitUntil(() => {
      const s = document.querySelector('[data-testid=runner-status]')?.getAttribute('data-status');
      return s && s !== 'idle' && s !== 'starting' && s !== 'running';
    }, 12000)) fails.push('run did not finish');
    const status = document.querySelector('[data-testid=runner-status]')?.getAttribute('data-status');
    const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
    if (status !== 'exited') fails.push('run status ' + status);
    if (!out.includes('Hello, world!')) fails.push('console output missing hello: ' + out.slice(0, 80));
    return JSON.stringify({ fails, status, out: out.trim().slice(0, 60) });
  })()
`;

let failures: string[] = [];
async function run(label: string, url: string, shot: string, expr: string, android = false) {
  const res = await capture(url, shot, 390, 844, {
    waitMs: 400,
    steps: [
      { type: "waitFor", selector: "[data-testid=start-building]", timeoutMs: 15000 },
      { type: "evaluate", expression: expr },
    ],
  });
  const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
  if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${label}: ${f}`));
  if (res.errors.length) failures.push(...res.errors.map((e: string) => `${label} pageerror: ${e}`));
  console.log(`stage53 ${label}: fails=${out.fails?.length ?? 0} errors=${res.errors.length} ${JSON.stringify({ status: out.status, sheetTop: out.sheetTop })}`);
}

try {
  const homeOnly = (lang: string) => `
    (async () => {
      const fails = [];
      const nav = document.querySelector('[data-testid=mobile-nav]');
      if (!nav) fails.push('mobile bottom nav missing');
      else {
        if (getComputedStyle(nav).display === 'none') fails.push('mobile nav hidden at 390px');
        const btns = [...nav.querySelectorAll('.mobile-nav-btn')];
        if (btns.length !== 4) fails.push('expected 4 bottom destinations, got ' + btns.length);
        for (const b of btns) if (b.getBoundingClientRect().height < 44) fails.push('bottom nav target < 44px');
      }
      const choices = [...document.querySelectorAll('.choice-row .choice-card')];
      if (choices.length !== 3) fails.push('expected 3 home choices, got ' + choices.length);
      for (const c of choices) if (c.getBoundingClientRect().height < 44) fails.push('choice target < 44px');
      if (document.documentElement.scrollWidth > innerWidth + 2) fails.push('horizontal overflow on phone home');
      if (!document.querySelector('[data-testid=home-more]')) fails.push('more options missing');
      if (${JSON.stringify(lang)} === 'fa') {
        if (document.documentElement.dir !== 'rtl') fails.push('FA not RTL');
        if (!/[\\u0600-\\u06FF]/.test(document.querySelector('.hero-calm h1')?.textContent || '')) fails.push('home title not Persian');
      }
      return JSON.stringify({ fails });
    })()
  `;
  for (const lang of ["en", "fa"]) {
    await run(`home-${lang}`, `${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage53-phone-home-${lang}.png`, homeOnly(lang));
    await run(`workspace-${lang}`, `${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage53-phone-code-${lang}.png`, phoneFlow(lang));
  }
  // Run/web flow on the phone width (after creating project in same session flow)
  const flowWithCreateAndRun = (lang: string, android: boolean) => `
    (async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const waitUntil = async (fn, ms = 10000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
      const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
      const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
      click('[data-testid=start-building]');
      if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 7000)) return JSON.stringify({ fails: ['wizard missing'] });
      setVal(document.querySelector('[data-testid=wizard-name]'), 'Phone Run'); await wait(80);
      click('[data-testid=wizard-create]'); await wait(220);
      click('[data-testid=wizard-open-workspace]');
      if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace]'), 10000)) return JSON.stringify({ fails: ['workspace missing'] });
      if (document.querySelector('[data-testid=guided-skip]')) { click('[data-testid=guided-skip]'); await wait(200); }
      await wait(300);
      const result = ${runOrGuideFlow(android)};
      return result;
    })()
  `;
  {
    const res = await capture(`${base}/?skipTour=1&lang=en`, `docs/screenshots/stage53-phone-run-en.png`, 390, 844, {
      waitMs: 400,
      steps: [
        { type: "waitFor", selector: "[data-testid=start-building]", timeoutMs: 15000 },
        { type: "evaluate", expression: flowWithCreateAndRun("en", false) },
      ],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `phone-run: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `phone-run pageerror: ${e}`));
    console.log(`stage53 phone-run: fails=${out.fails?.length ?? 0} status=${out.status} out=${out.out}`);
  }
  {
    const res = await capture(`${base}/?skipTour=1&platform=android&lang=fa`, `docs/screenshots/stage53-phone-android-guide-fa.png`, 390, 844, {
      waitMs: 400,
      steps: [
        { type: "waitFor", selector: "[data-testid=start-building]", timeoutMs: 15000 },
        { type: "evaluate", expression: flowWithCreateAndRun("fa", true) },
      ],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `android-guide: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `android-guide pageerror: ${e}`));
    console.log(`stage53 android-guide-fa: fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
  // FA phone workspace + code sheet screenshot
  {
    const faCreate = `
      (async () => {
        const wait = (ms) => new Promise(r => setTimeout(r, ms));
        const waitUntil = async (fn, ms = 10000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
        const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
        const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
        const fails = [];
        click('[data-testid=start-building]');
        if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 7000)) return JSON.stringify({ fails: ['wizard missing'] });
        setVal(document.querySelector('[data-testid=wizard-name]'), 'پروژه من'); await wait(80);
        click('[data-testid=wizard-create]'); await wait(220);
        click('[data-testid=wizard-open-workspace]');
        if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace]'), 10000)) fails.push('workspace missing');
        if (document.querySelector('[data-testid=guided-skip]')) { click('[data-testid=guided-skip]'); await wait(200); }
        click('[data-testid=drawer-code]'); await wait(350);
        if (document.documentElement.dir !== 'rtl') fails.push('not RTL');
        if (!(document.querySelector('[data-drawer-panel=code]')?.textContent || '').includes('print(')) fails.push('no code in FA sheet');
        return JSON.stringify({ fails });
      })()
    `;
    const res = await capture(`${base}/?skipTour=1&lang=fa`, `docs/screenshots/stage53-phone-code-fa.png`, 390, 844, {
      waitMs: 400,
      steps: [
        { type: "waitFor", selector: "[data-testid=start-building]", timeoutMs: 15000 },
        { type: "evaluate", expression: faCreate },
      ],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `fa-code: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `fa-code pageerror: ${e}`));
    console.log(`stage53 fa-code: fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
  // EN code sheet screenshot
  {
    const enCreate = `
      (async () => {
        const wait = (ms) => new Promise(r => setTimeout(r, ms));
        const waitUntil = async (fn, ms = 10000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
        const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
        const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
        const fails = [];
        click('[data-testid=start-building]');
        if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 7000)) return JSON.stringify({ fails: ['wizard missing'] });
        setVal(document.querySelector('[data-testid=wizard-name]'), 'Phone Code'); await wait(80);
        click('[data-testid=wizard-create]'); await wait(220);
        click('[data-testid=wizard-open-workspace]');
        if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace]'), 10000)) fails.push('workspace missing');
        if (document.querySelector('[data-testid=guided-skip]')) { click('[data-testid=guided-skip]'); await wait(200); }
        return JSON.stringify({ fails });
      })()
    `;
    const res = await capture(`${base}/?skipTour=1&lang=en`, `docs/screenshots/stage53-phone-workspace-en.png`, 390, 844, {
      waitMs: 400,
      steps: [
        { type: "waitFor", selector: "[data-testid=start-building]", timeoutMs: 15000 },
        { type: "evaluate", expression: enCreate },
      ],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `en-workspace: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `en-workspace pageerror: ${e}`));
  }
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 53 failures:", failures);
  process.exit(1);
}
console.log("Stage 53 phone UI flow passed (EN/FA, web run + Android guide)");
