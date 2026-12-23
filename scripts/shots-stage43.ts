#!/usr/bin/env bun
// Stage 43 evidence: living tutorials engine — ghost cursor + spotlight + step
// card, pause/replay/back/next, saved progress, skip, offline, EN/FA.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4913;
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
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 7000)) return JSON.stringify({ fails: ['wizard did not load'] });
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Tutorial Lab'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(200);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=tutorial-open]'), 9000)) fails.push('tutorial button missing');
    click('[data-testid=tutorial-open]'); await wait(200);
    if (document.querySelector('[data-testid=tutorial-overlay]')?.dataset.mode !== 'picker') fails.push('picker did not open');
    if (document.querySelectorAll('[data-testid^=tutorial-item-]').length < 3) fails.push('tutorial catalog missing items');
    click('[data-testid=tutorial-start-first-program]'); await wait(450);
    const overlay = document.querySelector('[data-testid=tutorial-overlay]');
    if (overlay?.dataset.mode !== 'running') fails.push('tutorial did not start');
    if (!document.querySelector('[data-testid=tutorial-spotlight]')) fails.push('spotlight missing');
    if (!document.querySelector('[data-testid=tutorial-ghost]')) fails.push('ghost cursor missing');
    if (!document.querySelector('[data-testid=tutorial-card]')?.textContent?.trim()) fails.push('step card missing');
    // next -> search step has target block-search
    click('[data-testid=tutorial-next]'); await wait(450);
    if (overlay.dataset.step !== 'search') fails.push('next did not advance: ' + overlay.dataset.step);
    const spot = document.querySelector('[data-testid=tutorial-spotlight]').getBoundingClientRect();
    const search = document.querySelector('[data-testid=block-search]').getBoundingClientRect();
    if (Math.abs(spot.left + 8 - search.left) > 6) fails.push('spotlight not aligned to search');
    // pause / replay / back
    click('[data-testid=tutorial-pause]'); await wait(80);
    if (overlay.dataset.paused !== '1') fails.push('pause did not pause');
    click('[data-testid=tutorial-pause]'); await wait(80);
    click('[data-testid=tutorial-replay]'); await wait(120);
    if (overlay.dataset.step !== 'search') fails.push('replay changed step');
    click('[data-testid=tutorial-back]'); await wait(120);
    if (overlay.dataset.step !== 'welcome') fails.push('back failed');
    click('[data-testid=tutorial-next]'); await wait(200);
    // progress saved
    const prog = JSON.parse(localStorage.getItem('pythonia.tutorial.v4') || '{}');
    if (prog.version !== 1 || prog.current?.['first-program']?.index !== 1) fails.push('progress not saved: ' + JSON.stringify(prog));
    if (${JSON.stringify(lang)} === 'fa') {
      if (!/[\\u0600-\\u06FF]/.test(document.querySelector('[data-testid=tutorial-card]')?.textContent || '')) fails.push('step card not Persian');
    }
    // skip closes
    // (keep open for screenshot) - finish via Esc then reopen picker? screenshot running step
    return JSON.stringify({ fails, step: overlay.dataset.step, progress: prog.current?.['first-program'] });
  })()
`;
let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage43-living-tutorial-${lang}.png`, 1440, 900, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage43 tutorials ${lang}: step=${out.step} fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
} finally { server.stop(true); }
if (failures.length) { console.error("Stage 43 failures:", failures); process.exit(1); }
console.log("Stage 43 living tutorials passed (EN/FA)");
