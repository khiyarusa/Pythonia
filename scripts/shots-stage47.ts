#!/usr/bin/env bun
// Stage 47 evidence: in-app prerequisites panel detects Python/pip/venv/
// WebView2/runtime, guided install/progress/resume/verify, offline/manual
// fallback with link + steps and never sends beginner to terminal. EN/FA.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4917;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const flow = (lang: string) => `
  (async () => {
    const fails = [];
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 9000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(80); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    if (!await waitUntil(() => !!document.querySelector('[data-testid=prereq-card]'), 7000)) fails.push('prereq card missing');
    if (!await waitUntil(() => document.querySelectorAll('[data-testid^=prereq-row-]').length === 5, 6000)) fails.push('prerequisite rows did not load');
    const rows = [...document.querySelectorAll('[data-testid^=prereq-row-]')];
    if (rows.length !== 5) fails.push('expected 5 prereq rows, got ' + rows.length);
    if (document.querySelector('[data-testid=prereq-row-python]')?.getAttribute('data-ok') !== '1') fails.push('python should be detected ready');
    if (document.querySelector('[data-testid=prereq-row-webview2]')?.getAttribute('data-needed') !== '0') fails.push('webview2 should not be needed on linux');
    if (!document.querySelector('[data-testid=prereq-summary]')?.getAttribute('data-ready')) fails.push('summary missing');
    // check again round-trip
    click('[data-testid=prereq-check]'); await wait(250);
    if (!await waitUntil(() => document.querySelectorAll('[data-testid^=prereq-row-]').length === 5, 5000)) fails.push('check again failed');
    // guided install: optional missing OR offline fallback automatically if present
    const optionalBtn = document.querySelector('[data-testid=prereq-install-optional]');
    if (optionalBtn) {
      optionalBtn.click();
      if (!await waitUntil(() => !!document.querySelector('[data-testid=prereq-job]'), 5000)) fails.push('install job missing');
      await wait(400);
    }
    // offline/manual fallback via the visible offline button (when all required ready)
    const offBtn = document.querySelector('[data-testid=prereq-offline-demo]');
    if (offBtn) {
      offBtn.click();
      if (!await waitUntil(() => !!document.querySelector('[data-testid=prereq-fallback]'), 5000)) fails.push('offline fallback missing');
    }
    const fb = document.querySelector('[data-testid=prereq-fallback]');
    if (fb) {
      if (fb.querySelectorAll('ol li').length < 3) fails.push('fallback steps missing');
      const link = fb.querySelector('a[href^="https://"]');
      if (!link) fails.push('fallback download link missing');
    }
    const job = document.querySelector('[data-testid=prereq-job]');
    const jobItems = [...document.querySelectorAll('[data-testid^=prereq-job-]')].map(e => e.getAttribute('data-status') || '');
    if (job && !jobItems.some(st => ['offline','failed','done'].includes(st))) fails.push('job status unclear');
    const savedJob = localStorage.getItem('pythonia.prereqJob.v4');
    if (!savedJob) fails.push('install progress not saved for resume');
    const resumeBtn = document.querySelector('[data-testid=prereq-resume]');
    if (savedJob && document.querySelector('[data-testid=prereq-job]') && !resumeBtn && !(job?.textContent || '').includes('done')) fails.push('resume button missing for unfinished job');
    if (${JSON.stringify(lang)} === 'fa') {
      if (!/[\\u0600-\\u06FF]/.test(document.querySelector('[data-testid=prereq-card]')?.textContent || '')) fails.push('prereq panel not Persian');
    }
    return JSON.stringify({ fails, ready: document.querySelector('[data-testid=prereq-summary]')?.getAttribute('data-ready'), fallback: !!fb });
  })()
`;
let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&view=settings&lang=${lang}`, `docs/screenshots/stage47-prerequisites-${lang}.png`, 1360, 1080, {
      waitMs: 600,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage47 prereqs ${lang}: ready=${out.ready} fallback=${out.fallback} fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
} finally { server.stop(true); }
if (failures.length) { console.error("Stage 47 failures:", failures); process.exit(1); }
console.log("Stage 47 in-app prerequisites passed (EN/FA)");
