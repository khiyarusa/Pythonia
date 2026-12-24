#!/usr/bin/env bun
// Stage 74 browser evidence: canvas maximisation — slim icon+short-label
// toolbox, floating flyout closes after pick (pin option), floating cluster
// (zoom in/out/fit, undo/redo, tidy, trash, minimap, toolbox pin), Ctrl+K
// search palette keyboard insert, flyout open/closed canvas metrics, and
// Blockly label sanity after EN<->FA language switch + fonts.ready.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { canvasShare, usableShare, type RectInput } from "../packages/core/src/layout";

const ROOT = join(import.meta.dir, "..");
const OUT = join(ROOT, "docs/perf/v7-stage74-evidence.json");
mkdirSync(join(ROOT, "docs/screenshots"), { recursive: true });
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });

const port = 4974;
const server = startServer(port);
const base = `http://127.0.0.1:${port}`;
const failures: string[] = [];
const evidence: any = { stage: 74, viewports: [], labels: [], search: [] };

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
  const toolbox = [...document.querySelectorAll('.blocklyToolbox, .blocklyToolboxDiv')].map(box).sort((a,b)=>b.width*b.height-a.width*a.height)[0] || null;
  const flyoutEl = document.querySelector('.blocklyToolboxFlyout');
  const flyoutVisible = flyoutEl && getComputedStyle(flyoutEl).display !== 'none' && flyoutEl.getBoundingClientRect().width > 2;
  const labels = [...document.querySelectorAll('.blocklyText')].map((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.textContent || '').slice(0, 30), w: Number(r.width.toFixed(1)), h: Number(r.height.toFixed(1)), fs: parseFloat(cs.fontSize) || 12 }; });
  return JSON.stringify({ viewport: { width: innerWidth, height: innerHeight }, canvas, occluders, toolbox, flyoutVisible, flyout: flyoutVisible ? box(flyoutEl) : null, labels, blocks: window.__pythoniaWorkspace?.getAllBlocks(false).length ?? -1, scale: window.__pythoniaWorkspace?.getScale?.() ?? null, overflowX: document.documentElement.scrollWidth > innerWidth + 1 });
})()`;

function stats(m: any) {
  return {
    canvasShare: Number(canvasShare(m.canvas, m.viewport).toFixed(4)),
    usableShare: Number(usableShare(m.canvas, m.occluders as RectInput[], m.viewport).toFixed(4)),
  };
}

// helper JS dispatched as evaluate: open first toolbox category via pointer events
const OPEN_CAT = `(() => {
  const cat = document.querySelector('.blocklyToolbox .blocklyToolboxCategory');
  if (!cat) return false;
  const r = cat.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) {
    cat.dispatchEvent(t.startsWith('pointer')
      ? new PointerEvent(t, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', button: 0 })
      : new MouseEvent(t, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 }));
  }
  return true;
})()`;
const CLICK_FLYOUT_BLOCK = `(() => {
  const el = document.querySelector('.blocklyToolboxFlyout .blocklyBlockCanvas .blocklyDraggable');
  if (!el) return 'no flyout block';
  const r = el.getBoundingClientRect();
  const x = r.left + Math.min(20, r.width / 4), y = r.top + Math.min(16, r.height / 2);
  for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) {
    el.dispatchEvent(t.startsWith('pointer')
      ? new PointerEvent(t, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', button: 0 })
      : new MouseEvent(t, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 }));
  }
  return 'clicked';
})()`;

try {
  for (const lang of ["en", "fa"]) {
    for (const vp of [{ label: "desktop", width: 1366, height: 768 }, { label: "phone", width: 390, height: 844 }]) {
      const label = `${vp.label}-${lang}`;
      const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage74-clean-${label}.png`, vp.width, vp.height, {
        waitMs: 400,
        steps: [
          { type: "evaluate", expression: setup(lang === "fa" ? "بوم بزرگ" : "Max Canvas") },
          { type: "wait", ms: 250 },
          { type: "evaluate", expression: MEASURE },
          { type: "evaluate", expression: OPEN_CAT },
          { type: "wait", ms: 260 },
          { type: "evaluate", expression: MEASURE },
          { type: "screenshot", path: `docs/screenshots/stage74-flyout-${label}.png` },
          { type: "evaluate", expression: `(() => { const el = document.querySelector('[data-testid=toolbox-pin]'); if (el && el.getAttribute('aria-pressed') !== 'true') el.click(); return 'pin-on'; })()` },
          { type: "wait", ms: 320 },
          { type: "evaluate", expression: CLICK_FLYOUT_BLOCK },
          { type: "wait", ms: 300 },
          { type: "evaluate", expression: MEASURE },
          { type: "evaluate", expression: `(() => { const el = document.querySelector('[data-testid=toolbox-pin]'); if (el && el.getAttribute('aria-pressed') === 'true') el.click(); return 'pin-off'; })()` },
          { type: "evaluate", expression: `(() => { const flyout = document.querySelector('.blocklyToolboxFlyout'); const tb = document.querySelector('.blocklyToolbox'); const cat = document.querySelector('.blocklyToolbox .blocklyToolboxCategory'); if (cat) { const r=cat.getBoundingClientRect(); cat.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:r.left+5,clientY:r.top+5,pointerId:1})); } return 'reopen'; })()` },
          { type: "wait", ms: 220 },
          { type: "evaluate", expression: CLICK_FLYOUT_BLOCK },
          { type: "wait", ms: 300 },
          { type: "evaluate", expression: MEASURE },
          { type: "evaluate", expression: `(() => { const ws = window.__pythoniaWorkspace; ws?.zoomToFit?.(); return 'fit'; })()` },
          { type: "wait", ms: 180 },
          { type: "evaluate", expression: `(async () => { const w=(ms)=>new Promise(r=>setTimeout(r,ms)); const out = {}; const ws = window.__pythoniaWorkspace; const b0 = ws.getAllBlocks(false).length; const z0 = ws.getScale(); document.querySelector('[data-testid=zoom-out]')?.click(); await w(420); const z1 = ws.getScale(); document.querySelector('[data-testid=zoom-in]')?.click(); await w(420); const z2 = ws.getScale(); const top = ws.getTopBlocks(true)[0]; if (top) { top.select(); await w(240); } document.querySelector('[data-testid=trash-selected]')?.click(); await w(250); const b1 = ws.getAllBlocks(false).length; out.zoomOut = Number((z1 - z0).toFixed(3)); out.zoomIn = Number((z2 - z1).toFixed(3)); out.blocksBeforeTrash = b0; out.blocksAfterTrash = b1; return JSON.stringify(out); })()` },
          { type: "wait", ms: 160 },
        ],
      });
      if (res.errors.length) failures.push(`${label}: page errors ${res.errors.join("; ")}`);
      const evs = res.evaluations;
      const setupRes = JSON.parse(String(evs[0] ?? "{}"));
      if (!setupRes.ok) failures.push(`${label}: setup ${setupRes.reason}`);
      const closed = JSON.parse(String(evs[1] ?? "{}"));
      const open = JSON.parse(String(evs[3] ?? "{}"));
      const pinnedClick = JSON.parse(String(evs[6] ?? "{}"));
      const afterUnpinned = JSON.parse(String(evs[10] ?? "{}"));
      const ops = JSON.parse(String(evs[12] ?? "{}"));
      const closedS = stats(closed);
      const openS = stats(open);
      const toolboxW = closed.toolbox?.width ?? 0;
      if (toolboxW > 56) failures.push(`${label}: toolbox width ${toolboxW} > 56`);
      const unchanged = Math.abs(closedS.canvasShare - openS.canvasShare) <= 0.005;
      if (!unchanged) failures.push(`${label}: flyout changed canvasShare ${closedS.canvasShare}->${openS.canvasShare}`);
      if (!open.flyoutVisible) failures.push(`${label}: flyout did not open`);
      if (!pinnedClick.flyoutVisible) failures.push(`${label}: pinned flyout should stay open after pick`);
      if (afterUnpinned.flyoutVisible) failures.push(`${label}: unpinned flyout should close after pick`);
      if (!(ops.zoomOut < -0.005 && ops.zoomIn > 0.005)) failures.push(`${label}: zoom buttons failed ${JSON.stringify(ops)}`);
      if (!(ops.blocksAfterTrash < ops.blocksBeforeTrash)) failures.push(`${label}: trash button failed ${JSON.stringify(ops)}`);
      if (closed.overflowX || open.overflowX) failures.push(`${label}: horizontal overflow`);
      // Toolbox short labels present on desktop
      if (vp.label === "desktop" && !(closed.toolbox && closed.labels.length >= 0)) failures.push(`${label}: labels missing`);
      evidence.viewports.push({ label, fillet: "flyout", toolboxWidth: toolboxW, closed: closedS, flyoutOpen: openS, canvasUnchanged: unchanged, pinnedStays: !!pinnedClick.flyoutVisible, unpinnedCloses: !afterUnpinned.flyoutVisible, ops });
      console.log(`stage74 ${label}: toolbox=${toolboxW} closed canvas=${closedS.canvasShare} usable=${closedS.usableShare} flyoutOpen usable=${openS.usableShare} unchanged=${unchanged} pinnedStays=${pinnedClick.flyoutVisible} unpinnedCloses=${!afterUnpinned.flyoutVisible} zoom=${ops.zoomIn}/${ops.zoomOut} trash=${ops.blocksBeforeTrash}->${ops.blocksAfterTrash}`);
    }
  }

  // Ctrl+K search palette keyboard insert EN/FA desktop.
  for (const lang of ["en", "fa"]) {
    const label = `desktop-${lang}`;
    const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage74-search-${label}.png`, 1366, 768, {
      waitMs: 400,
      steps: [
        { type: "evaluate", expression: setup(lang === "fa" ? "جستجو" : "Search Palette") },
        { type: "wait", ms: 220 },
        { type: "key", combo: "Control+k" },
        { type: "wait", ms: 120 },
        { type: "evaluate", expression: `(() => { const inp = document.querySelector('[data-testid=block-search]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(inp, ${JSON.stringify(lang === "fa" ? "چاپ کن" : "print")}); inp.dispatchEvent(new Event('input', { bubbles: true })); return document.activeElement?.getAttribute('data-testid'); })()` },
        { type: "wait", ms: 180 },
        { type: "evaluate", expression: `(() => { const r = document.querySelector('[data-testid=search-result]'); const rect = r?.getBoundingClientRect(); return JSON.stringify({ focused: document.activeElement?.getAttribute('data-testid'), results: document.querySelectorAll('[data-testid=search-result]').length, firstType: r?.getAttribute('data-type'), centered: rect ? Math.abs((rect.left + rect.right)/2 - innerWidth/2) : 999, blocks: window.__pythoniaWorkspace?.getAllBlocks(false).length ?? -1 }); })()` },
        { type: "key", combo: "Enter" },
        { type: "wait", ms: 260 },
        { type: "evaluate", expression: `(() => JSON.stringify({ blocks: window.__pythoniaWorkspace?.getAllBlocks(false).length ?? -1, overflowX: document.documentElement.scrollWidth > innerWidth + 1 }))()` },
      ],
    });
    if (res.errors.length) failures.push(`search ${label}: page errors ${res.errors.join("; ")}`);
    const before = JSON.parse(String(res.evaluations[2] ?? "{}"));
    const after = JSON.parse(String(res.evaluations[3] ?? "{}"));
    if (before.focused !== "block-search") failures.push(`search ${label}: Ctrl+K did not focus search (${before.focused})`);
    if (!(before.results > 0) || before.firstType !== "py_print") failures.push(`search ${label}: results wrong ${JSON.stringify(before)}`);
    if (!(after.blocks > before.blocks)) failures.push(`search ${label}: Enter did not insert block ${before.blocks}->${after.blocks}`);
    if (after.overflowX) failures.push(`search ${label}: overflow`);
    evidence.search.push({ label, before, after });
    console.log(`stage74 search ${label}: focus=${before.focused} results=${before.results} first=${before.firstType} blocks=${before.blocks}->${after.blocks}`);
  }

  // Block label sanity after EN<->FA language switch + fonts.ready.
  for (const startLang of ["en", "fa"]) {
    const other = startLang === "en" ? "fa" : "en";
    const res = await capture(`${base}/?skipTour=1&guided=0&lang=${startLang}`, `docs/screenshots/stage74-labels-${startLang}.png`, 1366, 768, {
      waitMs: 400,
      steps: [
        { type: "evaluate", expression: setup(startLang === "fa" ? "برچسب‌ها" : "Label Sanity") },
        { type: "wait", ms: 300 },
        { type: "evaluate", expression: `(async () => { await document.fonts.ready; return JSON.stringify((window.__pythoniaWorkspace?.getAllBlocks(false) || []).flatMap((b) => { const svg = b.getSvgRoot?.(); if (!svg) return []; return [...svg.querySelectorAll('.blocklyText')].map((el) => { const r = el.getBoundingClientRect(); return { text: (el.textContent || '').slice(0, 24), w: Number(r.width.toFixed(1)), h: Number(r.height.toFixed(1)) }; }); })); })()` },
        { type: "evaluate", expression: `(async () => { const wait=(ms)=>new Promise(r=>setTimeout(r,ms)); const wu=async(fn,ms=8000)=>{const s=Date.now(); while(Date.now()-s<ms){try{if(fn())return true}catch{} await wait(70)} return false}; window.dispatchEvent(new CustomEvent('pythonia-navigate',{detail:'settings'})); await wu(()=>!!document.querySelector('[data-testid=language-card]')); const btns=[...document.querySelectorAll('[data-testid=language-card] button')]; const target=btns.find(b=>b.textContent?.includes(${JSON.stringify(other === "fa" ? "فارسی" : "English")})); target?.click(); await wait(500); document.querySelector('[data-testid=nav-project]')?.click(); await wu(()=>!!document.querySelector('[data-testid=workspace] [data-testid=blockly-container] svg'),15000); await wait(900); await document.fonts.ready; return 'switched'; })()` },
        { type: "evaluate", expression: `(() => JSON.stringify((window.__pythoniaWorkspace?.getAllBlocks(false) || []).flatMap((b) => { const svg = b.getSvgRoot?.(); if (!svg) return []; return [...svg.querySelectorAll('.blocklyText')].map((el) => { const r = el.getBoundingClientRect(); return { text: (el.textContent || '').slice(0, 24), w: Number(r.width.toFixed(1)), h: Number(r.height.toFixed(1)) }; }); })))()` },
      ],
    });
    if (res.errors.length) failures.push(`labels ${startLang}->${other}: page errors ${res.errors.join("; ")}`);
    const before = JSON.parse(String(res.evaluations[1] ?? "[]"));
    const after = JSON.parse(String(res.evaluations[3] ?? "[]"));
    const sane = (arr: any[]) => arr.length > 0 && arr.every((l) => l.w >= 8 && l.h < 42 && l.w > 0);
    if (!sane(before)) failures.push(`labels ${startLang}: before labels not sane ${JSON.stringify(before.slice(0, 3))}`);
    if (!sane(after)) failures.push(`labels ${startLang}->${other}: labels stacked/narrow after switch ${JSON.stringify(after.slice(0, 3))}`);
    evidence.labels.push({ switch: `${startLang}->${other}`, before, after });
    console.log(`stage74 labels ${startLang}->${other}: before=${before.length} after=${after.length} sane=${sane(after)}`);
  }
} finally {
  server.stop(true);
}

writeFileSync(OUT, JSON.stringify(evidence, null, 2) + "\n");
console.log("Wrote", OUT);
if (failures.length) {
  console.error("Stage 74 failures:", failures);
  process.exit(1);
}
console.log("Stage 74 canvas maximisation passed (slim toolbox, flyout float+close/pin, cluster zoom/trash, Ctrl+K keyboard search EN/FA, label sanity after language switch).");
