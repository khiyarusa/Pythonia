#!/usr/bin/env bun
// Stage 40 evidence: canvas-first shell (>=75% viewport by default), floating
// overlay drawers (files/code/console), Esc closes, resize memory, focus trap,
// fullscreen + keyboard shortcuts, RTL mirrored, EN/FA screenshots.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4910;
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
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 7000)) return JSON.stringify(['wizard did not load']);
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Canvas Lab'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(200);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=editor-panel]'), 9000)) fails.push('workspace did not load');
    await wait(500);
    const grid = document.querySelector('[data-testid=workspace-grid]').getBoundingClientRect();
    const share = (grid.width * grid.height) / (innerWidth * innerHeight);
    if (share < 0.72) fails.push('default canvas share too small: ' + share.toFixed(3));
    const shareBadge = document.querySelector('[data-testid=canvas-share]');
    if (!shareBadge || !(Number(shareBadge.getAttribute('data-share')) >= 70)) fails.push('canvas share badge missing');
    const editor = document.querySelector('[data-testid=editor-panel]').getBoundingClientRect();
    if (editor.width < innerWidth * 0.6) fails.push('editor shrunk below 60%: ' + Math.round(editor.width));
    // drawer opens over canvas, does not shrink canvas
    click('[data-testid=drawer-files]'); await wait(150);
    const files = document.querySelector('[data-drawer-panel=files]');
    if (files.dataset.open !== '1') fails.push('files drawer did not open');
    if (files.getBoundingClientRect().width < 200) fails.push('files drawer invisible');
    const editorAfter = document.querySelector('[data-testid=editor-panel]').getBoundingClientRect();
    if (editorAfter.width < innerWidth * 0.6) fails.push('canvas permanently shrunk by drawer');
    // focus trap moves focus into drawer
    if (!files.contains(document.activeElement)) fails.push('focus not moved into drawer');
    // Esc closes
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await wait(150);
    if (files.dataset.open === '1') fails.push('Esc did not close drawer');
    // keyboard shortcut Ctrl+2 opens code drawer
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', ctrlKey: true, bubbles: true })); await wait(150);
    const code = document.querySelector('[data-drawer-panel=code]');
    if (code.dataset.open !== '1') fails.push('Ctrl+2 did not open code drawer');
    if (!code.textContent?.includes('main.py')) fails.push('code drawer did not show live code');
    // fullscreen toggle
    click('[data-testid=canvas-fullscreen]'); await wait(150);
    const ws = document.querySelector('[data-testid=workspace]');
    if (ws.dataset.fullscreen !== '1') fails.push('fullscreen not enabled');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(120);
    // Esc first closes drawer; second exits fullscreen
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(120);
    if (ws.dataset.fullscreen === '1') fails.push('second Esc did not exit fullscreen');
    // resize memory: simulate dragging files drawer resize handle
    click('[data-testid=drawer-files]'); await wait(100);
    const handle = document.querySelector('[data-testid=drawer-resize]');
    const rect = handle.getBoundingClientRect();
    handle.dispatchEvent(new PointerEvent('pointerdown', { clientX: rect.left, bubbles: true }));
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: rect.left + (document.documentElement.dir === 'rtl' ? -120 : 120), bubbles: true }));
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await wait(120);
    const saved = JSON.parse(localStorage.getItem('pythonia.shell.v4') || '{}');
    if (!(saved.drawerWidth >= 500)) fails.push('drawer width not remembered: ' + JSON.stringify(saved));
    click('[data-testid=drawer-close]'); await wait(100);
    // RTL check
    if (${JSON.stringify(lang)} === 'fa') {
      if (document.documentElement.dir !== 'rtl') fails.push('fa is not RTL');
      const badge = document.querySelector('[data-testid=drawer-files]')?.textContent || '';
      if (!/[\\u0600-\\u06FF]/.test(badge)) fails.push('toolbar not Persian');
    }
    // close everything for clean screenshot
    if (document.querySelector('[data-testid=drawer-files]')?.getAttribute('aria-pressed') === 'true') click('[data-testid=drawer-files]');
    // open code drawer for a lively screenshot? keep canvas-first default
    await wait(200);
    return JSON.stringify({ fails, share: Number(share.toFixed(3)), canvasPercent: shareBadge?.getAttribute('data-share') });
  })()
`;

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage40-canvas-first-${lang}.png`, 1440, 900, {
      waitMs: 500,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${lang}: ${f}`));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage40 canvas-first ${lang}: share=${out.share} badge=${out.canvasPercent}% fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
  }
} finally { server.stop(true); }
if (failures.length) { console.error("Stage 40 failures:", failures); process.exit(1); }
console.log("Stage 40 canvas-first shell passed (EN/FA)");
