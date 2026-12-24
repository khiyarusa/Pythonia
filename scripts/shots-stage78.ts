#!/usr/bin/env bun
// Stage 78 browser evidence: beginner clarity in the v7 shell.
// Clutter per screen (EN/FA desktop+phone, vs stage 70 baseline), first-success
// golden path click budget <=8, skippable guide, tips not covering blocks,
// rail click-through, problems rail badge + one-click fix, physical right rail
// in both EN and FA, empty-state next action, screenshots.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { summarizeClutter, withinClickBudget, type ClutterControl } from "../packages/core/src/clarity";

const ROOT = join(import.meta.dir, "..");
const OUT = join(ROOT, "docs/perf/v7-clarity-evidence.json");
mkdirSync(join(ROOT, "docs/screenshots"), { recursive: true });
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });
const port = 4983;
const server = startServer(port);
const base = `http://127.0.0.1:${port}`;
const failures: string[] = [];

function readJson(rel: string, fallback: any = null) {
  try { return JSON.parse(readFileSync(join(ROOT, rel), "utf8")); } catch { return fallback; }
}
const stage70 = readJson("docs/perf/v7-stage70-audit.json", { rows: [] });
const v6base = readJson("docs/perf/v6-baseline.json", { pages: {} });
function baselineFor(screen: string, vpLabel: string, lang: string): number | null {
  if (screen === "workspace") {
    const key = vpLabel === "desktop" ? `1366x768-${lang}` : `390x844-${lang}`;
    const row = (stage70.rows || []).find((r: any) => r.label === key && r.state === "panels-closed");
    return row ? row.visibleInteractive : null;
  }
  const key = `${screen}-${vpLabel === "phone" ? "mobile" : "desktop"}-${lang}`;
  const p = v6base?.pages?.[key];
  return p ? p.visibleInteractive : null;
}

const MEASURE = `(() => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) return false;
    if (el.closest(".sr-only, [aria-hidden=true]")) return false;
    return true;
  };
  const nameOf = (el) => String(
    el.getAttribute("aria-label") ||
    el.getAttribute("title") ||
    (el.innerText || "").trim() ||
    el.getAttribute("placeholder") ||
    el.labels?.[0]?.innerText?.trim() || ""
  ).trim();
  const sel = "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab]";
  const controls = [...document.querySelectorAll(sel)].filter(visible);
  const rows = controls.map((el) => ({
    id: el.getAttribute("data-testid") || el.getAttribute("id") || "",
    kind: el.closest("[data-testid=v7-rail]") ? "rail" : el.closest("[data-testid=v7-topbar]") ? "topbar" : "other",
    visible: true,
    hasAccessibleName: !!nameOf(el),
    primary: el.matches(".btn.primary, .primary-choice"),
    choice: el.matches(".choice-card"),
  }));
  const railEl = document.querySelector("[data-testid=v7-rail]");
  const rr = railEl ? railEl.getBoundingClientRect() : null;
  const topEl = document.querySelector("[data-testid=v7-topbar]");
  const topControls = topEl ? [...topEl.querySelectorAll(sel)].filter(visible).length : 0;
  const panelEl = document.querySelector(".v7-float-panel");
  const pr = panelEl ? panelEl.getBoundingClientRect() : null;
  const pcs = panelEl ? getComputedStyle(panelEl) : null;
  const emptyEl = document.querySelector("[data-testid=projects-empty]");
  const emptyText = (emptyEl?.innerText || "").trim();
  const emptyVisible = !!emptyEl && visible(emptyEl);
  return JSON.stringify({
    rows,
    choiceCards: controls.filter((el) => el.matches(".choice-card")).length,
    topbarControls: topControls,
    rail: rr ? {
      width: Number(rr.width.toFixed(1)),
      right: Number(rr.right.toFixed(1)),
      left: Number(rr.left.toFixed(1)),
      physicalRight: Math.abs(rr.right - innerWidth) <= 2,
    } : null,
    panel: pr && pcs ? {
      width: Number(pr.width.toFixed(1)),
      paddingInline: Number((parseFloat(pcs.paddingLeft) || 0) + (parseFloat(pcs.paddingRight) || 0)).toFixed(1),
      roomy: pr.width >= 280 && (parseFloat(pcs.paddingLeft) || 0) >= 10,
    } : null,
    empty: { visible: emptyVisible, hasText: emptyText.length >= 8, hasAction: !!document.querySelector("[data-testid=start-building]") },
    dir: document.documentElement.dir,
    screenTestId: document.querySelector("[data-testid$=-screen], [data-testid$=-view], [data-testid=workspace]")?.getAttribute("data-testid") || null,
    overflowX: document.documentElement.scrollWidth > innerWidth + 1,
  });
})()`;

const SCRIPTS = [
  { screen: "home", query: "" },
  { screen: "templates", query: "view=templates" },
  { screen: "learn", query: "view=learn" },
  { screen: "gallery", query: "view=gallery" },
  { screen: "settings", query: "view=settings" },
];

const WORKSPACE_SETUP = (name: string) => `(async () => {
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
  await wait(850);
  return JSON.stringify({ ok: true });
})()`;

function goldenFlow(lang: string, vpLabel: string) {
  return `(async () => {
    let clicks = 0;
    document.addEventListener('click', (e) => { if (e.target?.closest?.('button, summary, a[href]')) clicks++; }, true);
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 22000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    const fails = [];
    if (!await waitUntil(() => !!document.querySelector('[data-testid=home-screen]'))) return JSON.stringify({ ok: false, fails: ['home missing'], clicks });
    if (!document.querySelector('[data-testid=projects-empty]')) fails.push('empty state missing');
    else {
      const emptyText = (document.querySelector('[data-testid=projects-empty]')?.innerText || '').trim();
      if (emptyText.length < 8) fails.push('empty state text missing');
      if (${JSON.stringify(lang)} === 'fa' && !/[\\u0600-\\u06FF]/.test(emptyText)) fails.push('empty state not Persian');
    }
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 8000)) return JSON.stringify({ ok: false, fails: ['wizard missing'], clicks });
    setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(lang === "fa" ? "اولین برنامهٔ من" : "My first app")}); await wait(80);
    click('[data-testid=starter-blank]'); await wait(70);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace] [data-testid=blockly-container] svg'), 24000)) return JSON.stringify({ ok: false, fails: ['workspace missing'], clicks });
    await wait(550);
    if (document.querySelector('[data-testid=tips-panel]')) fails.push('tips panel auto-opened');
    if (!document.querySelector('[data-testid=tips-dot]')) fails.push('tips dot missing');
    click('[data-testid=rail-tips]'); await wait(260);
    if (!document.querySelector('[data-testid=tips-panel]')) fails.push('tips panel missing');
    const tipCount = document.querySelectorAll('.tip-card').length;
    const actionCount = document.querySelectorAll('[data-testid^=tip-action-]').length;
    if (tipCount > 3) fails.push('tips > 3: ' + tipCount);
    if (actionCount > 3) fails.push('tip actions > 3: ' + actionCount);
    const panel = document.querySelector('[data-testid=tips-panel]');
    const pr = panel ? panel.getBoundingClientRect() : null;
    const pcs = panel ? getComputedStyle(panel) : null;
    const panelRoomy = !!pr && pr.width >= 280 && (parseFloat(pcs?.paddingLeft || '0') >= 10);
    if (!panelRoomy) fails.push('tips panel not roomy');
    const beforeBlocks = window.__pythoniaWorkspace?.getAllBlocks(false).length ?? -1;
    const addBtn = document.querySelector('[data-testid=tip-action-add-first-block]');
    if (!addBtn) fails.push('add-first-block action missing');
    else addBtn.click();
    if (!await waitUntil(() => (window.__pythoniaWorkspace?.getAllBlocks(false).length ?? 0) > beforeBlocks, 5000)) fails.push('first block not added');
    await wait(320);
    const afterBlocks = window.__pythoniaWorkspace?.getAllBlocks(false).length ?? -1;
    const rectsIntersect = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const tipRects = [...document.querySelectorAll('.tip-card')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1);
    const blockRects = [...document.querySelectorAll('.blocklyBlockCanvas .blocklyDraggable')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1);
    const tipOverlap = tipRects.some((tr) => blockRects.some((br) => rectsIntersect(tr, br)));
    if (tipOverlap) fails.push('tip card covers a block');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=tip-action-run]'), 5000)) fails.push('run tip action missing');
    else document.querySelector('[data-testid=tip-action-run]').click();
    if (!await waitUntil(() => {
      const s = document.querySelector('[data-testid=runner-status]')?.getAttribute('data-status');
      return s === 'exited' || s === 'failed';
    }, 15000)) fails.push('run from tips did not finish');
    const status = document.querySelector('[data-testid=runner-status]')?.getAttribute('data-status');
    const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
    if (status !== 'exited') fails.push('run status ' + status);
    if (!out.includes('Hello')) fails.push('output missing Hello: ' + out.slice(0, 60));
    if (!(clicks >= 0 && clicks <= 8)) fails.push('clicks over budget: ' + clicks);
    return JSON.stringify({
      ok: fails.length === 0,
      fails,
      clicks,
      tipCount,
      actionCount,
      beforeBlocks,
      afterBlocks,
      status,
      out: out.trim().slice(0, 60),
      tipOverlap,
      panelRoomy,
      panelWidth: pr ? Number(pr.width.toFixed(1)) : 0,
      emptyState: !!document.querySelector('[data-testid=home-screen]') ? true : false,
      vpLabel: ${JSON.stringify(vpLabel)},
      lang: ${JSON.stringify(lang)},
    });
  })()`;
}

function guideSkipFlow(lang: string) {
  return `(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const waitUntil = async (fn, ms = 22000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    const fails = [];
    if (!await waitUntil(() => !!document.querySelector('[data-testid=start-building]'))) return JSON.stringify({ ok: false, fails: ['home missing'] });
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'), 8000)) return JSON.stringify({ ok: false, fails: ['wizard missing'] });
    setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(lang === "fa" ? "ردکردن راهنما" : "Skip Guide")}); await wait(70);
    click('[data-testid=starter-hello]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(200);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace] [data-testid=blockly-container] svg'), 22000)) return JSON.stringify({ ok: false, fails: ['workspace missing'] });
    if (!await waitUntil(() => !!document.querySelector('[data-testid=guided-path]'), 8000)) return JSON.stringify({ ok: false, fails: ['guided path missing'] });
    const skip = document.querySelector('[data-testid=guided-skip]');
    if (!skip) fails.push('guided skip missing');
    else skip.click();
    await wait(280);
    if (document.querySelector('[data-testid=guided-path]')) fails.push('guided path still shown after skip');
    const blocks = window.__pythoniaWorkspace?.getAllBlocks(false).length ?? 0;
    if (blocks < 1) fails.push('blocks gone after skip');
    return JSON.stringify({ ok: fails.length === 0, fails, blocks, lang: ${JSON.stringify(lang)} });
  })()`;
}

const CLICK_THROUGH = `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = async (name, fn) => { try { const ok = await fn(); results.push({ name, ok: !!ok }); } catch (e) { results.push({ name, ok: false, error: String(e) }); } };
  await check('more-menu', async () => {
    const open = document.querySelector('[data-testid=more-tools-toggle]');
    open.click(); await wait(120);
    const opened = open.closest('details')?.open === true;
    open.click(); await wait(80);
    return opened && open.closest('details')?.open === false;
  });
  await check('topbar-search', async () => {
    document.querySelector('[data-testid=topbar-search]').click(); await wait(180);
    return document.activeElement?.getAttribute('data-testid') === 'block-search';
  });
  for (const [id, host] of [['tips', '[data-testid=tips-panel]'], ['files', '[data-drawer-panel=files]'], ['code', '[data-drawer-panel=code]'], ['console', '[data-drawer-panel=console]'], ['learn', '[data-testid=learn-panel]']]) {
    await check('rail-' + id, async () => {
      const btn = document.querySelector('[data-testid=rail-' + id + ']');
      if (!btn) return false;
      btn.click(); await wait(200);
      const el = document.querySelector(host);
      const opened = !!el && (el.getAttribute('data-open') === '1' || !el.hasAttribute('data-open'));
      const visible = !!el && el.getBoundingClientRect().width > 100 && getComputedStyle(el).display !== 'none';
      btn.click(); await wait(160);
      const closed = !el || el.getAttribute('data-open') === '0' || !el.getBoundingClientRect().width;
      return opened && visible && closed;
    });
  }
  await check('rail-settings', async () => {
    document.querySelector('[data-testid=rail-settings]').click(); await wait(450);
    return !!document.querySelector('.settings-grid') && !document.querySelector('[data-testid=workspace]');
  });
  return JSON.stringify({ results, allOk: results.every((r) => r.ok) });
})()`;

const HOME_CLICK = `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const more = document.querySelector('[data-testid=home-more-toggle]');
  more.click(); await wait(120);
  const moreOpen = more.closest('details')?.open === true;
  more.click(); await wait(80);
  document.querySelector('[data-testid=home-learn]').click(); await wait(280);
  const learn = !!document.querySelector('[data-testid=learn-view]');
  return JSON.stringify({ moreOpen, learn, allOk: moreOpen && learn });
})()`;

const PROBLEMS_SEED = (lang: string) => `(async () => {
  const now = new Date().toISOString();
  const id = 'clarity-problems';
  const ir = {
    schemaVersion: 1, id, name: ${JSON.stringify(lang === "fa" ? "آزمایش خطا" : "Problems Lab")},
    tree: [
      { id: 'f1', kind: 'file', name: 'main', body: [{ id: 'i1', kind: 'import', names: [{ module: 'helper' }] }] },
      { id: 'f2', kind: 'file', name: 'helper', body: [{ id: 'i2', kind: 'import', names: [{ module: 'main' }] }] },
    ],
    settings: { pythonVersion: '3.12' }, createdAt: now, updatedAt: now,
  };
  localStorage.setItem('pythonia.projects', JSON.stringify([{ id, name: ir.name, starter: 'blank', createdAt: now, updatedAt: now }]));
  localStorage.setItem('pythonia.ir.' + id, JSON.stringify(ir));
  return 'seeded';
})()`;

const PROBLEMS_FLOW = `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 20000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  const fails = [];
  if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace] [data-testid=blockly-container] svg'))) return JSON.stringify({ ok: false, fails: ['workspace missing'] });
  await wait(750);
  const badge = document.querySelector('[data-testid=problems-badge]');
  if (!badge) fails.push('problems rail badge missing');
  const rail = document.querySelector('[data-testid=rail-problems]');
  // Close any auto-opened panel, then prove the rail icon reopens it.
  if (document.querySelector('[data-testid=problems-panel]')) { rail.click(); await wait(180); }
  rail.click(); await wait(240);
  const opened = !!document.querySelector('[data-testid=problems-panel]');
  if (!opened) fails.push('problems panel not reachable from rail');
  const diag = document.querySelector('[data-testid=diagnostic-circular-import]');
  if (!diag) fails.push('circular diagnostic missing');
  const fix = document.querySelector('[data-testid=apply-fix]');
  if (!fix) fails.push('one-click fix missing');
  if (fix) fix.click();
  await wait(900);
  const fixed = !document.querySelector('[data-testid=diagnostic-circular-import]') && (!document.querySelector('[data-testid=problems-panel]') || !!document.querySelector('[data-testid=problems-empty]'));
  if (!fixed) fails.push('fix did not clear diagnostic');
  const proj = JSON.parse(localStorage.getItem('pythonia.projects') || '[]')[0];
  let cleaned = false;
  try {
    const saved = JSON.parse(localStorage.getItem('pythonia.ir.' + proj.id) || '{}');
    const main = saved.tree?.find((n) => n.kind === 'file' && n.name === 'main');
    cleaned = !!main && !main.body.some((s) => s.kind === 'import');
  } catch {}
  if (!cleaned) fails.push('fixed IR not saved');
  return JSON.stringify({ ok: fails.length === 0, fails, badge: !!badge, opened, diag: !!diag, fixed, cleaned });
})()`;

const evidence: any = {
  stage: 78,
  generatedAt: new Date().toISOString(),
  baselineSource: "workspace: docs/perf/v7-stage70-audit.json; other screens: docs/perf/v6-baseline.json",
  screens: [] as any[],
  golden: [] as any[],
  guideSkip: [] as any[],
  clickThrough: [] as any[],
  homeClickThrough: [] as any[],
  problems: [] as any[],
  rail: null as any,
  spacious: [] as any[],
};

try {
  // 1) Clutter measurement + screenshots for every beginner screen.
  for (const lang of ["en", "fa"]) {
    for (const vp of [{ label: "desktop", width: 1366, height: 768 }, { label: "phone", width: 390, height: 844 }]) {
      for (const s of SCRIPTS) {
        const label = `${s.screen}-${vp.label}-${lang}`;
        const url = `${base}/?skipTour=1&guided=0${s.query ? `&${s.query}` : ""}&lang=${lang}`;
        const res = await capture(url, `docs/screenshots/stage78-${label}.png`, vp.width, vp.height, {
          waitMs: 500,
          steps: [{ type: "evaluate", expression: MEASURE }],
        });
        if (res.errors.length) failures.push(`${label}: page errors ${res.errors.join("; ")}`);
        const m = JSON.parse(String(res.evaluations[0] ?? "{}"));
        const sum = summarizeClutter(m.rows as ClutterControl[], { maxPrimary: 1, maxChoices: 3 });
        const baseCount = baselineFor(s.screen, vp.label, lang);
        const row = {
          label, screen: s.screen, viewport: `${vp.width}x${vp.height}`, lang,
          ...sum,
          visibleInteractive: sum.visibleInteractive,
          choiceCards: m.choiceCards,
          topbarControls: m.topbarControls,
          empty: m.empty,
          dir: m.dir,
          screenTestId: m.screenTestId,
          overflowX: m.overflowX,
          baseline: baseCount,
          deltaVsBaseline: baseCount === null ? null : sum.visibleInteractive - baseCount,
          screenshot: `docs/screenshots/stage78-${label}.png`,
        };
        evidence.screens.push(row);
        if (sum.issues.length) failures.push(`${label}: ${sum.issues.join("; ")}`);
        if (m.overflowX) failures.push(`${label}: horizontal overflow`);
        if (baseCount !== null && sum.visibleInteractive > baseCount) failures.push(`${label}: interactive ${sum.visibleInteractive} > baseline ${baseCount}`);
        if (s.screen === "home" && (!m.empty?.visible || !m.empty?.hasText || !m.empty?.hasAction)) failures.push(`${label}: empty state/next action missing`);
        console.log(`stage78 ${label}: interactive=${sum.visibleInteractive} base=${baseCount} primary=${sum.primaryActions} choices=${m.choiceCards} topbar=${m.topbarControls} unlabeled=${sum.unlabeled}`);
      }
      // Workspace screen (default editing state) measured after creating a project.
      {
        const label = `workspace-${vp.label}-${lang}`;
        const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage78-${label}.png`, vp.width, vp.height, {
          waitMs: 500,
          steps: [
            { type: "evaluate", expression: WORKSPACE_SETUP(lang === "fa" ? "پروژهٔ روشن آزمایشی" : "Clarity Workspace") },
            { type: "wait", ms: 250 },
            { type: "evaluate", expression: MEASURE },
          ],
        });
        if (res.errors.length) failures.push(`${label}: page errors ${res.errors.join("; ")}`);
        const setup = JSON.parse(String(res.evaluations[0] ?? "{}"));
        if (!setup.ok) failures.push(`${label}: setup failed ${setup.reason}`);
        const m = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
        const sum = summarizeClutter(m.rows as ClutterControl[], { maxPrimary: 1, maxChoices: 3 });
        const baseCount = baselineFor("workspace", vp.label, lang);
        const row = {
          label, screen: "workspace", viewport: `${vp.width}x${vp.height}`, lang,
          ...sum,
          visibleInteractive: sum.visibleInteractive,
          choiceCards: m.choiceCards,
          topbarControls: m.topbarControls,
          rail: m.rail,
          dir: m.dir,
          screenTestId: m.screenTestId,
          overflowX: m.overflowX,
          baseline: baseCount,
          deltaVsBaseline: baseCount === null ? null : sum.visibleInteractive - baseCount,
          screenshot: `docs/screenshots/stage78-${label}.png`,
        };
        evidence.screens.push(row);
        if (sum.issues.length) failures.push(`${label}: ${sum.issues.join("; ")}`);
        if (m.overflowX) failures.push(`${label}: horizontal overflow`);
        if (baseCount !== null && sum.visibleInteractive > baseCount) failures.push(`${label}: interactive ${sum.visibleInteractive} > baseline ${baseCount}`);
        if (m.topbarControls > 7) failures.push(`${label}: topbar controls ${m.topbarControls} > 7`);
        if (!m.rail || m.rail.width > 56 && vp.label === "desktop") failures.push(`${label}: desktop rail not slim`);
        if (vp.label === 'desktop' && !m.rail?.physicalRight) failures.push(`${label}: rail not on physical right (${JSON.stringify(m.rail)})`);
        console.log(`stage78 ${label}: interactive=${sum.visibleInteractive} base=${baseCount} primary=${sum.primaryActions} topbar=${m.topbarControls} railRight=${m.rail?.physicalRight} railW=${m.rail?.width}`);
      }
    }
  }

  // Rail evidence EN + FA physical right (docs/120 §14).
  const wsEn = evidence.screens.find((r: any) => r.label === "workspace-desktop-en");
  const wsFa = evidence.screens.find((r: any) => r.label === "workspace-desktop-fa");
  evidence.rail = {
    choice: "physical right edge in both LTR and RTL (owner request; documented in DECISIONS.md)",
    enPhysicalRight: !!wsEn?.rail?.physicalRight,
    faPhysicalRight: !!wsFa?.rail?.physicalRight,
    physicalRight: !!wsEn?.rail?.physicalRight && !!wsFa?.rail?.physicalRight,
    enWidth: wsEn?.rail?.width ?? null,
    faWidth: wsFa?.rail?.width ?? null,
  };
  if (!evidence.rail.physicalRight) failures.push("right rail is not physically right in EN+FA");

  // 2) Golden path desktop+phone EN/FA: click budget <=8, tips not covering blocks.
  for (const lang of ["en", "fa"]) {
    for (const vp of [{ label: "desktop", width: 1366, height: 768 }, { label: "phone", width: 390, height: 844 }]) {
      const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage78-golden-${vp.label}-${lang}.png`, vp.width, vp.height, {
        waitMs: 350,
        steps: [
          { type: "waitFor", selector: "[data-testid=start-building]", timeoutMs: 12000 },
          { type: "evaluate", expression: goldenFlow(lang, vp.label) },
        ],
      });
      if (res.errors.length) failures.push(`golden ${vp.label}-${lang}: page errors ${res.errors.join("; ")}`);
      const r = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
      evidence.golden.push({ label: `${vp.label}-${lang}`, ...r, screenshot: `docs/screenshots/stage78-golden-${vp.label}-${lang}.png` });
      if (!r.ok) failures.push(`golden ${vp.label}-${lang}: ${(r.fails || []).join("; ")}`);
      if (!withinClickBudget(r.clicks)) failures.push(`golden ${vp.label}-${lang}: clicks ${r.clicks} > 8`);
      if (r.panelWidth) evidence.spacious.push({ label: `tips-${vp.label}-${lang}`, panelWidth: r.panelWidth, roomy: !!r.panelRoomy });
      console.log(`stage78 golden ${vp.label}-${lang}: ok=${r.ok} clicks=${r.clicks} tips=${r.tipCount} actions=${r.actionCount} overlap=${r.tipOverlap} status=${r.status}`);
    }
  }

  // 3) Guide skippable desktop+phone EN/FA.
  for (const lang of ["en", "fa"]) {
    for (const vp of [{ label: "desktop", width: 1366, height: 768 }, { label: "phone", width: 390, height: 844 }]) {
      const res = await capture(`${base}/?skipTour=1&guided=1&lang=${lang}`, `docs/screenshots/stage78-guide-skip-${vp.label}-${lang}.png`, vp.width, vp.height, {
        waitMs: 350,
        steps: [
          { type: "waitFor", selector: "[data-testid=start-building]", timeoutMs: 12000 },
          { type: "evaluate", expression: guideSkipFlow(lang) },
        ],
      });
      if (res.errors.length) failures.push(`guide-skip ${vp.label}-${lang}: page errors ${res.errors.join("; ")}`);
      const r = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
      evidence.guideSkip.push({ label: `${vp.label}-${lang}`, ...r });
      if (!r.ok) failures.push(`guide-skip ${vp.label}-${lang}: ${(r.fails || []).join("; ")}`);
      console.log(`stage78 guide-skip ${vp.label}-${lang}: ok=${r.ok} blocks=${r.blocks}`);
    }
  }

  // 4) No dead controls: home and workspace primary/rail click-through EN/FA.
  for (const lang of ["en", "fa"]) {
    {
      const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage78-home-click-${lang}.png`, 1366, 768, {
        waitMs: 350,
        steps: [
          { type: "waitFor", selector: "[data-testid=start-building]", timeoutMs: 12000 },
          { type: "evaluate", expression: HOME_CLICK },
        ],
      });
      if (res.errors.length) failures.push(`home-click ${lang}: page errors ${res.errors.join("; ")}`);
      const r = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
      evidence.homeClickThrough.push({ label: lang, ...r });
      if (!r.allOk) failures.push(`home-click ${lang}: dead or broken control`);
      console.log(`stage78 home-click ${lang}: ok=${r.allOk}`);
    }
    {
      const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage78-workspace-click-${lang}.png`, 1366, 768, {
        waitMs: 350,
        steps: [
          { type: "evaluate", expression: WORKSPACE_SETUP(lang === "fa" ? "آزمایش دکمه‌ها" : "Click Lab") },
          { type: "wait", ms: 250 },
          { type: "evaluate", expression: CLICK_THROUGH },
        ],
      });
      if (res.errors.length) failures.push(`click-through ${lang}: page errors ${res.errors.join("; ")}`);
      const r = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
      evidence.clickThrough.push({ label: lang, ...r });
      if (!r.allOk) failures.push(`click-through ${lang}: ${JSON.stringify(r.results.filter((x: any) => !x.ok))}`);
      console.log(`stage78 click-through ${lang}: ok=${r.allOk} checks=${r.results.length}`);
    }
  }

  // 5) Problems rail badge reachable + one-click fix clears the error (EN/FA).
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage78-problems-${lang}.png`, 1366, 768, {
      waitMs: 350,
      steps: [
        { type: "evaluate", expression: PROBLEMS_SEED(lang) },
        { type: "navigate", url: `${base}/?skipTour=1&guided=0&lang=${lang}` },
        { type: "waitFor", selector: "[data-testid=home-continue]", timeoutMs: 12000 },
        { type: "click", selector: "[data-testid=home-continue]" },
        { type: "waitFor", selector: "[data-testid=workspace] [data-testid=blockly-container] svg", timeoutMs: 22000 },
        { type: "evaluate", expression: PROBLEMS_FLOW },
      ],
    });
    if (res.errors.length) failures.push(`problems ${lang}: page errors ${res.errors.join("; ")}`);
    const r = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
    evidence.problems.push({ label: lang, ...r });
    console.log(`stage78 problems ${lang}: ok=${r.ok} badge=${r.badge} opened=${r.opened} fixed=${r.fixed}`);
  }
  if (evidence.problems.length < 2 || evidence.problems.some((p: any) => !p.ok)) failures.push("problems panel/fix flow failed");
} finally {
  server.stop(true);
}

writeFileSync(OUT, JSON.stringify(evidence, null, 2) + "\n");
console.log("Wrote", OUT);
if (failures.length) {
  console.error("Stage 78 failures:", failures);
  process.exit(1);
}
console.log("Stage 78 clarity passed (clutter <= stage 70 baseline, <=1 primary/view, 0 unlabeled, golden path <=8 clicks EN/FA desktop+phone, tips don't cover blocks, guide skippable, rail click-through, problems rail fix, physical right rail EN+FA).");
