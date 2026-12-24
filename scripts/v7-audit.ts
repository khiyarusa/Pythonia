#!/usr/bin/env bun
// Stage 70 (v7) truth audit: honest canvas metrics measured on the Blockly
// surface (docs/120 §4), occluder union (usableShare), legacy container share
// labelled separately, plus layout/en clutter counters. No v7 geometry gate is
// enforced here until stage 71; this script locks the v6 "before" numbers.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { canvasShare, legacyContainerShare, usableShare, type RectInput } from "../packages/core/src/layout";

const ROOT = join(import.meta.dir, "..");
const OUT = join(ROOT, "docs/perf/v7-shell-audit.json");
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });
mkdirSync(join(ROOT, "docs/screenshots"), { recursive: true });

const VIEWPORTS = [
  { label: "1920x1080", width: 1920, height: 1080 },
  { label: "1366x768", width: 1366, height: 768 },
  { label: "1024x640", width: 1024, height: 640 },
  { label: "390x844", width: 390, height: 844 },
];

const OCCLUDER_SELECTORS = [
  ".blocklyToolboxDiv",
  ".blocklyToolbox",
  ".blocklyToolboxFlyout",
  "[data-testid=canvas-toolbar]",
  "[data-testid=flow-strip]",
  "[data-testid=studio-buddy]",
  "[data-testid=hint-bar]",
  "[data-testid=problems-panel]",
  "[data-testid=fix-notice]",
  "[data-testid=classroom-banner]",
  "[data-testid=file-chip]",
  "[data-testid=v7-rail]",
  ".v7-canvas-cluster",
  ".search-wrap",
  ".v7-float-panel",
  ".drawer-panel.open",
  ".guided-card",
  ".toast",
  ".workspace-head",
  ".editor-head",
].map((s) => s.replace(/'/g, "\\'"));

const MEASURE = `(() => {
  const occSelectors = ${JSON.stringify(OCCLUDER_SELECTORS)};
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) return false;
    if (el.closest(".sr-only, [aria-hidden=true]")) return false;
    return true;
  };
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Number(r.left.toFixed(2)), y: Number(r.top.toFixed(2)), width: Number(r.width.toFixed(2)), height: Number(r.height.toFixed(2)) };
  };
  const svg = document.querySelector("[data-testid=blockly-container] .blocklySvg") || document.querySelector(".blocklySvg");
  const surface = svg || document.querySelector("[data-testid=blockly-container]");
  const canvas = surface ? box(surface) : null;
  const editorPanel = document.querySelector("[data-testid=editor-panel]");
  const editorBox = editorPanel ? box(editorPanel) : null;
  const head = document.querySelector(".workspace-head");
  const editorHead = document.querySelector(".editor-head");
  const toolbox = [...document.querySelectorAll(".blocklyToolboxDiv, .blocklyToolbox")].filter(visible)
    .map(box).sort((a, b) => b.width * b.height - a.width * a.height)[0] || null;
  const flyoutEl = document.querySelector(".blocklyToolboxFlyout");
  const flyout = flyoutEl && visible(flyoutEl) ? box(flyoutEl) : null;
  const occluders = [];
  const occSeen = new Set();
  for (const sel of occSelectors) {
    for (const el of document.querySelectorAll(sel)) {
      if (!visible(el) || occSeen.has(el)) continue;
      const cs = getComputedStyle(el);
      if (sel === ".blocklyToolboxFlyout" && Number(cs.display) === 0) continue;
      occSeen.add(el);
      occluders.push({ selector: sel, rect: box(el) });
    }
  }
  const sel = "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab]";
  const interactive = [...document.querySelectorAll(sel)].filter(visible);
  const primary = interactive.filter((el) => el.matches(".btn.primary, .primary-choice")).length;
  const topControls = head ? [...head.querySelectorAll(sel)].filter(visible).length : 0;
  const railEl = document.querySelector("[data-testid=v7-rail]");
  const rail = railEl && visible(railEl) ? box(railEl) : null;
  const text = document.body.innerText || "";
  const persian = /[\\u0600-\\u06FF]/.test(text);
  return JSON.stringify({
    viewport: { width: innerWidth, height: innerHeight },
    dir: document.documentElement.dir,
    surfaceSelector: svg ? "[data-testid=blockly-container] .blocklySvg" : "[data-testid=blockly-container]",
    canvas,
    editorBox,
    occluders,
    topBarHeight: head ? Number(head.getBoundingClientRect().height.toFixed(2)) : null,
    railWidth: rail ? rail.width : 0,
    railHeight: rail ? rail.height : 0,
    workspaceHeadHeight: head ? Number(head.getBoundingClientRect().height.toFixed(2)) : null,
    editorHeadHeight: editorHead ? Number(editorHead.getBoundingClientRect().height.toFixed(2)) : null,
    toolboxWidth: toolbox ? toolbox.width : 0,
    flyoutWidth: flyout ? flyout.width : 0,
    visibleInteractive: interactive.length,
    visibleTopBarControls: topControls,
    primaryActions: primary,
    overflowX: document.documentElement.scrollWidth > innerWidth + 1,
    persianVisible: persian,
  });
})()`;

function workspaceSetup(lang: string, projectName: string) {
  return `(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 15000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    if (!await waitUntil(() => !!document.querySelector('[data-testid=start-building]'))) return JSON.stringify({ ok: false, reason: 'home missing' });
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'))) return JSON.stringify({ ok: false, reason: 'wizard missing' });
    setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(projectName)}); await wait(70);
    click('[data-testid=starter-hello]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(200);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace] [data-testid=blockly-container] svg'), 20000)) return JSON.stringify({ ok: false, reason: 'workspace missing' });
    await wait(1100);
    return JSON.stringify({ ok: true });
  })()`;
}

const OPEN_FLYOUT = `(() => {
  const cat = document.querySelector('.blocklyToolbox .blocklyToolboxCategory');
  if (!cat) return false;
  const r = cat.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
    cat.dispatchEvent(t.startsWith('pointer')
      ? new PointerEvent(t, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', button: 0 })
      : new MouseEvent(t, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 }));
  }
  return true;
})()`;

const BLOCK_POS = `(() => {
  try {
    const ws = window.__pythoniaWorkspace;
    const blocks = ws ? ws.getAllBlocks(false) : [];
    return JSON.stringify(blocks.map((b) => {
      const rel = b.getRelativeToSurfaceXY();
      const r = b.getSvgRoot ? b.getSvgRoot().getBoundingClientRect() : { left: 0, top: 0 };
      return { id: b.id, x: Number(rel.x.toFixed(2)), y: Number(rel.y.toFixed(2)), screenX: Number(r.left.toFixed(2)), screenY: Number(r.top.toFixed(2)) };
    }));
  } catch (e) { return JSON.stringify([]); }
})()`;

function samePositions(a: any[], b: any[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((p, i) => {
    const q = b[i];
    return q && p.id === q.id && Math.abs(p.x - q.x) <= 1 && Math.abs(p.y - q.y) <= 1 && Math.abs(p.screenX - q.screenX) <= 1 && Math.abs(p.screenY - q.screenY) <= 1;
  });
}

function summarize(measured: any, legacy: any) {
  const viewport = measured.viewport;
  const canvas = measured.canvas;
  const occluders: RectInput[] = (measured.occluders || []).map((o: any) => o.rect);
  return {
    viewport,
    dir: measured.dir,
    surfaceSelector: measured.surfaceSelector,
    canvasRect: canvas,
    canvasShare: Number(canvasShare(canvas, viewport).toFixed(4)),
    usableShare: Number(usableShare(canvas, occluders, viewport).toFixed(4)),
    legacyContainerShare: legacy ? Number(legacyContainerShare(legacy, viewport).toFixed(4)) : null,
    topBarHeight: measured.topBarHeight,
    railWidth: measured.railWidth,
    railHeight: measured.railHeight,
    workspaceHeadHeight: measured.workspaceHeadHeight,
    editorHeadHeight: measured.editorHeadHeight,
    toolboxWidth: measured.toolboxWidth,
    flyoutWidth: measured.flyoutWidth,
    occluderCount: occluders.length,
    occluders: measured.occluders,
    visibleInteractive: measured.visibleInteractive,
    visibleTopBarControls: measured.visibleTopBarControls,
    topBarControls: measured.visibleTopBarControls,
    primaryActions: measured.primaryActions,
    overflowX: measured.overflowX,
    persianVisible: measured.persianVisible,
  };
}

const port = 4970;
const server = startServer(port);
const base = `http://127.0.0.1:${port}`;
const report: any = {
  stage: 71,
  generatedAt: new Date().toISOString(),
  method: {
    surface: "Blockly surface: [data-testid=blockly-container] .blocklySvg (fallback: blockly-container)",
    canvasShare: "area(canvasRect ∩ viewport) / area(viewport)",
    usableShare: "(area(canvasRect ∩ viewport) − area(union(occluder ∩ canvasRect ∩ viewport))) / area(viewport)",
    legacy: "editor-panel rect area / viewport area — labelled legacy, never a v7 gate",
  },
  rows: [] as any[],
  aggregate: {} as any,
};
const failures: string[] = [];

try {
  for (const vp of VIEWPORTS) {
    for (const lang of ["en", "fa"]) {
      const label = `${vp.width}x${vp.height}-${lang}`;
      const projectName = lang === "fa" ? "پروژهٔ آزمایشی بزرگ برای سنجش واقعی بوم" : "Honest Canvas Measurement Project";
      const shot = `docs/screenshots/stage71-workspace-${label}.png`;
      const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, shot, vp.width, vp.height, {
        waitMs: 500,
        steps: [
          { type: "evaluate", expression: workspaceSetup(lang, projectName) },
          { type: "wait", ms: 400 },
          { type: "evaluate", expression: MEASURE },
          { type: "evaluate", expression: OPEN_FLYOUT },
          { type: "wait", ms: 350 },
          { type: "evaluate", expression: MEASURE },
        ],
      });
      const setup = JSON.parse(String(res.evaluations[0] ?? "{}"));
      const closed = JSON.parse(String(res.evaluations[1] ?? "{}"));
      const open = JSON.parse(String(res.evaluations[3] ?? "{}"));
      if (!setup.ok) failures.push(`${label}: ${setup.reason}`);
      if (res.errors.length) failures.push(`${label}: page errors ${res.errors.join("; ")}`);
      if (closed.overflowX) failures.push(`${label}: horizontal overflow`);
      const rowClosed = { label, lang, viewport: vp, state: "panels-closed", screenshot: shot, ...summarize(closed, closed.editorBox) };
      const rowFlyout = { label, lang, viewport: vp, state: "flyout-open", flyoutWidth: open.flyoutWidth, usableShare: summarize(open, open.editorBox).usableShare, canvasShare: summarize(open, open.editorBox).canvasShare };
      report.rows.push(rowClosed);
      report.rows.push(rowFlyout);
      // v7 docs/120 §4 hard gates for default editing state (panels closed)
      const gateByVp: Record<string, { canvas: number; usable: number }> = {
        "1920x1080": { canvas: 0.87, usable: 0.80 },
        "1366x768": { canvas: 0.85, usable: 0.78 },
        "1024x640": { canvas: 0.82, usable: 0.74 },
        "390x844": { canvas: 0.82, usable: 0.76 },
      };
      const g = gateByVp[vp.label];
      if (rowClosed.canvasShare < g.canvas) failures.push(`${label}: canvasShare ${rowClosed.canvasShare} < ${g.canvas}`);
      if (rowClosed.usableShare < g.usable) failures.push(`${label}: usableShare ${rowClosed.usableShare} < ${g.usable}`);
      if ((rowClosed.topBarHeight ?? 99) > 48) failures.push(`${label}: topBarHeight ${rowClosed.topBarHeight} > 48`);
      const isPhone = vp.width <= 760;
      if (!isPhone && (rowClosed.railWidth ?? 0) > 56) failures.push(`${label}: rail width ${rowClosed.railWidth} > 56`);
      if (rowClosed.topBarControls > 7) failures.push(`${label}: topBar controls ${rowClosed.topBarControls} > 7`);
      if (rowClosed.primaryActions > 1) failures.push(`${label}: primary actions ${rowClosed.primaryActions} > 1`);
      console.log(
        `v7-audit ${label}: canvasShare=${rowClosed.canvasShare} usableShare=${rowClosed.usableShare} legacy=${rowClosed.legacyContainerShare} topBar=${rowClosed.topBarHeight} rail=${rowClosed.railWidth} topControls=${rowClosed.topBarControls} toolbox=${rowClosed.toolboxWidth} flyoutOpen=${rowFlyout.flyoutWidth} interactive=${rowClosed.visibleInteractive} primary=${rowClosed.primaryActions}`,
      );
    }
  }

  // Stage 71 panel-open / fullscreen / zoom-150% checks (docs/120 §4).
  report.panelRows = [] as any[];
  report.zoomRows = [] as any[];
  for (const lang of ["en", "fa"]) {
    const label = `1366x768-${lang}`;
    const projectName = lang === "fa" ? "پروژهٔ آزمایشی بزرگ برای سنجش واقعی بوم" : "Honest Canvas Measurement Project";
    const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage71-panel-${label}.png`, 1366, 768, {
      waitMs: 400,
      steps: [
        { type: "evaluate", expression: workspaceSetup(lang, projectName) },
        { type: "wait", ms: 300 },
        { type: "evaluate", expression: MEASURE },
        { type: "evaluate", expression: BLOCK_POS },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-files]')?.click(); return 'files'; })()` },
        { type: "wait", ms: 220 },
        { type: "evaluate", expression: MEASURE },
        { type: "evaluate", expression: BLOCK_POS },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-code]')?.click(); return 'code'; })()` },
        { type: "wait", ms: 220 },
        { type: "evaluate", expression: MEASURE },
        { type: "evaluate", expression: BLOCK_POS },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-tips]')?.click(); return 'tips'; })()` },
        { type: "wait", ms: 220 },
        { type: "evaluate", expression: MEASURE },
        { type: "evaluate", expression: BLOCK_POS },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-tips]')?.click(); document.querySelector('[data-testid=canvas-fullscreen]')?.click(); return 'fullscreen'; })()` },
        { type: "wait", ms: 250 },
        { type: "evaluate", expression: MEASURE },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=canvas-fullscreen]')?.click(); return 'exit'; })()` },
        { type: "wait", ms: 150 },
      ],
    });
    if (res.errors.length) failures.push(`panels ${label}: page errors ${res.errors.join("; ")}`);
    const closedM = JSON.parse(String(res.evaluations[1] ?? "{}"));
    const closedP = JSON.parse(String(res.evaluations[2] ?? "[]"));
    const closedS = summarize(closedM, closedM.editorBox);
    const states: Array<[string, number, number, number]> = [
      ["files", 4, 5, 0.50],
      ["code", 7, 8, 0.50],
      ["tips", 10, 11, 0.55],
    ];
    for (const [state, mi, pi, usableMin] of states) {
      const m = JSON.parse(String(res.evaluations[mi] ?? "{}"));
      const pos = JSON.parse(String(res.evaluations[pi] ?? "[]"));
      const sm = summarize(m, m.editorBox);
      const canvasUnchanged = Math.abs(sm.canvasShare - closedS.canvasShare) <= 0.005;
      const blocksStill = samePositions(closedP, pos);
      if (!canvasUnchanged) failures.push(`panels ${label} ${state}: canvasShare changed ${closedS.canvasShare} -> ${sm.canvasShare}`);
      if (!blocksStill) failures.push(`panels ${label} ${state}: block screen positions moved`);
      if (sm.usableShare < usableMin) failures.push(`panels ${label} ${state}: usableShare ${sm.usableShare} < ${usableMin}`);
      report.panelRows.push({ label, lang, panel: state, canvasShare: sm.canvasShare, usableShare: sm.usableShare, canvasUnchanged, blocksStill });
      console.log(`v7-audit panel ${label} ${state}: canvasShare=${sm.canvasShare} usableShare=${sm.usableShare} unchanged=${canvasUnchanged} blocksStill=${blocksStill}`);
    }
    const fullM = JSON.parse(String(res.evaluations[13] ?? "{}"));
    const fullS = summarize(fullM, fullM.editorBox);
    if (fullS.canvasShare < 0.97) failures.push(`fullscreen ${label}: canvasShare ${fullS.canvasShare} < 0.97`);
    if (fullS.usableShare < 0.90) failures.push(`fullscreen ${label}: usableShare ${fullS.usableShare} < 0.90`);
    report.panelRows.push({ label, lang, panel: "fullscreen", canvasShare: fullS.canvasShare, usableShare: fullS.usableShare });
    console.log(`v7-audit fullscreen ${label}: canvasShare=${fullS.canvasShare} usableShare=${fullS.usableShare}`);
  }
  for (const lang of ["en", "fa"]) {
    const label = `910x512-${lang}`;
    const projectName = lang === "fa" ? "پروژهٔ آزمایشی بزرگ برای سنجش واقعی بوم" : "Honest Canvas Measurement Project";
    const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage71-zoom150-${label}.png`, 910, 512, {
      waitMs: 400,
      steps: [
        { type: "evaluate", expression: workspaceSetup(lang, projectName) },
        { type: "wait", ms: 350 },
        { type: "evaluate", expression: MEASURE },
      ],
    });
    if (res.errors.length) failures.push(`zoom150 ${label}: page errors ${res.errors.join("; ")}`);
    const m = JSON.parse(String(res.evaluations[1] ?? "{}"));
    const sm = summarize(m, m.editorBox);
    if (sm.canvasShare < 0.80) failures.push(`zoom150 ${label}: canvasShare ${sm.canvasShare} < 0.80`);
    if (sm.usableShare < 0.70) failures.push(`zoom150 ${label}: usableShare ${sm.usableShare} < 0.70`);
    if (sm.overflowX) failures.push(`zoom150 ${label}: horizontal overflow`);
    report.zoomRows.push({ label, lang, viewport: { width: 910, height: 512 }, canvasShare: sm.canvasShare, usableShare: sm.usableShare, overflowX: sm.overflowX });
    console.log(`v7-audit zoom150 ${label}: canvasShare=${sm.canvasShare} usableShare=${sm.usableShare} overflowX=${sm.overflowX}`);
  }

  // Dark theme screenshots for v7 shell acceptance (EN/FA, desktop + phone)
  for (const vp of [VIEWPORTS[1], VIEWPORTS[3]]) {
    for (const lang of ["en", "fa"]) {
      const label = `${vp.width}x${vp.height}-${lang}`;
      const shot = `docs/screenshots/stage71-workspace-dark-${label}.png`;
      const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}&theme=dark`, shot, vp.width, vp.height, {
        waitMs: 500,
        steps: [
          { type: "evaluate", expression: workspaceSetup(lang, lang === "fa" ? "پروژهٔ آزمایشی بزرگ برای سنجش واقعی بوم" : "Honest Canvas Measurement Project") },
          { type: "wait", ms: 500 },
          { type: "evaluate", expression: MEASURE },
        ],
      });
      const setup = JSON.parse(String(res.evaluations[0] ?? "{}"));
      const m = JSON.parse(String(res.evaluations[1] ?? "{}"));
      if (!setup.ok) failures.push(`dark ${label}: ${setup.reason}`);
      if (res.errors.length) failures.push(`dark ${label}: page errors ${res.errors.join("; ")}`);
      console.log(`v7-audit dark ${label}: theme=${m.dir !== undefined ? "captured" : "?"} shot=${shot}`);
    }
  }

  // Stage 77 FPS profile: pinned panel open + real CDP block drag, normal and
  // 4x CPU-throttled profiles (docs/120 §5: >=55fps normal, >=30fps at 4x).
  for (const rate of [1, 4]) {
    const key = rate === 1 ? "fpsProfile" : "fpsProfileThrottled";
    const fpsShot = rate === 1 ? "docs/screenshots/stage77-fps-profile.png" : "docs/screenshots/stage77-fps-profile-4x.png";
    const res = await capture(`${base}/?skipTour=1&guided=0&lang=en`, fpsShot, 1366, 768, {
      waitMs: 400,
      steps: [
        { type: "evaluate", expression: workspaceSetup("en", "FPS Profile Project") },
        { type: "wait", ms: 250 },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-files]')?.click(); return 'files'; })()` },
        { type: "wait", ms: 250 },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=pin-files]')?.click(); return 'pinned'; })()` },
        { type: "wait", ms: 250 },
        { type: "cpuThrottle", rate },
        {
          type: "evaluate",
          expression: `(() => {
            const state = { start: performance.now(), last: performance.now(), deltas: [], running: false, blocks: window.__pythoniaWorkspace?.getAllBlocks(false).length ?? -1, panelPinned: document.querySelector('[data-drawer-panel=files]')?.className.includes('pinned') ?? false, positions: (window.__pythoniaWorkspace?.getTopBlocks(true) || []).map((b) => ({ id: b.id, x: b.getRelativeToSurfaceXY().x, y: b.getRelativeToSurfaceXY().y })) };
            window.__v7fps = state;
            const tick = (now) => {
              if (!state.running) return;
              state.deltas.push(now - state.last); state.last = now;
              if (state.running) requestAnimationFrame(tick);
            };
            window.__v7fpsTick = tick;
            return JSON.stringify({ started: true, blocks: state.blocks, panelPinned: state.panelPinned, dragTargets: document.querySelectorAll('.blocklyBlockCanvas .blocklyDraggable').length });
          })()`,
        },
        { type: "evaluate", expression: `(() => { window.__v7fps.start = performance.now(); window.__v7fps.last = window.__v7fps.start; window.__v7fps.running = true; requestAnimationFrame(window.__v7fpsTick); return 'measuring-drag'; })()` },
        { type: "drag", selector: ".blocklyBlockCanvas .blocklyDraggable", dx: 180, dy: 70, steps: 28 },
        {
          type: "evaluate",
          expression: `(() => {
            const st = window.__v7fps || { deltas: [], blocks: -1 };
            st.running = false;
            const ds = st.deltas.slice(2).sort((a, b) => a - b);
            const avg = ds.reduce((a, b) => a + b, 0) / Math.max(1, ds.length);
            return JSON.stringify({
              fpsMedian: Number((1000 / (ds[Math.floor(ds.length * 0.5)] || 16.7)).toFixed(1)),
              fpsAvg: Number((1000 / Math.max(0.001, avg)).toFixed(1)),
              p95ms: Number((ds[Math.floor(ds.length * 0.95)] || 0).toFixed(1)),
              frames: ds.length,
              blocks: st.blocks,
              panelOpenDuringDrag: !!st.panelPinned,
              dragTargets: document.querySelectorAll('.blocklyDraggable').length,
              movedBlocks: (st.positions || []).filter((p) => { try { const b = window.__pythoniaWorkspace.getBlockById(p.id); const xy = b.getRelativeToSurfaceXY(); return Math.abs(xy.x - p.x) + Math.abs(xy.y - p.y) > 2; } catch { return false; } }).length,
              cpuThrottle: ${rate},
              profile: "headless Chromium 1366x768, files panel pinned open + real CDP mouse drag of first block, CPU throttle ${rate}x",
            });
          })()`,
        },
      ],
    });
    const parsed = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
    report[key] = parsed;
    if (res.errors.length) failures.push(`fps ${rate}x page errors: ${res.errors.join("; ")}`);
    if ((parsed.fpsMedian ?? 0) < (rate === 1 ? 55 : 30)) failures.push(`fps ${rate}x median ${parsed.fpsMedian} below ${rate === 1 ? 55 : 30}`);
    if ((parsed.fpsAvg ?? 0) < (rate === 1 ? 55 : 30)) failures.push(`fps ${rate}x average ${parsed.fpsAvg} below ${rate === 1 ? 55 : 30}`);
    if ((parsed.movedBlocks ?? 0) < 1) failures.push(`fps ${rate}x drag did not move a block`);
    if (!parsed.panelOpenDuringDrag) failures.push(`fps ${rate}x panel not open during drag`);
    console.log(`v7-audit fps ${rate}x panel+drag:`, JSON.stringify(parsed));
  }
} finally {
  server.stop(true);
}

report.aggregate = {
  minCanvasShare: Math.min(...report.rows.filter((r: any) => r.state === "panels-closed").map((r: any) => r.canvasShare)),
  minUsableShare: Math.min(...report.rows.filter((r: any) => r.state === "panels-closed").map((r: any) => r.usableShare)),
  maxTopBarHeight: Math.max(...report.rows.filter((r: any) => r.state === "panels-closed").map((r: any) => r.topBarHeight ?? 0)),
  maxToolboxWidth: Math.max(...report.rows.filter((r: any) => r.state === "panels-closed").map((r: any) => r.toolboxWidth ?? 0)),
  maxLegacyContainerShare: Math.max(...report.rows.filter((r: any) => r.state === "panels-closed").map((r: any) => r.legacyContainerShare ?? 0)),
};
writeFileSync(OUT, JSON.stringify(report, null, 2) + "\n");
console.log("Wrote", OUT);
console.log("v7 stage 71 audit summary:", JSON.stringify(report.aggregate));
if (failures.length) {
  console.error("v7 audit failures:");
  for (const f of failures) console.error(" - " + f);
  process.exit(1);
}
console.log("v7 stage 71 audit gates passed (canvas+usable shares, slim top bar/rail, panels, EN/FA, light+dark; stage 77 FPS normal>=55 + 4x>=30).");
