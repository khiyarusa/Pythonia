#!/usr/bin/env bun
// Stage 73 browser evidence: right-rail contextual tips engine in the real UI.
// - no tip auto-opens; rail dot visible; <=3 tips and <=3 actions in UI
// - beginner golden path from empty canvas via tips alone: add first block ->
//   run -> real Hello output (EN + FA, desktop + phone)
// - dismiss persists across close/reopen and reload
// - tutorial integration (guided step tip, skip action)
// Screenshots: stage73-tips-*, stage73-golden-*, stage73-dismiss-*.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";

const ROOT = join(import.meta.dir, "..");
const OUT = join(ROOT, "docs/perf/v7-tips-evidence.json");
mkdirSync(join(ROOT, "docs/screenshots"), { recursive: true });
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });

const port = 4973;
const server = startServer(port);
const base = `http://127.0.0.1:${port}`;
const failures: string[] = [];
const evidence: any = { stage: 73, golden: [], dismiss: [], tutorial: [], autoOpen: [] };

const createBlank = (name: string) => `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 16000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  if (!await waitUntil(() => !!document.querySelector('[data-testid=home-screen]'))) return JSON.stringify({ ok: false, reason: 'home missing' });
  click('[data-testid=start-building]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'))) return JSON.stringify({ ok: false, reason: 'wizard missing' });
  setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await wait(70);
  click('[data-testid=starter-blank]'); await wait(60);
  click('[data-testid=wizard-create]'); await wait(220);
  click('[data-testid=wizard-open-workspace]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace] [data-testid=blockly-container] svg'), 22000)) return JSON.stringify({ ok: false, reason: 'workspace missing' });
  await wait(700);
  return JSON.stringify({ ok: true });
})()`;

function goldenFlow(lang: string, vpLabel: string) {
  return `(async () => {
    let clicks = 0;
    document.addEventListener('click', (e) => { if (e.target?.closest?.('button, summary, a[href]')) clicks++; }, true);
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 14000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
    const fails = [];
    // No panel auto-opens; rail dot shows a relevant tip exists.
    await wait(250);
    const autoOpened = !!document.querySelector('[data-testid=tips-panel]');
    const dot = !!document.querySelector('[data-testid=tips-dot]');
    if (autoOpened) fails.push('tips panel auto-opened');
    if (!dot) fails.push('tips rail dot missing');
    document.querySelector('[data-testid=rail-tips]')?.click();
    await wait(220);
    if (!document.querySelector('[data-testid=tips-panel]')) fails.push('tips panel did not open from rail');
    const tipCount = document.querySelectorAll('.tip-card').length;
    const actionCount = document.querySelectorAll('[data-testid^=tip-action-]').length;
    if (tipCount > 3) fails.push('more than 3 tips shown: ' + tipCount);
    if (actionCount > 3) fails.push('more than 3 tip actions shown: ' + actionCount);
    const text = document.querySelector('[data-testid=tips-panel]')?.innerText || '';
    if (${JSON.stringify(lang)} === 'fa' && !/[\\u0600-\\u06FF]/.test(text)) fails.push('FA tips lack Persian');
    if (${JSON.stringify(lang)} === 'en' && /[\\u0600-\\u06FF]/.test(text)) fails.push('EN tips contain Persian?');
    const addBtn = document.querySelector('[data-testid=tip-action-add-first-block]');
    if (!addBtn) {
      fails.push('empty-canvas add-first-block action missing');
      return JSON.stringify({ fails, autoOpened, dot, tipCount, actionCount, clicks, vpLabel: ${JSON.stringify(vpLabel)} });
    }
    const beforeBlocks = window.__pythoniaWorkspace?.getAllBlocks(false).length ?? -1;
    addBtn.click();
    if (!await waitUntil(() => (window.__pythoniaWorkspace?.getAllBlocks(false).length ?? 0) > beforeBlocks, 4000)) fails.push('tip action did not add a block');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=tip-action-run]'), 4000)) fails.push('run tip action missing after first block');
    if (!document.querySelector('.tip-card')) fails.push('tips vanished after add');
    const runBtn = document.querySelector('[data-testid=tip-action-run]');
    if (runBtn) runBtn.click();
    if (!await waitUntil(() => {
      const s = document.querySelector('[data-testid=runner-status]')?.getAttribute('data-status');
      return s === 'exited' || s === 'failed';
    }, 14000)) fails.push('run from tips did not finish');
    const status = document.querySelector('[data-testid=runner-status]')?.getAttribute('data-status');
    const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
    if (status !== 'exited') fails.push('run from tips status ' + status);
    if (!out.includes('Hello')) fails.push('run from tips output missing Hello: ' + out.slice(0, 80));
    const afterBlocks = window.__pythoniaWorkspace?.getAllBlocks(false).length ?? -1;
    return JSON.stringify({ fails, autoOpened, dot, tipCount, actionCount, clicks, beforeBlocks, afterBlocks, status, out: out.trim().slice(0, 60), vpLabel: ${JSON.stringify(vpLabel)} });
  })()`;
}

try {
  for (const lang of ["en", "fa"]) {
    for (const vp of [{ label: "desktop", width: 1366, height: 768 }, { label: "phone", width: 390, height: 844 }]) {
      const label = `${vp.label}-${lang}`;
      const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage73-golden-${label}.png`, vp.width, vp.height, {
        waitMs: 400,
        steps: [
          { type: "evaluate", expression: createBlank(lang === "fa" ? "نکته‌ها" : "Tips Lab") },
          { type: "wait", ms: 250 },
          { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-tips]')?.click(); return 'opened'; })()` },
          { type: "wait", ms: 220 },
          { type: "screenshot", path: `docs/screenshots/stage73-tips-${label}.png` },
          { type: "key", combo: "Escape" },
          { type: "wait", ms: 180 },
          { type: "evaluate", expression: goldenFlow(lang, vp.label) },
        ],
      });
      if (res.errors.length) failures.push(`${label}: page errors ${res.errors.join("; ")}`);
      const r = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
      if (r.fails?.length) failures.push(...r.fails.map((f: string) => `${label}: ${f}`));
      evidence.autoOpen.push({ label, autoOpened: r.autoOpened, dot: r.dot });
      evidence.golden.push({ label, ...r });
      console.log(`stage73 golden ${label}: fails=${r.fails?.length ?? 0} tips=${r.tipCount} actions=${r.actionCount} clicks=${r.clicks} blocks=${r.beforeBlocks}->${r.afterBlocks} status=${r.status}`);
    }
  }

  // Dismiss persists across close/reopen and page reload.
  for (const lang of ["en", "fa"]) {
    const label = `desktop-${lang}`;
    const flow = `(async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const waitUntil = async (fn, ms = 16000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
      const fails = [];
      if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace] [data-testid=blockly-container] svg'), 22000)) return JSON.stringify({ ok: false, reason: 'workspace missing reload' });
      await wait(300);
      document.querySelector('[data-testid=rail-tips]')?.click();
      await wait(250);
      // After reload the previously dismissed empty-canvas tip must stay gone.
      const dismissedCard = document.querySelector('[data-testid="tip-card-empty-canvas"]');
      const storedRaw = localStorage.getItem('pythonia.tips.dismissed.v1') || '';
      const stored = storedRaw.includes('empty-canvas');
      return JSON.stringify({ ok: true, gone: !dismissedCard, stored, fails });
    })()`;
    const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage73-dismiss-${label}.png`, 1366, 768, {
      waitMs: 400,
      steps: [
        { type: "evaluate", expression: createBlank(lang === "fa" ? "پاک‌کردن نکته" : "Dismiss Lab") },
        { type: "wait", ms: 220 },
        { type: "evaluate", expression: `(async () => { const wait=(ms)=>new Promise(r=>setTimeout(r,ms)); const wu=async(fn,ms=10000)=>{const s=Date.now();while(Date.now()-s<ms){try{if(fn())return true}catch{} await wait(70)}return false}; document.querySelector('[data-testid=rail-tips]')?.click(); await wait(250); const first=document.querySelector('[data-testid^=tip-dismiss-]'); if(!first) return JSON.stringify({ok:false,reason:'no dismiss'}); const id=first.getAttribute('data-testid').replace('tip-dismiss-',''); first.click(); await wait(200); const gone1=!document.querySelector('[data-testid="tip-card-'+id+'"]'); document.querySelector('[data-testid=rail-tips]')?.click(); await wait(180); document.querySelector('[data-testid=rail-tips]')?.click(); await wait(220); const gone2=!document.querySelector('[data-testid="tip-card-'+id+'"]'); const stored=!!localStorage.getItem('pythonia.tips.dismissed.v1'); return JSON.stringify({ok:true,id,gone1,gone2,stored}); })()` },
        { type: "navigate", url: `${base}/?skipTour=1&guided=0&lang=${lang}` },
        { type: "waitFor", selector: "[data-testid=home-continue]", timeoutMs: 12000 },
        { type: "click", selector: "[data-testid=home-continue]" },
        { type: "wait", ms: 350 },
        { type: "evaluate", expression: flow },
      ],
    });
    if (res.errors.length) failures.push(`dismiss ${label}: page errors ${res.errors.join("; ")}`);
    const pre = JSON.parse(String(res.evaluations[1] ?? "{}"));
    const post = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
    if (!pre.ok || !pre.gone1 || !pre.gone2 || !pre.stored) failures.push(`dismiss ${label}: pre-reload ${JSON.stringify(pre)}`);
    if (!post.ok || !post.gone || !post.stored) failures.push(`dismiss ${label}: post-reload ${JSON.stringify(post)}`);
    evidence.dismiss.push({ label, pre, post });
    console.log(`stage73 dismiss ${label}: pre=${JSON.stringify(pre)} post=${JSON.stringify(post)}`);
  }

  // Tutorial integration: guided step tip appears in Tips panel and skip action works.
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&guided=1&lang=${lang}`, `docs/screenshots/stage73-tutorial-${lang}.png`, 1366, 768, {
      waitMs: 400,
      steps: [
        { type: "evaluate", expression: createBlank(lang === "fa" ? "راهنمای نکته" : "Tutorial Tips") },
        { type: "wait", ms: 250 },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-tips]')?.click(); return 'open'; })()` },
        { type: "wait", ms: 220 },
        { type: "evaluate", expression: `(() => JSON.stringify({ guideVisible: !!document.querySelector('[data-testid=guided-path]'), tutorialTip: !!document.querySelector('[data-testid="tip-card-tutorial-step-0"]'), actions: document.querySelectorAll('[data-testid^=tip-action-]').length }))()` },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=tip-action-skip-guide]')?.click(); return 'skip'; })()` },
        { type: "wait", ms: 250 },
        { type: "evaluate", expression: `(() => JSON.stringify({ guideGone: !document.querySelector('[data-testid=guided-path]') }))()` },
      ],
    });
    if (res.errors.length) failures.push(`tutorial ${lang}: page errors ${res.errors.join("; ")}`);
    const a = JSON.parse(String(res.evaluations[2] ?? "{}"));
    const b = JSON.parse(String(res.evaluations[4] ?? "{}"));
    if (!a.guideVisible || !a.tutorialTip || a.actions > 3) failures.push(`tutorial ${lang}: ${JSON.stringify(a)}`);
    if (!b.guideGone) failures.push(`tutorial ${lang}: skip did not hide guide`);
    evidence.tutorial.push({ label: `desktop-${lang}`, before: a, after: b });
    console.log(`stage73 tutorial ${lang}: before=${JSON.stringify(a)} after=${JSON.stringify(b)}`);
  }
} finally {
  server.stop(true);
}

writeFileSync(OUT, JSON.stringify(evidence, null, 2) + "\n");
console.log("Wrote", OUT);
if (failures.length) {
  console.error("Stage 73 failures:", failures);
  process.exit(1);
}
console.log("Stage 73 contextual tips passed (no auto-open, <=3 tips/actions, dismiss persists, tips-alone golden path EN/FA desktop+phone, tutorial integration).");
