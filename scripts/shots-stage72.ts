#!/usr/bin/env bun
// Stage 72 browser evidence: floating panels (files/code/console/problems/
// tips/learn), keyboard walkthrough rail -> panel -> Esc -> rail focus,
// pin + canvas-click rules, resize drag/keyboard/double-click reset,
// EN/FA desktop + phone screenshots, usableShare + canvas/block invariance.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { canvasShare, usableShare, type RectInput } from "../packages/core/src/layout";

const ROOT = join(import.meta.dir, "..");
const OUT = join(ROOT, "docs/perf/v7-panels-evidence.json");
mkdirSync(join(ROOT, "docs/screenshots"), { recursive: true });
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });

const port = 4972;
const server = startServer(port);
const base = `http://127.0.0.1:${port}`;
const failures: string[] = [];
const evidence: any = { stage: 72, panels: [], keyboard: [], resize: [], pin: [] };

const setup = (name: string) => `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 16000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  if (!await waitUntil(() => !!document.querySelector('[data-testid=start-building]'))) return JSON.stringify({ ok: false, reason: 'home' });
  click('[data-testid=start-building]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'))) return JSON.stringify({ ok: false, reason: 'wizard' });
  setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await wait(70);
  click('[data-testid=starter-hello]'); await wait(60);
  click('[data-testid=wizard-create]'); await wait(200);
  click('[data-testid=wizard-open-workspace]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace] [data-testid=blockly-container] svg'), 22000)) return JSON.stringify({ ok: false, reason: 'workspace' });
  await wait(900);
  return JSON.stringify({ ok: true });
})()`;

const MEASURE = `(() => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; };
  const svg = document.querySelector('[data-testid=blockly-container] .blocklySvg');
  const canvas = svg ? box(svg) : null;
  const occluders = [];
  for (const sel of ['.blocklyToolbox', '.blocklyToolboxFlyout', '[data-testid=canvas-toolbar]', '[data-testid=flow-strip]', '[data-testid=studio-buddy]', '[data-testid=file-chip]', '[data-testid=v7-rail]', '.v7-canvas-cluster', '.search-wrap', '.drawer-panel.open', '.v7-float-panel', '.problems-panel', '.guided-card']) {
    for (const el of document.querySelectorAll(sel)) {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05 || r.width < 1 || r.height < 1) continue;
      if (el.closest('[aria-hidden=true]')) continue;
      occluders.push(box(el));
    }
  }
  const blocks = (window.__pythoniaWorkspace?.getAllBlocks(false) || []).map((b) => {
    const rel = b.getRelativeToSurfaceXY();
    const r = b.getSvgRoot ? b.getSvgRoot().getBoundingClientRect() : { left: 0, top: 0 };
    return { id: b.id, x: rel.x, y: rel.y, sx: r.left, sy: r.top };
  });
  return JSON.stringify({ viewport: { width: innerWidth, height: innerHeight }, canvas, occluders, blocks, overflowX: document.documentElement.scrollWidth > innerWidth + 1 });
})()`;

const PANEL_SELECTORS: Record<string, string> = {
  files: "[data-testid=rail-files]",
  code: "[data-testid=rail-code]",
  console: "[data-testid=rail-console]",
  tips: "[data-testid=rail-tips]",
  problems: "[data-testid=rail-problems]",
  learn: "[data-testid=rail-learn]",
};
const PANEL_HOST: Record<string, string> = {
  files: "[data-drawer-panel=files]",
  code: "[data-drawer-panel=code]",
  console: "[data-drawer-panel=console]",
  tips: "[data-testid=tips-panel]",
  problems: "[data-testid=problems-panel]",
  learn: "[data-testid=learn-panel]",
};

function measure(m: any) {
  const cs = canvasShare(m.canvas, m.viewport);
  const us = usableShare(m.canvas, m.occluders as RectInput[], m.viewport);
  return { canvasShare: Number(cs.toFixed(4)), usableShare: Number(us.toFixed(4)) };
}
function sameBlocks(a: any[], b: any[]) {
  if (a.length !== b.length) return false;
  return a.every((p, i) => {
    const q = b[i];
    return q && p.id === q.id && Math.abs(p.x - q.x) <= 1 && Math.abs(p.y - q.y) <= 1 && Math.abs(p.sx - q.sx) <= 1 && Math.abs(p.sy - q.sy) <= 1;
  });
}

try {
  for (const lang of ["en", "fa"]) {
    for (const vp of [{ label: "desktop", width: 1366, height: 768 }, { label: "phone", width: 390, height: 844 }]) {
      const label = `${vp.label}-${lang}`;
      const steps: any[] = [
        { type: "evaluate", expression: setup(lang === "fa" ? "پنل آزمایشی" : "Panel Lab") },
        { type: "wait", ms: 250 },
        { type: "evaluate", expression: MEASURE },
      ];
      // Open each panel, measure, capture screenshot, close with Esc.
      for (const panel of ["files", "code", "console", "tips", "problems", "learn"]) {
        steps.push({ type: "evaluate", expression: `(() => { document.querySelector('${PANEL_SELECTORS[panel]}')?.click(); return '${panel}'; })()` });
        steps.push({ type: "wait", ms: 220 });
        steps.push({ type: "evaluate", expression: MEASURE });
        steps.push({ type: "screenshot", path: `docs/screenshots/stage72-${vp.label}-${panel}-${lang}.png` });
        steps.push({ type: "evaluate", expression: `(() => { const host = document.querySelector('${PANEL_HOST[panel]}'); return JSON.stringify({ open: !!host && host.getAttribute('data-open') !== '0', text: (host?.textContent || '').slice(0, 80) }); })()` });
        steps.push({ type: "key", combo: "Escape" });
        steps.push({ type: "wait", ms: 180 });
      }
      const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage72-${vp.label}-home-${lang}.png`, vp.width, vp.height, { waitMs: 400, steps });
      if (res.errors.length) failures.push(`${label}: page errors ${res.errors.join("; ")}`);
      const evals = res.evaluations;
      const setupRes = JSON.parse(String(evals[0] ?? "{}"));
      if (!setupRes.ok) failures.push(`${label}: setup ${setupRes.reason}`);
      const baseM = JSON.parse(String(evals[1] ?? "{}"));
      const baseStats = measure(baseM);
      let idx = 2;
      let panelCount = 0;
      for (const panel of ["files", "code", "console", "tips", "problems", "learn"]) {
        // one click eval, one MEASURE eval, one host eval per panel
        const m = JSON.parse(String(evals[idx + 1] ?? "{}"));
        const hostInfo = JSON.parse(String(evals[idx + 2] ?? "{}"));
        idx += 3;
        panelCount++;
        const st = measure(m);
        const unchanged = Math.abs(st.canvasShare - baseStats.canvasShare) <= 0.005;
        const blocksStill = sameBlocks(baseM.blocks, m.blocks);
        const minUsable = panel === "tips" || panel === "learn" ? 0.55 : 0.50;
        if (!hostInfo.open) failures.push(`${label} ${panel}: panel did not open`);
        if (vp.label === "desktop" && !unchanged) failures.push(`${label} ${panel}: canvasShare changed ${baseStats.canvasShare} -> ${st.canvasShare}`);
        if (vp.label === "desktop" && !blocksStill) failures.push(`${label} ${panel}: blocks moved`);
        if (vp.label === "desktop" && st.usableShare < minUsable) failures.push(`${label} ${panel}: usableShare ${st.usableShare} < ${minUsable}`);
        if (m.overflowX) failures.push(`${label} ${panel}: horizontal overflow`);
        evidence.panels.push({ label, panel, ...st, canvasUnchanged: unchanged, blocksStill, hostOpen: hostInfo.open, overflowX: m.overflowX });
        console.log(`stage72 ${label} ${panel}: canvas=${st.canvasShare} usable=${st.usableShare} unchanged=${unchanged} blocksStill=${blocksStill}`);
      }
      // Keyboard walkthrough: focus rail -> Enter opens panel + focuses inside -> Esc closes + focus returns to rail icon.
      const kbSteps: any[] = [
        { type: "evaluate", expression: `(() => { const r = document.querySelector('[data-testid=rail-files]'); r.focus(); return document.activeElement?.getAttribute('data-testid'); })()` },
        { type: "key", combo: "Enter" },
        { type: "wait", ms: 260 },
        { type: "evaluate", expression: `(() => JSON.stringify({ open: document.querySelector('[data-drawer-panel=files]')?.getAttribute('data-open') === '1', focusInside: !!document.activeElement?.closest('[data-panel-host=files]'), active: document.activeElement?.getAttribute('data-testid') || document.activeElement?.tagName }))()` },
        { type: "key", combo: "Escape" },
        { type: "wait", ms: 220 },
        { type: "evaluate", expression: `(() => JSON.stringify({ closed: document.querySelector('[data-drawer-panel=files]')?.getAttribute('data-open') === '0', focusRail: document.activeElement?.getAttribute('data-testid') === 'rail-files' }))()` },
      ];
      // Pin + canvas click rule + Esc order + fullscreen
      const pinSteps: any[] = [
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-code]')?.click(); return 'open-code'; })()` },
        { type: "wait", ms: 200 },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=pin-code]')?.click(); return 'pinned'; })()` },
        { type: "wait", ms: 160 },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-tips]')?.click(); return 'open-tips'; })()` },
        { type: "wait", ms: 200 },
        { type: "evaluate", expression: `(() => { const p = document.querySelector('[data-testid=workspace-grid]'); const r = p.getBoundingClientRect(); p.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + 45, clientY: r.top + 45 })); return 'canvas-click'; })()` },
        { type: "wait", ms: 200 },
        { type: "evaluate", expression: `(() => JSON.stringify({ codeStays: document.querySelector('[data-drawer-panel=code]')?.dataset.open === '1', tipsClosed: document.querySelector('[data-testid=tips-panel]') === null, pinnedAttr: document.querySelector('[data-drawer-panel=code]')?.className.includes('pinned') }))()` },
        { type: "key", combo: "Escape" },
        { type: "wait", ms: 200 },
        { type: "evaluate", expression: `(() => JSON.stringify({ codeClosed: document.querySelector('[data-drawer-panel=code]')?.dataset.open === '0', focusRail: document.activeElement?.getAttribute('data-testid') === 'rail-code' }))()` },
      ];
      // Resize drag + keyboard + reset
      const resizeSteps: any[] = [
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-files]')?.click(); return 'open-files'; })()` },
        { type: "wait", ms: 220 },
        { type: "evaluate", expression: `(() => { const sep = document.querySelector('[data-testid=resize-files]'); const before = document.querySelector('[data-drawer-panel=files]').getBoundingClientRect().width; const r = sep.getBoundingClientRect(); const x = r.left + 4, y = r.top + r.height / 2; sep.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y })); window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x - 40, clientY: y })); window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: x - 40, clientY: y })); return JSON.stringify({ dragBefore: before }); })()` },
        { type: "wait", ms: 140 },
        { type: "evaluate", expression: `(() => { const after = document.querySelector('[data-drawer-panel=files]').getBoundingClientRect().width; const sep = document.querySelector('[data-testid=resize-files]'); sep.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); return JSON.stringify({ dragAfter: after }); })()` },
        { type: "wait", ms: 140 },
        { type: "evaluate", expression: `(() => { const reset = document.querySelector('[data-drawer-panel=files]').getBoundingClientRect().width; return JSON.stringify({ dragReset: reset }); })()` },
        { type: "evaluate", expression: `(() => { const sep = document.querySelector('[data-testid=resize-files]'); const before = document.querySelector('[data-drawer-panel=files]').getBoundingClientRect().width; sep.focus(); sep.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); return JSON.stringify({ before }); })()` },
        { type: "wait", ms: 140 },
        { type: "evaluate", expression: `(() => { const after = document.querySelector('[data-drawer-panel=files]').getBoundingClientRect().width; const sep = document.querySelector('[data-testid=resize-files]'); sep.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); return JSON.stringify({ after }); })()` },
        { type: "wait", ms: 140 },
        { type: "evaluate", expression: `(() => { const reset = document.querySelector('[data-drawer-panel=files]').getBoundingClientRect().width; return JSON.stringify({ reset }); })()` },
        { type: "key", combo: "Escape" },
        { type: "wait", ms: 160 },
      ];
      const kbRes = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage72-${vp.label}-kb-${lang}.png`, vp.width, vp.height, {
        waitMs: 400,
        steps: [
          { type: "evaluate", expression: setup(lang === "fa" ? "کیبورد آزمایشی" : "Keyboard Lab") },
          { type: "wait", ms: 200 },
          ...kbSteps,
          ...pinSteps,
          ...resizeSteps,
        ],
      });
      if (kbRes.errors.length) failures.push(`${label} kb: page errors ${kbRes.errors.join("; ")}`);
      const ev = kbRes.evaluations;
      // Find JSON results by parsing all string outputs that are objects
      const parsed = ev.map((x: any) => { try { return typeof x === "string" ? JSON.parse(x) : x; } catch { return x; } });
      const kbOpen = parsed.find((p: any) => p && p.focusInside !== undefined && p.open !== undefined);
      const kbClosed = parsed.find((p: any) => p && p.focusRail === true && p.closed === true);
      if (!kbOpen?.open || !kbOpen?.focusInside) failures.push(`${label} keyboard: open panel focus inside failed ${JSON.stringify(kbOpen)}`);
      if (!kbClosed?.closed || !kbClosed?.focusRail) failures.push(`${label} keyboard: Esc focus return failed ${JSON.stringify(kbClosed)}`);
      const pinResult = parsed.find((p: any) => p && p.codeStays !== undefined);
      if (!pinResult?.codeStays || !pinResult?.tipsClosed || !pinResult?.pinnedAttr) failures.push(`${label} pin: canvasClick rule failed ${JSON.stringify(pinResult)}`);
      const afterEsc = parsed.find((p: any) => p && p.codeClosed !== undefined);
      if (!afterEsc?.codeClosed || !afterEsc?.focusRail) failures.push(`${label} pin: Esc order failed ${JSON.stringify(afterEsc)}`);
      const dragBefore = parsed.find((p: any) => p && p.dragBefore !== undefined);
      const dragAfter = parsed.find((p: any) => p && p.dragAfter !== undefined);
      const dragReset = parsed.find((p: any) => p && p.dragReset !== undefined);
      const resizeBefore = parsed.find((p: any) => p && p.before !== undefined);
      const resizeAfter = parsed.find((p: any) => p && p.after !== undefined);
      const resizeReset = parsed.find((p: any) => p && p.reset !== undefined);
      if (vp.label === "desktop") {
        if (!(dragAfter && dragBefore && dragAfter.dragAfter > dragBefore.dragBefore + 30)) failures.push(`${label} drag-resize: did not widen ${JSON.stringify({ dragBefore, dragAfter })}`);
        if (!(dragReset && Math.abs(dragReset.dragReset - 360) <= 2)) failures.push(`${label} drag-resize: reset failed ${JSON.stringify({ dragReset })}`);
        if (!(resizeAfter && resizeBefore && resizeAfter.after > resizeBefore.before + 5)) failures.push(`${label} resize: ArrowLeft did not widen ${JSON.stringify({ resizeBefore, resizeAfter })}`);
        if (!(resizeReset && Math.abs(resizeReset.reset - 360) <= 2)) failures.push(`${label} resize: double-click reset failed ${JSON.stringify({ resizeReset })}`);
      } else if (!(resizeReset && Math.abs(resizeReset.reset - 390) <= 2)) {
        failures.push(`${label} resize: phone sheet width not full width ${JSON.stringify({ resizeReset })}`);
      }
      evidence.keyboard.push({ label, kbOpen, kbClosed });
      evidence.pin.push({ label, pinResult, afterEsc });
      evidence.resize.push({ label, dragBefore, dragAfter, dragReset, resizeBefore, resizeAfter, resizeReset });
      console.log(`stage72 ${label}: keyboard=${!!kbClosed?.focusRail} pin=${!!pinResult?.codeStays} drag=${dragBefore?.dragBefore}->${dragAfter?.dragAfter}->${dragReset?.dragReset} resize=${resizeBefore?.before}->${resizeAfter?.after}->${resizeReset?.reset}`);
    }
  }
} finally {
  server.stop(true);
}

writeFileSync(OUT, JSON.stringify(evidence, null, 2) + "\n");
console.log("Wrote", OUT);
if (failures.length) {
  console.error("Stage 72 failures:", failures);
  process.exit(1);
}
console.log("Stage 72 panels passed (EN/FA desktop+phone, keyboard focus return, pin/canvas-click, resize/reset, canvas+block invariance).");
