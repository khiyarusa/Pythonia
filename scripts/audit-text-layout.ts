#!/usr/bin/env bun
// Stage 75 (v7): vertical-letter text detector (docs/123 §3) + computed-style
// policy audit over real screens EN/FA, desktop/phone + zoom-equivalent
// 150%/200%, long-name fixtures. Also proves the detector fails on a
// deliberately-broken stacked fixture. Exits non-zero on any real flag.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";

const ROOT = join(import.meta.dir, "..");
const OUT = join(ROOT, "docs/perf/v7-text-layout-audit.json");
mkdirSync(join(ROOT, "docs/screenshots"), { recursive: true });
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });

const VIEWPORTS = [
  { label: "1366x768", width: 1366, height: 768, zoom: "100%" },
  { label: "390x844", width: 390, height: 844, zoom: "100% phone" },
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
    if (el.closest(".sr-only, [aria-hidden=true], .visually-hidden")) return false;
    if (r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false;
    return true;
  };
  const ALLOW_STYLE = "pre, code, .env-path, .update-sha, .repl-code, .repl-stdout, .repl-result, .repl-error, .console-output, .error-tech-raw, .block-output-bubble, .share-link-box, .live-var-value, .profile-func, .live-code, .code, textarea";
  const proseTags = new Set(["H1","H2","H3","H4","H5","H6","P","BUTTON","A","LABEL","LI","SUMMARY","DT","DD","TD","TH","FIGCAPTION","SMALL","STRONG","SPAN","DIV"]);
  const els = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6,p,span,strong,b,em,small,label,button,a,li,summary,dt,dd,td,th,figcaption,div")].filter(visible);
  const flags = [];
  const policyFlags = [];
  const letterFlags = [];
  const labelFlags = [];
  for (const el of els) {
    const text = (el.innerText || "").replace(/\\s+/g, " ").trim();
    if (text.length < 4) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const fs = parseFloat(cs.fontSize) || 16;
    const lh = parseFloat(cs.lineHeight) || fs * 1.2;
    const hasDirectText = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent || "").trim().length > 0);
    if (!hasDirectText && !proseTags.has(el.tagName)) continue;
    if (el.closest(ALLOW_STYLE)) continue;
    const persian = /[\\u0600-\\u06FF]/.test(text);
    const isProse = proseTags.has(el.tagName) || !/^[\\w./\\\\:@#%-]+$/.test(text);
    // computed-style policy assertions (docs/123 §3)
    if (isProse && cs.overflowWrap === "anywhere") {
      policyFlags.push({ kind: "overflow-wrap:anywhere", tag: el.tagName, cls: String(el.className || "").slice(0, 60), text: text.slice(0, 40) });
    }
    if (isProse && cs.wordBreak === "break-all") {
      policyFlags.push({ kind: "word-break:break-all", tag: el.tagName, cls: String(el.className || "").slice(0, 60), text: text.slice(0, 40) });
    }
    if (persian && cs.letterSpacing && cs.letterSpacing !== "normal" && parseFloat(cs.letterSpacing) !== 0) {
      letterFlags.push({ kind: "persian-letter-spacing", value: cs.letterSpacing, tag: el.tagName, cls: String(el.className || "").slice(0, 60), text: text.slice(0, 40) });
    }
    // geometry stacking probe
    const hasSpace = /\\s/.test(text);
    if ((hasSpace || proseTags.has(el.tagName)) && r.width < fs * 2.2 && r.height > lh * 3) {
      flags.push({ kind: "stacked-element", tag: el.tagName, cls: String(el.className || "").slice(0, 60), text: text.slice(0, 40), w: Number(r.width.toFixed(1)), h: Number(r.height.toFixed(1)), fs, lh: Number(lh.toFixed(1)) });
    }
    // stronger word-level check: one word spanning >=4 lines
    if (hasSpace && text.length <= 240 && (el.children.length === 0 || proseTags.has(el.tagName))) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const t = node.textContent || "";
        for (const m of t.matchAll(/\\S{2,}/g)) {
          try {
            const range = document.createRange();
            range.setStart(node, m.index);
            range.setEnd(node, m.index + m[0].length);
            const rects = [...range.getClientRects()].filter((x) => x.width > 0 && x.height > 0);
            if (rects.length >= 4) {
              const tops = new Set(rects.map((x) => Math.round(x.top / Math.max(4, lh * 0.5))));
              if (tops.size >= 4) {
                flags.push({ kind: "stacked-word", tag: el.tagName, cls: String(el.className || "").slice(0, 60), word: m[0].slice(0, 20), lines: tops.size, w: Number(r.width.toFixed(1)) });
                break;
              }
            }
          } catch { /* ignore range issues */ }
        }
      }
    }
  }
  // Blockly SVG labels: no narrow/stacked labels after font/lang relayout
  for (const el of document.querySelectorAll(".blocklyText")) {
    const text = (el.textContent || "").trim();
    if (text.length < 2) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize) || 12;
    if (r.width < fs * 0.7 || r.height > fs * 3.2) {
      labelFlags.push({ text: text.slice(0, 30), w: Number(r.width.toFixed(1)), h: Number(r.height.toFixed(1)), fs });
    }
  }
  return JSON.stringify({
    state: label,
    dir: document.documentElement.dir,
    flags,
    policyFlags,
    letterFlags,
    labelFlags,
    overflowX: document.documentElement.scrollWidth > innerWidth + 1,
  });
})`;

function measureStep(state: string) {
  return {
    type: "evaluate" as const,
    expression: `(() => {
      const rows = JSON.parse(sessionStorage.getItem("__v7textRows") || "[]");
      const m = ${DETECT}(${JSON.stringify(state)});
      rows.push(JSON.parse(m));
      sessionStorage.setItem("__v7textRows", JSON.stringify(rows));
      return JSON.stringify({ ok: true, state: ${JSON.stringify(state)}, flags: JSON.parse(m).flags.length });
    })()`,
  };
}

const seedHome = (lang: string) => ({
  type: "evaluate" as const,
  expression: `(() => {
    sessionStorage.removeItem("__v7textRows");
    localStorage.setItem("pythonia.shell.v4", JSON.stringify({ version: 7, panelWidths: { tips: 340, files: 360, code: 380, console: 380, problems: 340, learn: 340, settings: 340 }, openPanel: null, fullscreen: false }));
    const now = new Date().toISOString();
    const name = ${JSON.stringify(LONG_NAME[lang])} + (${JSON.stringify(lang)} === "fa" ? " کارت" : " card");
    localStorage.setItem("pythonia.projects", JSON.stringify([{ id: "text-long", name, starter: "blank", createdAt: now, updatedAt: now }]));
    return "seeded";
  })()`,
});

const workspaceSetup = (lang: string) => `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 17000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  if (!await waitUntil(() => !!document.querySelector('[data-testid=start-building]'))) return JSON.stringify({ ok: false, reason: 'home' });
  click('[data-testid=start-building]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'))) return JSON.stringify({ ok: false, reason: 'wizard' });
  setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(LONG_NAME[lang])}); await wait(70);
  click('[data-testid=starter-hello]'); await wait(60);
  click('[data-testid=wizard-create]'); await wait(220);
  click('[data-testid=wizard-open-workspace]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace] [data-testid=blockly-container] svg'), 23000)) return JSON.stringify({ ok: false, reason: 'workspace' });
  await wait(900);
  return JSON.stringify({ ok: true });
})()`;

const port = 4989;
const server = startServer(port);
const base = `http://127.0.0.1:${port}`;
const rows: any[] = [];
const failures: string[] = [];
const q = (lang: string, view = "") => `${base}/?skipTour=1&guided=0&${view ? `view=${view}&` : ""}lang=${lang}`;

try {
  for (const vp of VIEWPORTS) {
    for (const lang of ["en", "fa"]) {
      const label = `${vp.width}x${vp.height}-${lang}`;
      const screensShot = `docs/screenshots/stage75-screens-${label}.png`;
      const res1 = await capture(q(lang), screensShot, vp.width, vp.height, {
        waitMs: 350,
        steps: [
          { type: "navigate", url: q(lang) },
          seedHome(lang),
          { type: "navigate", url: q(lang) },
          { type: "waitFor", selector: "[data-testid=home-screen]", timeoutMs: 12000 },
          { type: "wait", ms: 350 },
          measureStep("home-long"),
          { type: "navigate", url: q(lang, "templates") },
          { type: "waitFor", selector: "[data-testid=template-card], [data-testid=templates-view]", timeoutMs: 6000 },
          { type: "wait", ms: 850 },
          measureStep("templates"),
          { type: "navigate", url: q(lang, "learn") },
          { type: "wait", ms: 850 },
          measureStep("learn-quests"),
          { type: "navigate", url: q(lang, "settings") },
          { type: "wait", ms: 850 },
          measureStep("settings-cards"),
          { type: "evaluate", expression: `(() => JSON.stringify({ rows: JSON.parse(sessionStorage.getItem("__v7textRows") || "[]") }))()` },
        ],
      });
      if (res1.errors.length) failures.push(`${label} screens page errors: ${res1.errors.join("; ")}`);
      const screensRows = JSON.parse(String(res1.evaluations[res1.evaluations.length - 1] ?? "{}")).rows || [];
      for (const r of screensRows) {
        rows.push({ viewport: vp, lang, ...r, screenshot: screensShot });
        if (r.flags.length) failures.push(`${label} ${r.state}: ${r.flags.length} stacked flags`);
        if (r.policyFlags.length) failures.push(`${label} ${r.state}: ${r.policyFlags.length} style policy flags`);
        if (r.letterFlags.length) failures.push(`${label} ${r.state}: ${r.letterFlags.length} Persian letter-spacing flags`);
        if (r.labelFlags.length) failures.push(`${label} ${r.state}: ${r.labelFlags.length} Blockly label flags`);
        if (r.overflowX) failures.push(`${label} ${r.state}: horizontal overflow`);
      }

      const wsShot = `docs/screenshots/stage75-workspace-${label}.png`;
      const res2 = await capture(q(lang), wsShot, vp.width, vp.height, {
        waitMs: 350,
        steps: [
          seedHome(lang),
          { type: "navigate", url: q(lang) },
          { type: "evaluate", expression: workspaceSetup(lang) },
          { type: "wait", ms: 250 },
          measureStep("workspace-head-long"),
          { type: "screenshot", path: `docs/screenshots/stage75-workspace-head-${label}.png` },
          { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-files]')?.click(); return 'files'; })()` },
          { type: "wait", ms: 250 },
          measureStep("workspace-files-drawer"),
          { type: "key", combo: "Escape" },
          { type: "wait", ms: 150 },
          { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-code]')?.click(); return 'code'; })()` },
          { type: "wait", ms: 300 },
          measureStep("workspace-code-drawer"),
          { type: "key", combo: "Escape" },
          { type: "wait", ms: 150 },
          { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-console]')?.click(); return 'console'; })()` },
          { type: "wait", ms: 300 },
          measureStep("workspace-console-drawer"),
          { type: "key", combo: "Escape" },
          { type: "wait", ms: 150 },
          { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-tips]')?.click(); return 'tips'; })()` },
          { type: "wait", ms: 250 },
          measureStep("workspace-tips-panel"),
          { type: "key", combo: "Escape" },
          { type: "wait", ms: 150 },
          { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=export-open]')?.click(); return 'export'; })()` },
          { type: "wait", ms: 300 },
          measureStep("export-dialog"),
          { type: "key", combo: "Escape" },
          { type: "wait", ms: 150 },
          { type: "evaluate", expression: `(() => JSON.stringify({ rows: JSON.parse(sessionStorage.getItem("__v7textRows") || "[]") }))()` },
        ],
      });
      if (res2.errors.length) failures.push(`${label} workspace page errors: ${res2.errors.join("; ")}`);
      const wsRows = JSON.parse(String(res2.evaluations[res2.evaluations.length - 1] ?? "{}")).rows || [];
      for (const r of wsRows) {
        rows.push({ viewport: vp, lang, ...r, screenshot: r.state === "workspace-head-long" ? `docs/screenshots/stage75-workspace-head-${label}.png` : wsShot });
        if (r.flags.length) failures.push(`${label} ${r.state}: ${r.flags.length} stacked flags`);
        if (r.policyFlags.length) failures.push(`${label} ${r.state}: ${r.policyFlags.length} style policy flags`);
        if (r.letterFlags.length) failures.push(`${label} ${r.state}: ${r.letterFlags.length} Persian letter-spacing flags`);
        if (r.labelFlags.length) failures.push(`${label} ${r.state}: ${r.labelFlags.length} Blockly label flags`);
        if (r.overflowX) failures.push(`${label} ${r.state}: horizontal overflow`);
      }
      const totalFlags = [...screensRows, ...wsRows].reduce((n: number, r: any) => n + r.flags.length + r.policyFlags.length + r.letterFlags.length + r.labelFlags.length, 0);
      console.log(`audit-text-layout ${label}: states=${screensRows.length + wsRows.length} flags=${totalFlags}`);
    }
  }
} finally {
  server.stop(true);
}

// Deliberately broken fixture: detector MUST flag it (a detector that cannot fail is banned).
const BROKEN_HTML = `<!doctype html><html><head><style>
body{margin:40px;font:16px sans-serif}
.squeeze{width:180px;display:flex;gap:0}
.fixed{flex:0 0 165px;background:#eee}
.broken{flex:1 1 auto;min-width:0;width:10px;overflow-wrap:anywhere}
.fa[dir=rtl]{letter-spacing:3px}
</style></head><body>
<p class=fa dir=rtl lang=fa style="letter-spacing:3px" id=broken-fa>سلام دنیا این متن آزمایشی است</p>
<div class=squeeze><span class=fixed>takes space</span><p class=broken id=broken>hello world this sentence is stacked one letter per line</p></div>
</body></html>`;
const fixtureServer = Bun.serve({ port: 0, fetch: () => new Response(BROKEN_HTML, { headers: { "content-type": "text/html" } }) });
let fixtureFlags: any = null;
try {
  const res = await capture(`http://127.0.0.1:${fixtureServer.port}/`, "docs/screenshots/stage75-broken-fixture.png", 900, 500, {
    waitMs: 120,
    steps: [{ type: "evaluate", expression: `${DETECT}("broken-fixture")` }],
  });
  fixtureFlags = JSON.parse(String(res.evaluations[0] ?? "{}"));
  const found = (fixtureFlags.flags?.length ?? 0) + (fixtureFlags.policyFlags?.length ?? 0) + (fixtureFlags.letterFlags?.length ?? 0);
  if (found < 2) failures.push(`broken fixture was not flagged enough (flags=${found}); detector cannot fail?`);
  console.log(`audit-text-layout broken fixture: stacked=${fixtureFlags.flags?.length ?? 0} policy=${fixtureFlags.policyFlags?.length ?? 0} letterSpacing=${fixtureFlags.letterFlags?.length ?? 0}`);
} finally {
  fixtureServer.stop(true);
}

const report = {
  stage: 75,
  generatedAt: new Date().toISOString(),
  detector: "docs/123 §3 geometry + word-line + computed-style policy + Persian letter-spacing + Blockly label width",
  viewports: VIEWPORTS,
  totalStates: rows.length,
  totalFlags: rows.reduce((n, r) => n + r.flags.length + r.policyFlags.length + r.letterFlags.length + r.labelFlags.length, 0),
  rows,
  brokenFixture: fixtureFlags,
  passed: failures.length === 0,
};
writeFileSync(OUT, JSON.stringify(report, null, 2) + "\n");
console.log("Wrote", OUT);
if (failures.length) {
  console.error("Stage 75 text-layout audit failures:");
  for (const f of failures.slice(0, 40)) console.error(" - " + f);
  process.exit(1);
}
console.log(`Stage 75 text-layout audit passed (${rows.length} states, 0 flags; broken fixture flagged).`);
