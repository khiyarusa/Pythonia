#!/usr/bin/env bun
// Stage 60 (v6) reproducible truth audit: clutter counts, layout share, jargon,
// beginner click path, animation hooks and real performance baselines.
// Writes docs/perf/v6-baseline.json and prints a summary. Run after `bun run build:web`.
import { gzipSync } from "node:zlib";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { createProjectIR, exportPreviewEntries } from "../packages/core/src/ir";
import { generateFileCode } from "../packages/core/src/codegen";
import { validateProject } from "../packages/core/src/validator";
import { buildToolbox } from "../apps/desktop/src/blockly/blocks";
import { BEGINNER_BLOCK_TYPES } from "../apps/desktop/src/simplify";

const ROOT = join(import.meta.dir, "..");
const DIST = join(ROOT, "apps/desktop/dist");
const BASELINE_PATH = "docs/perf/v6-baseline.json";
const OUT = join(ROOT, process.argv.includes("--baseline") ? BASELINE_PATH : "docs/perf/v6-latest.json");
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });
mkdirSync(join(ROOT, "docs/screenshots"), { recursive: true });

const BANNED = /\b(venv|virtual environment|traceback|module|modules|dependency|dependencies|runtime|repository|stdout|stderr|interpreter|executable|compiler|environment)\b|ماژول|وابستگی|محیط اجرا|محیط پایتون|ردپا/i;

function bundleMetrics() {
  const html = readFileSync(join(DIST, "index.html"), "utf8");
  const refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
  let jsRaw = 0, jsGzip = 0, cssRaw = 0, cssGzip = 0, files = 0;
  for (const ref of refs) {
    const buf = readFileSync(join(DIST, ref.replace(/^\.\//, "")));
    const gz = gzipSync(buf, { level: 9 }).length;
    if (ref.endsWith(".js")) { jsRaw += buf.length; jsGzip += gz; files += 1; }
    else { cssRaw += buf.length; cssGzip += gz; }
  }
  return { jsRaw, jsGzip, cssRaw, cssGzip, files };
}

function coreMetrics() {
  const mk = (n: number) => {
    const p = createProjectIR("perf", "Perf", "blank");
    const file = p.tree[0];
    if (file.kind !== "file") throw new Error("no file");
    file.body = Array.from({ length: n }, (_, i) => ({
      id: "s" + i,
      kind: "expr" as const,
      value: {
        id: "c" + i,
        kind: "call" as const,
        func: { id: "f" + i, kind: "name" as const, name: "print" },
        args: [{ id: "a" + i, kind: "const" as const, value: "line " + i, ctype: "str" as const }],
      },
    }));
    return p;
  };
  const out: Record<string, number> = {};
  for (const n of [500, 2000]) {
    const p = mk(n);
    const file = p.tree[0];
    if (file.kind !== "file") throw new Error("no file");
    const t0 = performance.now();
    const code = generateFileCode(file);
    out[`codegen${n}Ms`] = Number((performance.now() - t0).toFixed(2));
    const t1 = performance.now();
    validateProject(p);
    out[`validate${n}Ms`] = Number((performance.now() - t1).toFixed(2));
    const t2 = performance.now();
    const t3 = performance.now();
    const entries = exportPreviewEntries(p.tree);
    out[`export${n}Ms`] = Number((performance.now() - t3).toFixed(2));
    if (code.split("\n").length < n || entries.length === 0) throw new Error("empty core output");
    if (performance.now() - t2 > 60000) throw new Error("core timing hung");
  }
  return out;
}

const AUDIT_EVAL = `(() => {
  const banned = ${BANNED.toString()};
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) return false;
    if (r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false;
    if (el.closest(".sr-only, [aria-hidden=true], [data-testid=blockly-container]")) return false;
    return true;
  };
  const sel = "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab]";
  const interactive = [...document.querySelectorAll(sel)].filter(visible);
  const smallTargets = interactive.filter(el => {
    const r = el.getBoundingClientRect();
    return r.width < 44 || r.height < 44;
  }).length;
  const primary = interactive.filter(el => el.matches(".btn.primary, .primary-choice")).length;
  const text = (document.body.innerText || "").replace(/\\s+/g, " ");
  const jargon = [...new Set((text.match(banned) || []).map(s => s.toLowerCase()))];
  const screen = document.querySelector("[data-testid$=-screen], [data-testid$=-view], [data-testid=workspace]");
  const choiceCards = [...document.querySelectorAll(".choice-row .choice-card")].filter(visible).length;
  const toolbar = document.querySelector("[data-testid=canvas-toolbar]");
  const toolbarItems = toolbar ? [...toolbar.children].filter(visible).length : 0;
  const editor = document.querySelector("[data-testid=editor-panel]");
  const er = editor ? editor.getBoundingClientRect() : null;
  const canvasShare = er ? Number(((er.width * er.height) / (innerWidth * innerHeight)).toFixed(3)) : null;
  const catEls = [...document.querySelectorAll(".blocklyToolboxCategory, .blocklyTreeRow")].filter(visible);
  const categories = catEls.length ? catEls.length : null;
  const overflowX = document.documentElement.scrollWidth > innerWidth + 1;
  return JSON.stringify({
    screen: screen ? (screen.getAttribute("data-testid")) : null,
    dir: document.documentElement.dir,
    visibleInteractive: interactive.length,
    primaryActions: primary,
    choiceCards,
    toolbarItems,
    canvasShare,
    canvasShareAttr: document.querySelector("[data-testid=canvas-share]")?.getAttribute("data-share") ?? null,
    categories,
    smallTargets,
    jargon,
    overflowX,
    title: document.title,
    clicks: window.__auditClicks ?? null,
  });
})()`;

async function auditPage(label: string, base: string, url: string, width: number, height: number, extraSteps: any[] = [], shot = true) {
  const out = `docs/screenshots/stage60-${label}.png`;
  const res = await capture(url, out, width, height, {
    waitMs: 900,
    steps: [
      { type: "evaluate", expression: `window.__auditClicks = 0; document.addEventListener("click", (e) => { if (e.target && e.target.closest && e.target.closest("button,a[href],[role=button]")) window.__auditClicks++; }, true); "installed"` },
      ...extraSteps,
      { type: "evaluate", expression: AUDIT_EVAL },
    ],
  });
  const parsed = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
  if (res.errors.length) parsed.pageErrors = res.errors;
  if (!shot) { /* screenshot is still written by capture; kept as evidence */ }
  console.log(`audit ${label}: interactive=${parsed.visibleInteractive} primary=${parsed.primaryActions} share=${parsed.canvasShare} jargon=${(parsed.jargon || []).join(",")} overflow=${parsed.overflowX}`);
  return parsed;
}

async function workspaceSteps(lang: string) {
  return [
    { type: "waitFor", selector: "[data-testid=start-building]", timeoutMs: 12000 },
    { type: "click", selector: "[data-testid=start-building]" },
    { type: "waitFor", selector: "[data-testid=wizard-name]", timeoutMs: 8000 },
    {
      type: "evaluate",
      expression: `(() => { const el = document.querySelector("[data-testid=wizard-name]"); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(el, "Audit App"); el.dispatchEvent(new Event("input", { bubbles: true })); return "named"; })()`,
    },
    { type: "wait", ms: 80 },
    { type: "click", selector: "[data-testid=starter-hello]" },
    { type: "wait", ms: 60 },
    { type: "click", selector: "[data-testid=wizard-create]" },
    { type: "wait", ms: 220 },
    { type: "click", selector: "[data-testid=wizard-open-workspace]" },
    { type: "waitFor", selector: "[data-testid=workspace]", timeoutMs: 12000 },
    { type: "waitFor", selector: "[data-testid=blockly-container] svg", timeoutMs: 15000 },
    { type: "wait", ms: 1200 },
  ];
}

const port = 4960;
const server = startServer(port);
const base = `http://127.0.0.1:${port}`;
const screens = ["home", "templates", "learn", "gallery", "settings"];
const report: any = {
  stage: 60,
  generatedAt: new Date().toISOString(),
  bundle: bundleMetrics(),
  core: coreMetrics(),
  pages: {} as Record<string, any>,
  bigProjects: {} as Record<string, any>,
  static: {} as Record<string, any>,
};

try {
  for (const lang of ["en", "fa"]) {
    for (const screen of screens) {
      const q = screen === "home" ? "" : `view=${screen}&`;
      const url = `${base}/?skipTour=1&guided=0&${q}lang=${lang}`;
      report.pages[`${screen}-desktop-${lang}`] = await auditPage(`${screen}-desktop-${lang}`, base, url, 1280, 820);
    }
    report.pages[`home-mobile-${lang}`] = await auditPage(`home-mobile-${lang}`, base, `${base}/?skipTour=1&guided=0&lang=${lang}`, 390, 844);
    const wsSteps = await workspaceSteps(lang);
    report.pages[`workspace-desktop-${lang}`] = await auditPage(`workspace-desktop-${lang}`, base, `${base}/?skipTour=1&guided=0&lang=${lang}`, 1280, 820, wsSteps);
    report.pages[`workspace-1440-${lang}`] = await auditPage(`workspace-1440-${lang}`, base, `${base}/?skipTour=1&guided=0&lang=${lang}`, 1440, 900, wsSteps);
    report.pages[`workspace-mobile-${lang}`] = await auditPage(`workspace-mobile-${lang}`, base, `${base}/?skipTour=1&guided=0&lang=${lang}`, 390, 844, wsSteps);
  }

  // Large-project canvas: seed a real IR, reload, open from Home, measure load + pan FPS.
  const bigSteps = (n: number, files = 1) => {
    const per = Math.ceil(n / files);
    const project = {
      schemaVersion: 1,
      id: "audit-big",
      name: "Big Audit",
      tree: Array.from({ length: files }, (_, f) => ({
        id: "file" + f,
        kind: "file",
        name: files === 1 ? "main" : "part" + f,
        body: Array.from({ length: per }, (_, i) => ({
          id: `s${f}_${i}`,
          kind: "expr",
          value: {
            id: `c${f}_${i}`,
            kind: "call",
            func: { id: `fn${f}_${i}`, kind: "name", name: "print" },
            args: [{ id: `a${f}_${i}`, kind: "const", value: "line " + i, ctype: "str" }],
          },
        })),
      })),
      settings: { pythonVersion: "3.12" },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const summary = { id: "audit-big", name: "Big Audit", starter: "blank", createdAt: project.createdAt, updatedAt: project.updatedAt };
    return [
      {
        type: "evaluate",
        expression: `(() => { localStorage.setItem("pythonia.projects", JSON.stringify([${JSON.stringify(summary)}])); localStorage.setItem("pythonia.ir.audit-big", ${JSON.stringify(JSON.stringify(project))}); return "seeded"; })()`,
      },
      { type: "navigate", url: `${base}/?skipTour=1&guided=0&lang=en` },
      { type: "waitFor", selector: "[data-testid=home-continue]", timeoutMs: 12000 },
      { type: "click", selector: "[data-testid=home-continue]" },
      { type: "waitFor", selector: "[data-testid=workspace] [data-testid=blockly-container] svg", timeoutMs: 60000 },
      { type: "wait", ms: 1200 },
      {
        type: "evaluate",
        expression: `(async () => {
          const ws = window.__pythoniaWorkspace;
          const target = document.querySelector("[data-testid=blockly-container]");
          const deltas = [];
          const start = performance.now();
          let last = start;
          let frames = 0;
          await new Promise((resolve) => {
            const tick = (now) => {
              deltas.push(now - last); last = now; frames++;
              const p = (now - start) / 1200;
              target.dispatchEvent(new WheelEvent("wheel", { deltaY: 18, deltaX: 6, clientX: 640, clientY: 420, bubbles: true, cancelable: true }));
              if (ws && ws.scroll) { try { ws.scroll(4, 3); } catch {} }
              if (performance.now() - start < 1200) requestAnimationFrame(tick); else resolve(true);
            };
            requestAnimationFrame(tick);
          });
          deltas.shift();
          deltas.sort((a, b) => a - b);
          const avg = deltas.reduce((a, b) => a + b, 0) / Math.max(1, deltas.length);
          return JSON.stringify({ fps: Number((1000 / avg).toFixed(1)), p95ms: Number((deltas[Math.floor(deltas.length * 0.95)] || 0).toFixed(1)), frames, blocks: ws ? ws.getAllBlocks(false).length : -1 });
        })()`,
      },
    ];
  };
  for (const spec of [{ label: "500-single", n: 500, files: 1 }, { label: "2000-spread20", n: 2000, files: 20 }]) {
    const res = await capture(`${base}/?skipTour=1&guided=0&lang=en`, `docs/screenshots/stage60-big-${spec.label}.png`, 1280, 820, {
      waitMs: 700,
      steps: bigSteps(spec.n, spec.files),
    });
    const val = String(res.evaluations[res.evaluations.length - 1] ?? "{}");
    report.bigProjects[spec.label] = { ...JSON.parse(val), pageErrors: res.errors };
    console.log(`big ${spec.label}:`, JSON.stringify(report.bigProjects[spec.label]));
  }
} finally {
  server.stop(true);
}

report.static = {
  beginnerBlockTypes: BEGINNER_BLOCK_TYPES.length,
  beginnerToolboxCategories: {
    en: buildToolbox("en", "beginner").contents.length,
    fa: buildToolbox("fa", "beginner").contents.length,
  },
  advancedToolboxCategories: {
    en: buildToolbox("en", "advanced").contents.length,
    fa: buildToolbox("fa", "advanced").contents.length,
  },
};

writeFileSync(OUT, JSON.stringify(report, null, 2) + "\n");
console.log("Wrote", OUT);

// v6 gates (stage 61+): every measured screen must satisfy the locked budgets.
const failures: string[] = [];
for (const [key, page] of Object.entries<any>(report.pages)) {
  if (page.primaryActions > 1) failures.push(`${key}: ${page.primaryActions} primary actions > 1`);
  if ((page.jargon || []).length) failures.push(`${key}: jargon ${page.jargon.join(",")}`);
  if (page.overflowX) failures.push(`${key}: horizontal overflow`);
  if (page.pageErrors?.length) failures.push(`${key}: page errors ${page.pageErrors.join("; ")}`);
  if (key.startsWith("home-")) {
    if (page.choiceCards > 3) failures.push(`${key}: ${page.choiceCards} home choices > 3`);
    if (key.includes("mobile") && page.smallTargets > 0) failures.push(`${key}: ${page.smallTargets} mobile touch targets < 44px`);
  }
  if (key.startsWith("workspace-")) {
    if (page.canvasShare < 0.75) failures.push(`${key}: canvas share ${page.canvasShare} < 0.75`);
    if (page.toolbarItems > 7) failures.push(`${key}: toolbar ${page.toolbarItems} items > 7`);
    if (page.categories && page.categories > 8) failures.push(`${key}: beginner categories ${page.categories} > 8`);
    if (key.includes("mobile") && page.smallTargets > 0) failures.push(`${key}: ${page.smallTargets} mobile touch targets < 44px`);
  }
}
if (report.bigProjects["500-single"]?.pageErrors?.length) failures.push("big 500 page errors");
if (failures.length) {
  console.error("v6 audit gate failures:");
  for (const f of failures) console.error(" - " + f);
  process.exit(1);
}
console.log("v6 audit gates passed (canvas >=75%, home <=3 choices, toolbar <=7, <=1 primary/view, zero jargon, no overflow, mobile targets >=44px).");
