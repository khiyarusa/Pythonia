#!/usr/bin/env bun
// Stage 41 evidence: alive design system — adaptive quality, low-power mode,
// reduced motion, mascot states, cheap living background; EN/FA screenshots.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4911;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;
const flow = (lang: string) => `
  (async () => {
    const fails = [];
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const html = document.documentElement;
    if (!html.dataset.quality) fails.push('adaptive quality attribute missing');
    if (html.dataset.motion !== 'full') fails.push('motion attribute missing');
    const bg = document.querySelector('[data-testid=living-bg]');
    if (!bg) fails.push('living background missing');
    const orbs = bg ? [...bg.querySelectorAll('.orb')].filter(o => getComputedStyle(o).display !== 'none').length : 0;
    if (html.dataset.quality === 'high' && orbs !== 4) fails.push('expected 4 cheap orbs on high: ' + orbs);
    // low power switch in Settings
    document.querySelector('[data-testid=power-low]')?.click();
    await wait(250);
    if (html.dataset.quality !== 'low') fails.push('low power did not set low quality: ' + html.dataset.quality);
    const orbDisplay = bg ? getComputedStyle(bg).display : 'none';
    if (orbDisplay !== 'none') fails.push('low power did not hide living background');
    const btn = document.querySelector('[data-testid=editor-panel]');
    const shadow = document.querySelector('.setting-card');
    if (shadow && getComputedStyle(shadow).boxShadow !== 'none') fails.push('low power kept shadows');
    if (${JSON.stringify(lang)} === 'fa') {
      const hint = document.querySelector('[data-testid=quality-hint]')?.textContent || '';
      if (!/[\\u0600-\\u06FF]/.test(hint)) fails.push('quality hint not Persian');
      if (html.dir !== 'rtl') fails.push('FA not RTL');
    }
    // return to automatic for screenshot
    document.querySelector('[data-testid=power-lively]')?.click();
    await wait(200);
    if (html.dataset.quality === 'low') fails.push('automatic quality stayed low');
    return JSON.stringify({ fails, quality: html.dataset.quality, orbs });
  })()
`;
let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&view=settings&lang=${lang}`, `docs/screenshots/stage41-alive-design-${lang}.png`, 1360, 1040, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage41 alive ${lang}: quality=${out.quality} orbs=${out.orbs} fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
} finally { server.stop(true); }
if (failures.length) { console.error("Stage 41 failures:", failures); process.exit(1); }
console.log("Stage 41 alive design system passed (EN/FA)");
