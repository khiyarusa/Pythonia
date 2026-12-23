#!/usr/bin/env bun
// Stage 44 evidence: Persian-first quest map (>=20 quests), local rewards and
// streaks, hints, check-my-work validator, certificate canvas + PNG download,
// EN/FA parity and RTL screenshots.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4914;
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
    // create a project with blocks so project-based check-my-work can pass
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 7000)) return JSON.stringify({ fails: ['wizard'] });
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Quest Lab'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(200);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=editor-panel]'), 9000)) fails.push('workspace');
    click('[data-testid=workspace-home]'); await wait(200);
    click('[data-testid=nav-learn]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=curriculum-map]'), 7000)) fails.push('curriculum map missing');
    await wait(350);
    const map = document.querySelector('[data-testid=curriculum-map]');
    const count = Number(map?.getAttribute('data-quest-count'));
    if (count < 20) fails.push('too few quests: ' + count);
    if (document.querySelectorAll('.curriculum-quest').length !== count) fails.push('quest cards mismatch');
    if (document.querySelectorAll('.curriculum-chapter').length !== 5) fails.push('chapters missing');
    const rewards = document.querySelector('[data-testid=curriculum-rewards]');
    if (!rewards) fails.push('rewards bar missing');
    if (Number(rewards?.getAttribute('data-xp')) <= 0) fails.push('xp should include created project');
    // open a quest, check hints and check-my-work validator
    click('[data-testid=curriculum-quest-q-first-block]'); await wait(200);
    if (!document.querySelector('[data-testid=curriculum-modal]')) fails.push('quest modal missing');
    const hint = document.querySelector('[data-testid^=curriculum-hint-]')?.textContent || '';
    if (hint.length < 4) fails.push('hint missing');
    click('[data-testid=check-my-work]'); await wait(250);
    const result = document.querySelector('[data-testid=check-result]')?.textContent || '';
    if (!result.trim()) fails.push('check-my-work produced no result');
    if (${JSON.stringify(lang)} === 'fa') {
      if (!/[\\u0600-\\u06FF]/.test(hint)) fails.push('hint not Persian');
      if (document.documentElement.dir !== 'rtl') fails.push('not RTL');
    }
    click('[data-testid=curriculum-modal-close]'); await wait(150);
    // rewards/streak local after activity
    const saved = JSON.parse(localStorage.getItem('pythonia.progress.v1') || '{}');
    if (!saved.events || Object.keys(saved.events).length === 0) fails.push('progress not local-saved');
    // certificate preview + download wiring
    click('[data-testid=certificate-open]'); await wait(200);
    if (!document.querySelector('[data-testid=certificate-dialog]')) fails.push('certificate dialog missing');
    setVal(document.querySelector('[data-testid=certificate-name]'), ${JSON.stringify(lang === "fa" ? "سارا" : "Sara")}); await wait(80);
    const ready = await waitUntil(() => document.querySelector('[data-testid=certificate-canvas]')?.getAttribute('data-ready') === '1', 5000);
    if (!ready) fails.push('certificate canvas did not render');
    let dataLen = 0;
    try { dataLen = document.querySelector('[data-testid=certificate-canvas]').toDataURL('image/png').length; } catch {}
    if (dataLen < 2000) fails.push('certificate PNG empty: ' + dataLen);
    click('[data-testid=certificate-download]'); await wait(100);
    click('[data-testid=certificate-close]'); await wait(150);
    const finalRewards = document.querySelector('[data-testid=curriculum-rewards]');
    return JSON.stringify({ fails, count, xp: Number(finalRewards?.getAttribute('data-xp')), completed: Number(finalRewards?.getAttribute('data-completed')), dataLen, result: result.slice(0, 60) });
  })()
`;
let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage44-quest-map-${lang}.png`, 1400, 1100, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage44 quests ${lang}: quests=${out.count} xp=${out.xp} completed=${out.completed} png=${out.dataLen} fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
} finally { server.stop(true); }
if (failures.length) { console.error("Stage 44 failures:", failures); process.exit(1); }
console.log("Stage 44 Persian quest curriculum passed (EN/FA)");
