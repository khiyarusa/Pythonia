#!/usr/bin/env bun
// Stage 70 (v7) vertical-letter reproduction matrix (docs/123 §2).
// Drives long fa/en/mixed/emoji names, narrow 240px drawers, zoom-equivalent
// 150%/200% viewports, and phone widths through the real built UI, then runs
// the geometry stacking probe on every visible text element.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startServer } from "../packages/core/src/server";
import { capture, type CaptureStep } from "./screenshot";

const ROOT = join(import.meta.dir, "..");
const OUT = process.env.V7_TEXT_OUT ? join(ROOT, process.env.V7_TEXT_OUT) : join(ROOT, "docs/perf/v7-text-repro.json");
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });
mkdirSync(join(ROOT, "docs/screenshots"), { recursive: true });

const VIEWPORTS = [
  { label: "1366x768", width: 1366, height: 768, zoom: "100%" },
  { label: "390x844", width: 390, height: 844, zoom: "100% (phone)" },
  { label: "910x512", width: 910, height: 512, zoom: "150% of 1366x768" },
  { label: "683x384", width: 683, height: 384, zoom: "200% of 1366x768" },
];

const LONG_NAME: Record<string, string> = {
  en: "SuperLongProjectName main.py v7.0.0 RTL-LTR 2026 test",
  fa: "پروژهٔ main.py نسخهٔ 7.0.0 آزمایش نام‌های طولانی 🚀",
};

const DETECT = `((label) => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) return false;
    if (el.closest(".sr-only, [aria-hidden=true], [data-testid=blockly-container], pre, code, .env-path, .update-sha, .live-code, .repl-code, .repl-stdout, .repl-result, .repl-error, .block-output-bubble, .share-link-box")) return false;
    return true;
  };
  const proseTags = new Set(["H1","H2","H3","H4","H5","H6","P","BUTTON","A","LABEL","LI","SUMMARY","DT","DD","TD","TH","FIGCAPTION","SMALL","STRONG"]);
  const els = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6,p,span,strong,b,em,small,label,button,a,li,summary,dt,dd,td,th,figcaption,div")]
    .filter(visible);
  const flags = [];
  const suspects = { overflowWrapAnywhere: 0, wordBreakBreakAll: 0, persianLetterSpacing: 0 };
  const suspectSelectors = {};
  for (const el of els) {
    const text = (el.innerText || "").replace(/\\s+/g, " ").trim();
    if (text.length < 4) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const fs = parseFloat(cs.fontSize) || 16;
    const lh = parseFloat(cs.lineHeight) || fs * 1.2;
    const hasDirectText = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent || "").trim().length > 0);
    if (!hasDirectText && !proseTags.has(el.tagName)) continue;
    const persian = /[\\u0600-\\u06FF]/.test(text);
    const isProse = proseTags.has(el.tagName) || !/^[\\w./\\\\:@#%-]+$/.test(text);
    if (isProse && cs.overflowWrap === "anywhere") suspects.overflowWrapAnywhere++;
    if (isProse && cs.wordBreak === "break-all") suspects.wordBreakBreakAll++;
    if (persian && cs.letterSpacing && cs.letterSpacing !== "normal" && parseFloat(cs.letterSpacing) !== 0) suspects.persianLetterSpacing++;
    if (el.matches(".workspace-title, .project-card h3, .test-fail-msg, .export-save-notice, .comment-text, .var-value, .env-path, .update-sha code, .workspace-head p, .page-head h1")) {
      const key = el.className || el.tagName;
      suspectSelectors[key] = suspectSelectors[key] || { count: 0, flagged: 0, rects: [] };
      suspectSelectors[key].count++;
      if (r.width < fs * 2.2 && r.height > lh * 3) suspectSelectors[key].flagged++;
      if (suspectSelectors[key].rects.length < 2) suspectSelectors[key].rects.push({ w: Number(r.width.toFixed(1)), h: Number(r.height.toFixed(1)), fs, lh: Number(lh.toFixed(1)) });
    }
    const hasSpace = /\\s/.test(text);
    if (((hasSpace || proseTags.has(el.tagName)) && r.width < fs * 2.2 && r.height > lh * 3)) {
      flags.push({
        tag: el.tagName,
        cls: String(el.className || "").slice(0, 80),
        text: text.slice(0, 40),
        w: Number(r.width.toFixed(1)),
        h: Number(r.height.toFixed(1)),
        fs,
        lh: Number(lh.toFixed(1)),
      });
    }
  }
  return JSON.stringify({
    state: label,
    dir: document.documentElement.dir,
    flags,
    suspects,
    suspectSelectors,
    overflowX: document.documentElement.scrollWidth > innerWidth + 1,
  });
})`;

function measureStep(state: string): CaptureStep {
  return {
    type: "evaluate",
    expression: `(() => {
      const rows = JSON.parse(localStorage.getItem("__v7repro") || "[]");
      const m = ${DETECT}(${JSON.stringify(state)});
      rows.push(JSON.parse(m));
      localStorage.setItem("__v7repro", JSON.stringify(rows));
      return JSON.stringify({ ok: true, state: ${JSON.stringify(state)}, count: rows.length });
    })()`,
  };
}

function seedHome(lang: string): CaptureStep {
  const name = LONG_NAME[lang];
  return {
    type: "evaluate",
    expression: `(() => {
      localStorage.removeItem("__v7repro");
      localStorage.setItem("pythonia.shell.v4", JSON.stringify({ drawerWidth: 240, drawer: null, fullscreen: false }));
      const now = new Date().toISOString();
      const summary = { id: "repro-long", name: ${JSON.stringify(name + " " + (lang === "fa" ? "کارت" : "card"))}, starter: "blank", createdAt: now, updatedAt: now };
      localStorage.setItem("pythonia.projects", JSON.stringify([summary]));
      return "seeded";
    })()`,
  };
}

function workspaceSetup(lang: string): string {
  return `(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 16000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    if (!await waitUntil(() => !!document.querySelector('[data-testid=start-building]'))) return JSON.stringify({ ok: false, reason: 'home missing' });
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'))) return JSON.stringify({ ok: false, reason: 'wizard missing' });
    setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(LONG_NAME[lang])}); await wait(70);
    click('[data-testid=starter-hello]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace] [data-testid=blockly-container] svg'), 22000)) return JSON.stringify({ ok: false, reason: 'workspace missing' });
    await wait(900);
    return JSON.stringify({ ok: true });
  })()`;
}

const port = 4971;
const server = startServer(port);
const base = `http://127.0.0.1:${port}`;
const rows: any[] = [];
const failures: string[] = [];

try {
  for (const vp of VIEWPORTS) {
    for (const lang of ["en", "fa"]) {
      const homeShot = `docs/screenshots/stage70-repro-${vp.width}x${vp.height}-${lang}-home.png`;
      const wsShot = `docs/screenshots/stage70-repro-${vp.width}x${vp.height}-${lang}-workspace.png`;
      const q = (view = "") => `${base}/?skipTour=1&guided=0&${view ? `view=${view}&` : ""}lang=${lang}`;

      // Capture 1: home long card, templates, learn/quests, settings cards.
      const res1 = await capture(q(), homeShot, vp.width, vp.height, {
        waitMs: 400,
        steps: [
          { type: "navigate", url: q() },
          seedHome(lang),
          { type: "navigate", url: q() },
          { type: "waitFor", selector: "[data-testid=home-screen]", timeoutMs: 12000 },
          { type: "wait", ms: 400 },
          measureStep("home-long"),
          { type: "navigate", url: q("templates") },
          { type: "wait", ms: 500 },
          measureStep("templates"),
          { type: "navigate", url: q("learn") },
          { type: "wait", ms: 500 },
          measureStep("learn-quests"),
          { type: "navigate", url: q("settings") },
          { type: "wait", ms: 500 },
          measureStep("settings-cards"),
          { type: "evaluate", expression: `(() => JSON.stringify({ rows: JSON.parse(localStorage.getItem("__v7repro") || "[]") }))()` },
        ],
      });
      const homeEval = JSON.parse(String(res1.evaluations[res1.evaluations.length - 1] ?? "{}"));
      const homeRows = homeEval.rows || [];

      // Capture 2: workspace long name, narrow files drawer, code/console/export.
      const res2 = await capture(q(), wsShot, vp.width, vp.height, {
        waitMs: 400,
        steps: [
          seedHome(lang),
          { type: "navigate", url: q() },
          { type: "evaluate", expression: workspaceSetup(lang) },
          { type: "wait", ms: 400 },
          measureStep("workspace-head-long"),
          { type: "click", selector: "[data-testid=drawer-files]" },
          { type: "wait", ms: 350 },
          measureStep("workspace-files-narrow-240"),
          { type: "click", selector: "[data-testid=drawer-code]" },
          { type: "wait", ms: 350 },
          measureStep("workspace-code-drawer"),
          { type: "click", selector: "[data-testid=drawer-console]" },
          { type: "wait", ms: 350 },
          measureStep("workspace-console-drawer"),
          { type: "click", selector: "[data-testid=export-open]" },
          { type: "wait", ms: 350 },
          measureStep("export-dialog"),
          { type: "key", combo: "Escape" },
          { type: "wait", ms: 200 },
          { type: "evaluate", expression: `(() => JSON.stringify({ rows: JSON.parse(localStorage.getItem("__v7repro") || "[]") }))()` },
        ],
      });
      const finalEval = JSON.parse(String(res2.evaluations[res2.evaluations.length - 1] ?? "{}"));
      const wsRows = finalEval.rows || [];
      const allRows = headersOnly(homeRows, homeShot).concat(headersOnly(wsRows, wsShot));
      function headersOnly(list: any[], shot: string) {
        return list.map((r) => ({ viewport: vp, lang, ...r, screenshot: shot }));
      }
      for (const r of allRows) {
        rows.push(r);
        if (r.flags.length) failures.push(`${vp.label} ${lang} ${r.state}: ${r.flags.length} stacked-text flags`);
        if (r.overflowX) failures.push(`${vp.label} ${lang} ${r.state}: horizontal overflow`);
      }
      if (res1.errors.length) failures.push(`${vp.label} ${lang} home page errors: ${res1.errors.join("; ")}`);
      if (res2.errors.length) failures.push(`${vp.label} ${lang} workspace page errors: ${res2.errors.join("; ")}`);
      const flagCount = allRows.reduce((s: number, r: any) => s + r.flags.length, 0);
      console.log(
        `v7-repro ${vp.width}x${vp.height}-${lang}: states=${allRows.length} flags=${flagCount} overflowWrapAnywhere=${allRows[0]?.suspects?.overflowWrapAnywhere ?? 0} persianLetterSpacing=${allRows[0]?.suspects?.persianLetterSpacing ?? 0}`,
      );
    }
  }
} finally {
  server.stop(true);
}

const report = {
  stage: 70,
  generatedAt: new Date().toISOString(),
  detector: "geometry: width < 2.2×font-size AND height > 3×line-height on visible text-bearing elements (docs/123 §3)",
  fixtureNames: LONG_NAME,
  viewports: VIEWPORTS,
  rows,
  reproduced: rows.filter((r) => r.flags.length > 0).length,
  totalStates: rows.length,
};
writeFileSync(OUT, JSON.stringify(report, null, 2) + "\n");
console.log("Wrote", OUT);
console.log(`v7 text repro: ${report.reproduced}/${report.totalStates} states reproduced stacking flags; failures=${failures.length}`);
if (failures.length) {
  console.error("v7 text repro issues:");
  for (const f of failures.slice(0, 30)) console.error(" - " + f);
}
// Stage 70 records the matrix; detector is not a CI gate until stage 75.
process.exit(0);
