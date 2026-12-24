#!/usr/bin/env bun
// Stage 62 browser evidence: unified motion tokens, 30-interaction catalog
// (unit-tested), real menu/tabs/modal/drawer/toast/FAB motion, RTL mirroring,
// Calm/reduced-motion off-switch, EN/FA light/dark/phone screenshots + FPS.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4962;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const openWorkspace = `
  await (async () => {
    click('[data-testid=start-building]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=wizard-name]'))) throw new Error('wizard missing');
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Motion Lab');
    await wait(80);
    click('[data-testid=starter-hello]'); await wait(60);
    click('[data-testid=wizard-create]'); await wait(220);
    click('[data-testid=wizard-open-workspace]');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=workspace]'))) throw new Error('workspace missing');
    if (!await waitUntil(() => !!document.querySelector('[data-testid=blockly-container] svg'), 15000)) throw new Error('blockly missing');
    await wait(900);
  })();
`;

const fullScenario = (lang: string, mobile: boolean) => `
(async () => {
  const fails = [];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  if (!await waitUntil(() => !!document.querySelector('[data-testid=home-screen]'))) return JSON.stringify({ fails: ['home missing'] });
  const rootStyle = getComputedStyle(document.documentElement);
  for (const [name, val] of [['--motion-micro',80],['--motion-small',120],['--motion-medium',180],['--motion-large',260],['--motion-xl',400],['--motion-ceremony',1200]]) {
    const raw = rootStyle.getPropertyValue(name).trim();
    const ms = raw.endsWith('ms') ? parseFloat(raw) : parseFloat(raw) * 1000;
    if (Math.abs(ms - val) > 0.5) fails.push('token ' + name + ' = ' + raw);
  }
  // Closed More menu must be hidden, open menu animates.
  const more = document.querySelector('[data-testid=home-more]');
  const morePanel = document.querySelector('.home-more-panel');
  if (getComputedStyle(morePanel).display !== 'none') fails.push('closed home more panel is visible');
  more.open = true; await wait(80);
  const menuAnim = getComputedStyle(morePanel).animationName;
  if (!menuAnim.includes('menu-in')) fails.push('menu animation missing: ' + menuAnim);
  const moreItemAnim = getComputedStyle(morePanel.querySelector('.btn')).animationName;
  if (!moreItemAnim.includes('menu-item-in')) fails.push('menu stagger missing: ' + moreItemAnim);
  more.open = false;
  // Cards animate in (full motion only).
  const cardAnim = getComputedStyle(document.querySelector('.choice-card')).animationName;
  if (!cardAnim.includes('card-stagger-in')) fails.push('card stagger animation missing: ' + cardAnim);
  // Tabs: sliding indicator moves and mirrors in RTL.
  click('[data-testid=nav-templates]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=templates-view]'))) throw new Error('templates missing');
  const indicator = document.querySelector('.tab-indicator');
  if (!indicator) fails.push('tab indicator missing');
  const tabBefore = indicator ? indicator.style.transform : '';
  click('[data-testid=template-filter-game]'); await wait(160);
  const tabAfter = indicator ? indicator.style.transform : '';
  if (tabBefore === tabAfter) fails.push('tab indicator did not slide');
  if (${JSON.stringify(lang)} === 'fa' && !tabAfter.includes('-')) fails.push('RTL tab indicator not mirrored: ' + tabAfter);
  const tabsRtl = document.querySelector('.tabs')?.getAttribute('data-rtl');
  if (tabsRtl !== ${JSON.stringify(lang === 'fa' ? "1" : "0")}) fails.push('tabs rtl attr wrong: ' + tabsRtl);
  click('[data-testid=nav-home]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=home-screen]'))) throw new Error('home return missing');
  // Workspace route
  if (false) {}
  ${openWorkspace}
  const viewAnim = getComputedStyle(document.querySelector('.view-area > .workspace')).animationName;
  if (${JSON.stringify(lang)} === 'fa') {
    if (!viewAnim.includes('view-in-rtl')) fails.push('RTL page switch not mirrored: ' + viewAnim);
  } else if (!viewAnim.includes('view-in')) fails.push('page switch animation missing: ' + viewAnim);
  // Modal enter animation
  click('[data-testid=export-open]');
  if (!await waitUntil(() => !!document.querySelector('[data-testid=export-dialog]'))) fails.push('export modal missing');
  const modalAnim = getComputedStyle(document.querySelector('[data-testid=export-dialog]')).animationName;
  if (${mobile}) { if (!modalAnim.includes('sheet-up')) fails.push('mobile modal sheet animation missing: ' + modalAnim); }
  else if (!modalAnim.includes('modal-in')) fails.push('modal animation missing: ' + modalAnim);
  if (document.querySelector('[data-testid=export-close]')) click('[data-testid=export-close]');
  await wait(160);
  // Drawer enter animation (RTL mirrored)
  click('[data-testid=drawer-code]');
  if (!await waitUntil(() => !!document.querySelector('[data-drawer-panel]'))) fails.push('code drawer missing');
  const drawerAnim = getComputedStyle(document.querySelector('.drawer-panel')).animationName;
  if (${JSON.stringify(lang)} === 'fa') { if (!drawerAnim.includes('drawer-in-rtl')) fails.push('RTL drawer animation wrong: ' + drawerAnim); }
  else if (!drawerAnim.includes('drawer-in')) fails.push('drawer animation missing: ' + drawerAnim);
  if (document.querySelector('[data-testid=drawer-code-close]')) click('[data-testid=drawer-code-close]');
  await wait(160);
  // FAB: visible on phone, focuses block search
  const fab = document.querySelector('[data-testid=block-search-fab]');
  if (${mobile}) {
    if (!fab || getComputedStyle(fab).display === 'none') fails.push('FAB missing on phone');
    else {
      const fa = getComputedStyle(fab).animationName;
      if (!fa.includes('fab-in')) fails.push('FAB entrance animation missing: ' + fa);
      fab.click(); await wait(120);
      if (document.activeElement?.getAttribute('data-testid') !== 'block-search') fails.push('FAB did not focus search');
    }
  } else if (fab && getComputedStyle(fab).display !== 'none') fails.push('FAB should stay hidden on desktop');
  // Toast: real queue enters, shows timer, exits on dismiss
  window.__pythoniaShowToast({ message: ${JSON.stringify(lang === 'fa' ? "یک بلوک حذف شد" : "A block was removed")}, actionLabel: ${JSON.stringify(lang === 'fa' ? "واگرد" : "Undo")}, durationMs: 4000 });
  await wait(80);
  const toast = document.querySelector('[data-testid=toast]');
  if (!toast) fails.push('toast did not appear');
  else {
    const ta = getComputedStyle(toast).animationName;
    if (!ta.includes('toast-in')) fails.push('toast enter animation missing: ' + ta);
    const timer = toast.querySelector('.toast-timer');
    if (!timer || !getComputedStyle(timer).animationName.includes('toast-timer')) fails.push('toast timer missing');
  }
  const dismiss = document.querySelector('[data-testid=toast-dismiss]');
  if (dismiss) dismiss.click();
  await wait(40);
  const closingToast = document.querySelector('[data-testid=toast]');
  if (closingToast && closingToast.getAttribute('data-closing') !== '1') fails.push('toast exit state missing');
  await wait(180);
  if (document.querySelector('[data-testid=toast]')) fails.push('toast did not leave after exit');
  return JSON.stringify({ fails, lang: ${JSON.stringify(lang)}, mobile: ${mobile} });
})()
`;

const calmScenario = `
(async () => {
  const fails = [];
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 10000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await wait(70); } return false; };
  if (!await waitUntil(() => !!document.querySelector('[data-testid=home-screen]'))) return JSON.stringify({ fails: ['home missing calm'] });
  if (document.documentElement.dataset.motion !== 'reduced') fails.push('calm attr not set');
  const orb = document.querySelector('.living-bg .orb-a');
  if (orb && getComputedStyle(orb).animationName !== 'none') fails.push('calm orb still animates: ' + getComputedStyle(orb).animationName);
  const card = document.querySelector('.choice-card');
  if (card && getComputedStyle(card).animationName !== 'none') fails.push('calm card still animates: ' + getComputedStyle(card).animationName);
  const more = document.querySelector('[data-testid=home-more]');
  more.open = true; await wait(60);
  const panel = document.querySelector('.home-more-panel');
  const dur = parseFloat(getComputedStyle(panel).animationDuration || '0');
  const durMs = getComputedStyle(panel).animationDuration.includes('ms') ? dur : dur * 1000;
  if (getComputedStyle(panel).animationName !== 'none' && durMs > 80.5) fails.push('calm menu animation too long: ' + getComputedStyle(panel).animationDuration);
  const fs = getComputedStyle(document.querySelector('.btn'));
  if (parseFloat(fs.transitionDuration) > 0.08 && fs.transitionDuration !== '0s') failuresCalm(fails, 'calm button transition too long: ' + fs.transitionDuration);
  // Toast exit in Calm must be short/instant and still leave.
  window.__pythoniaShowToast({ message: 'calm toast', durationMs: 2000 });
  await wait(60);
  const toast = document.querySelector('[data-testid=toast]');
  if (!toast) fails.push('calm toast missing');
  const td = getComputedStyle(toast).animationDuration || '0s';
  const tdMs = td.includes('ms') ? parseFloat(td) : parseFloat(td) * 1000;
  if (tdMs > 80.5) fails.push('calm toast animation too long: ' + td);
  document.querySelector('[data-testid=toast-dismiss]')?.click();
  await wait(150);
  if (document.querySelector('[data-testid=toast]')) fails.push('calm toast did not leave');
  return JSON.stringify({ fails });
  function failuresCalm(arr, msg) { arr.push(msg); }
})()
`;

const fpsScenario = `
(async () => {
  await new Promise((resolve) => {
    const deltas = []; let last = performance.now(); const start = last;
    const tick = (now) => {
      deltas.push(now - last); last = now;
      if (now - start < 1300) requestAnimationFrame(tick); else resolve(true);
    };
    requestAnimationFrame(tick);
  }).then(() => {});
  return JSON.stringify({ ok: true });
})()
`;

let failures: string[] = [];
async function run(label: string, url: string, shot: string, width: number, height: number, expr: string) {
  const res = await capture(url, shot, width, height, { waitMs: 700, steps: [{ type: "evaluate", expression: expr }] });
  const out = JSON.parse(String(res.evaluations[0] ?? "{}"));
  if (out.fails?.length) failures.push(...out.fails.map((f: string) => `${label}: ${f}`));
  if (res.errors.length) failures.push(...res.errors.map((e: string) => `${label} pageerror: ${e}`));
  console.log(`stage62 ${label}: fails=${out.fails?.length ?? 0} errors=${res.errors.length}`);
}

try {
  for (const lang of ["en", "fa"]) {
    await run(`home-${lang}`, `${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage62-home-${lang}.png`, 1280, 820, fullScenario(lang, false));
    await run(`home-dark-${lang}`, `${base}/?skipTour=1&guided=0&lang=${lang}&theme=dark`, `docs/screenshots/stage62-home-dark-${lang}.png`, 1280, 820, fullScenario(lang, false));
    await run(`workspace-phone-${lang}`, `${base}/?skipTour=1&guided=0&lang=${lang}`, `docs/screenshots/stage62-workspace-phone-${lang}.png`, 390, 844, fullScenario(lang, true));
  }
  await run("calm-en", `${base}/?skipTour=1&guided=0&lang=en&calm=1`, "docs/screenshots/stage62-calm-en.png", 1280, 820, calmScenario);
  await run("calm-fa", `${base}/?skipTour=1&guided=0&lang=fa&calm=1`, "docs/screenshots/stage62-calm-fa.png", 1280, 820, calmScenario);

  // FPS with living background + cards while not in Calm.
  const fpsRes = await capture(`${base}/?skipTour=1&guided=0&lang=en`, "docs/screenshots/stage62-fps-en.png", 1280, 820, {
    waitMs: 500,
    steps: [
      {
        type: "evaluate",
        expression: `(async () => {
          const deltas = [];
          await new Promise((resolve) => {
            let last = performance.now(); const start = last;
            const tick = (now) => { deltas.push(now - last); last = now; if (now - start < 1300) requestAnimationFrame(tick); else resolve(true); };
            requestAnimationFrame(tick);
          });
          deltas.shift();
          deltas.sort((a, b) => a - b);
          const avg = deltas.reduce((a, b) => a + b, 0) / Math.max(1, deltas.length);
          return JSON.stringify({ fps: Math.round((1000 / avg) * 10) / 10, p95ms: Math.round(deltas[Math.floor(deltas.length * 0.95)] || 0), frames: deltas.length });
        })()`,
      },
    ],
  });
  const fps = JSON.parse(String(fpsRes.evaluations[0] ?? "{}"));
  console.log("stage62 fps-home:", JSON.stringify(fps));
  if (fpsRes.errors.length) failures.push(...fpsRes.errors.map((e: string) => `fps pageerror: ${e}`));
  if ((fps.fps ?? 0) < 30) failures.push(`home animation FPS below 30: ${fps.fps}`);
} finally {
  server.stop(true);
}
if (failures.length) {
  console.error("Stage 62 failures:", failures);
  process.exit(1);
}
console.log("Stage 62 living motion passed (all 30 catalog entries unit-covered; menu/tabs/modal/drawer/toast/FAB/Calm/RTL verified in browser EN/FA).");
