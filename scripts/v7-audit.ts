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
const OUT = join(ROOT, "docs/perf/v7-stage70-audit.json");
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
  ".drawer-panel.open",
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
    workspaceHeadHeight: measured.workspaceHeadHeight,
    editorHeadHeight: measured.editorHeadHeight,
    toolboxWidth: measured.toolboxWidth,
    flyoutWidth: measured.flyoutWidth,
    occluderCount: occluders.length,
    occluders: measured.occluders,
    visibleInteractive: measured.visibleInteractive,
    visibleTopBarControls: measured.visibleTopBarControls,
    primaryActions: measured.primaryActions,
    overflowX: measured.overflowX,
    persianVisible: measured.persianVisible,
  };
}

const port = 4970;
const server = startServer(port);
const base = `http://127.0.0.1:${port}`;
const report: any = {
  stage: 70,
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
      const shot = `docs/screenshots/stage70-workspace-${label}.png`;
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
      console.log(
        `v7-audit ${label}: canvasShare=${rowClosed.canvasShare} usableShare=${rowClosed.usableShare} legacy=${rowClosed.legacyContainerShare} topBar=${rowClosed.topBarHeight} toolbox=${rowClosed.toolboxWidth} flyoutOpen=${rowFlyout.flyoutWidth} interactive=${rowClosed.visibleInteractive} primary=${rowClosed.primaryActions}`,
      );
    }
  }

  // FPS profile baseline: panels opening/closing while dragging a real block.
  {
    const fpsShot = "docs/screenshots/stage70-fps-profile.png";
    const res = await capture(`${base}/?skipTour=1&guided=0&lang=en`, fpsShot, 1366, 768, {
      waitMs: 400,
      steps: [
        { type: "evaluate", expression: workspaceSetup("en", "FPS Profile Project") },
        { type: "wait", ms: 300 },
        {
          type: "evaluate",
          expression: `(() => {
            const state = { start: performance.now(), last: performance.now(), deltas: [], running: true, blocks: window.__pythoniaWorkspace?.getAllBlocks(false).length ?? -1, positions: (window.__pythoniaWorkspace?.getTopBlocks(true) || []).map((b) => ({ id: b.id, x: b.getRelativeToSurfaceXY().x, y: b.getRelativeToSurfaceXY().y })) };
            window.__v7fps = state;
            const tick = (now) => {
              if (!state.running) return;
              state.deltas.push(now - state.last); state.last = now;
              if (performance.now() - state.start < 1600) requestAnimationFrame(tick); else state.running = false;
            };
            requestAnimationFrame(tick);
            return JSON.stringify({ started: true, blocks: state.blocks, dragTargets: document.querySelectorAll('.blocklyBlockCanvas .blocklyDraggable').length });
          })()`,
        },
        { type: "drag", selector: ".blocklyBlockCanvas .blocklyDraggable", dx: 180, dy: 70, steps: 28 },
        { type: "wait", ms: 120 },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=drawer-files]')?.click(); return "files-open"; })()` },
        { type: "wait", ms: 260 },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=drawer-code]')?.click(); return "code-open"; })()` },
        { type: "wait", ms: 200 },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=drawer-close]')?.click(); return "closed"; })()` },
        { type: "wait", ms: 900 },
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
              dragTargets: document.querySelectorAll('.blocklyDraggable').length,
              movedBlocks: (st.positions || []).filter((p) => { try { const b = window.__pythoniaWorkspace.getBlockById(p.id); const xy = b.getRelativeToSurfaceXY(); return Math.abs(xy.x - p.x) + Math.abs(xy.y - p.y) > 2; } catch { return false; } }).length,
              profile: "headless Chromium 1366x768, real CDP mouse drag of first block -> files panel open -> code panel -> close",
            });
          })()`,
        },
      ],
    });
    report.fpsProfile = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
    if (res.errors.length) failures.push(`fps profile page errors: ${res.errors.join("; ")}`);
    console.log("v7-audit fps panel+drag:", JSON.stringify(report.fpsProfile));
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
console.log("v7 stage 70 audit summary:", JSON.stringify(report.aggregate));
if (failures.length) {
  console.error("v7 audit failures:");
  for (const f of failures) console.error(" - " + f);
  process.exit(1);
}
console.log("v7 stage 70 audit completed (numbers locked; geometry gates start at stage 71).");
