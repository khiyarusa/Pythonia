#!/usr/bin/env bun
// Stage 63 browser evidence: 3-minute beginner golden path in EN + FA with
// real clicks counted and timed, 5 interactive 3-minute paths with automatic
// check, badges, resume-last-lesson, and phone path modal screenshots.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4963;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const beginnerScenario = (lang: string) => `
(async () => {
  const started = performance.now();
  const fails = [];
  let clicks = 0;
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 14000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  document.addEventListener("click", (e) => {
    const el = e.target && e.target.closest && e.target.closest("button, a[href], [role=button], summary");
    if (el) clicks++;
  }, true);
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  if (!await waitUntil(() => !!document.querySelector('[data-testid=home-screen]'))) return JSON.stringify({ fails: ['home missing'] });
  if (document.querySelectorAll('.choice-row .choice-card').length > 3) fails.push('home has more than 3 choices');
  // Golden path: Home → New project → Hello starter → workspace guide → add → run → change → finish.
  click('[data-testid=start-building]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'))) return JSON.stringify({ fails: ['wizard missing'] });
  setVal(document.querySelector('[data-testid=wizard-name]'), 'My First App'); await wait(80);
  click('[data-testid=starter-hello]'); await wait(50);
  click('[data-testid=wizard-create]'); await wait(220);
  click('[data-testid=wizard-open-workspace]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace]'))) return JSON.stringify({ fails: ['workspace missing'] });
  if (!await waitUntil(() => !!document.querySelector('[data-testid=guided-path]'))) fails.push('guided path missing');
  const guideStepAttr = document.querySelector('[data-testid=workspace]')?.getAttribute('data-guided-step');
  if (guideStepAttr !== '0') fails.push('guide highlight step missing: ' + guideStepAttr);
  click('[data-testid=guided-add-block]');
  if (!await waitUntil(() => document.querySelector('[data-testid=guided-path]')?.getAttribute('data-step') === '1')) fails.push('guide did not advance to run step');
  click('[data-testid=guided-run-button]');
  if (!await waitUntil(() => {
    const s = document.querySelector('[data-testid=runner-status]')?.getAttribute('data-status');
    return s === 'exited';
  }, 14000)) fails.push('run did not finish');
  else {
    const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
    if (!out.includes('Hello')) fails.push('run output missing Hello: ' + out.slice(0, 50));
  }
  if (!await waitUntil(() => !!document.querySelector('[data-testid=guided-message-input]'), 8000)) fails.push('change step missing');
  const msg = document.querySelector('[data-testid=guided-message-input]');
  if (msg) {
    setVal(msg, ${JSON.stringify(lang === "fa" ? "سلام دنیا" : "My first app!")}); await wait(100);
    click('[data-testid=guided-change-apply]'); await wait(260);
  }
  if (!await waitUntil(() => !!document.querySelector('[data-testid=guided-finish]'))) fails.push('finish step missing');
  click('[data-testid=guided-finish]'); await wait(260);
  if (!document.querySelector('[data-testid=guided-done]')) fails.push('done card missing');
  if (!document.querySelector('[data-testid=studio-confetti]')) fails.push('celebration missing after finish');
  const elapsedMs = Math.round(performance.now() - started);
  const goldenClicks = clicks;
  // Now visit Learn: 5 paths, check my work, badges, resume last lesson.
  click('[data-testid=nav-learn]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=learn-view]'))) return JSON.stringify({ fails: [...fails, 'learn missing'] });
  const pathCards = document.querySelectorAll('[data-testid^=path-card-]').length;
  if (pathCards < 5) fails.push('expected 5 beginner paths, got ' + pathCards);
  click('[data-testid=path-open-first-app]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=path-modal]'))) fails.push('path modal missing');
  if (!document.querySelector('[data-testid=path-goal]')?.textContent?.trim()) fails.push('path goal missing');
  if (document.querySelectorAll('.path-step').length < 3) fails.push('path steps missing');
  if (!document.querySelector('.path-common')) fails.push('common mistake missing');
  if (!document.querySelector('.path-challenge')) fails.push('challenge missing');
  click('[data-testid=path-check]'); await wait(220);
  const checkMsg = document.querySelector('[data-testid=path-check-msg]');
  if (!checkMsg || checkMsg.getAttribute('data-ok') !== '1') fails.push('path auto-check failed after real run: ' + (checkMsg?.textContent || 'none'));
  click('[data-testid=path-close]'); await wait(120);
  const firstRun = document.querySelector('[data-testid=badge-first-run]')?.getAttribute('data-earned');
  if (firstRun !== '1') fails.push('first-run badge not earned: ' + firstRun);
  const firstPath = document.querySelector('[data-testid=badge-first-path]')?.getAttribute('data-earned');
  if (firstPath !== '1') fails.push('first-path badge not earned after check: ' + firstPath);
  // Resume last lesson from saved place.
  click('[data-testid=lesson-start-first-10-minutes]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=lesson-modal]'))) fails.push('lesson modal missing');
  click('[data-testid=lesson-next]'); await wait(180);
  click('.lesson-modal .icon-btn'); await wait(180);
  if (!await waitUntil(() => !!document.querySelector('[data-testid=resume-lesson]'), 3000)) fails.push('resume lesson banner missing');
  click('[data-testid=resume-lesson-open]'); await wait(250);
  const slideLabel = document.querySelector('[data-testid=lesson-modal] .muted.small')?.textContent || '';
  if (!(/2/.test(slideLabel))) fails.push('resume did not reopen at slide 2: ' + slideLabel);
  if (elapsedMs > 180000) fails.push('beginner golden path over 3 minutes: ' + elapsedMs);
  if (goldenClicks > 15) fails.push('too many golden-path clicks: ' + goldenClicks);
  if (${JSON.stringify(lang)} === 'fa' && document.documentElement.dir !== 'rtl') fails.push('FA not RTL');
  const overflow = document.documentElement.scrollWidth > innerWidth + 1;
  if (overflow) fails.push('horizontal overflow');
  return JSON.stringify({ fails, clicks: goldenClicks, elapsedMs, pathCards, lang: ${JSON.stringify(lang)} });
})()
`;

const phonePathScenario = (lang: string) => `
(async () => {
  const fails = [];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  if (!await waitUntil(() => !!document.querySelector('[data-testid=home-screen]'))) return JSON.stringify({ fails: ['home missing phone'] });
  document.querySelector('[data-testid=nav-learn]')?.click();
  if (!await waitUntil(() => !!document.querySelector('[data-testid=learn-view]'))) return JSON.stringify({ fails: ['learn missing phone'] });
  if (document.querySelectorAll('[data-testid^=path-card-]').length < 5) fails.push('5 paths not rendered on phone');
  const cardBtn = document.querySelector('[data-testid=path-open-guessing-game]');
  if (cardBtn) {
    const r = cardBtn.getBoundingClientRect();
    if (r.height < 44 || r.width < 44) fails.push('path button touch target too small: ' + Math.round(r.width) + 'x' + Math.round(r.height));
    cardBtn.click();
  } else fails.push('path card button missing on phone');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=path-modal]'))) fails.push('path modal missing on phone');
  const modal = document.querySelector('[data-testid=path-modal]');
  if (modal) {
    const r = modal.getBoundingClientRect();
    if (r.width > innerWidth + 1) fails.push('path modal wider than phone');
    const check = document.querySelector('[data-testid=path-check]');
    if (check) { const cr = check.getBoundingClientRect(); if (cr.height < 44) fails.push('path check button < 44px'); }
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) fails.push('phone horizontal overflow');
  if (document.documentElement.dir !== ${JSON.stringify(lang === "fa" ? "rtl" : "ltr")}) fails.push('phone dir wrong: ' + document.documentElement.dir);
  return JSON.stringify({ fails });
})()
`;

let failures: string[] = [];
async function run(label: string, url: string, shot: string, width: number, height: number, expr: string) {
  const res = await capture(url, shot, width, height, { waitMs: 700, steps: [{ type: "evaluate", expression: expr }] });
  const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
  if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${label}: ${f}`));
  if (res.errors.length) failures.push(...res.errors.map((e: string) => `${label} pageerror: ${e}`));
  console.log(`stage63 ${label}: fails=${out.fails?.length ?? 0} clicks=${out.clicks ?? "-"} elapsedMs=${out.elapsedMs ?? "-"} pathCards=${out.pathCards ?? "-"}`);
}

try {
  for (const lang of ["en", "fa"]) {
    await run(`beginner-${lang}`, `${base}/?skipTour=1&guided=1&lang=${lang}`, `docs/screenshots/stage63-beginner-${lang}.png`, 1280, 820, beginnerScenario(lang));
  }
  for (const lang of ["en", "fa"]) {
    await run(`learn-phone-${lang}`, `${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage63-learn-phone-${lang}.png`, 390, 844, phonePathScenario(lang));
  }
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 63 failures:", failures);
  process.exit(1);
}
console.log("Stage 63 beginner in 3 minutes passed (EN/FA desktop golden path with click/time budget + phone paths).");
