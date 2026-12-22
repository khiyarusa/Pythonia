#!/usr/bin/env bun
// Stage 21 browser evidence: spring-physics block feedback, magnetic snap,
// mutable sound design, mascot reactions, living background, measured FPS
// budget, reduced-motion parity, and EN/FA screenshots.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4886);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4886";

const setup = `
  window.__fails = [];
  window.__check = (cond, msg) => { if (!cond) window.__fails.push(msg); };
  window.__wait = (ms) => new Promise(r => setTimeout(r, ms));
  window.__waitUntil = async (fn, ms = 9000) => { const s = Date.now(); while (Date.now() - s < ms) { if (fn()) return true; await __wait(70); } return false; };
  window.__setVal = (el, v) => { const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  true;
`;

const openDataWorkspace = (name: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=start-building]'); await __wait(220);
    __setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await __wait(100);
    click('[data-testid=starter-data]'); await __wait(100);
    click('[data-testid=wizard-create]'); await __wait(260);
    click('[data-testid=wizard-open-workspace]'); await __wait(1400);
    return true;
  })()
`;

const addViaSearch = (query: string) => `
  (async () => {
    const input = document.querySelector('[data-testid=block-search]');
    __setVal(input, ${JSON.stringify(query)}); await __wait(280);
    const first = document.querySelector('[data-testid=search-result]');
    if (!first) throw new Error('no search result for ' + ${JSON.stringify(query)});
    first.click(); await __wait(360);
    return true;
  })()
`;

let failures: string[] = [];

// ---------- Full interactive flow (EN) ----------
const flow = await capture(`${base}/?skipTour=1&lang=en`, "/tmp/stage21-flow.png", 1440, 1000, {
  waitMs: 700,
  steps: [
    { type: "evaluate", expression: setup },
    { type: "evaluate", expression: openDataWorkspace("Studio Feel Lab") },
    {
      type: "evaluate",
      expression: `(() => {
        __check(!!document.querySelector('[data-testid=living-bg]'), 'living background missing');
        const orb = document.querySelector('.living-bg .orb-a');
        __check(!!orb && getComputedStyle(orb).animationName !== 'none', 'living background orb is not animating');
        __check(!!document.querySelector('[data-testid=sound-toggle]'), 'sound toggle missing');
        __check(document.querySelector('[data-testid=sound-toggle]')?.getAttribute('aria-pressed') === 'true', 'sound should default on');
        const buddy = document.querySelector('[data-testid=studio-buddy]');
        __check(!!buddy, 'studio buddy missing');
        __check(buddy?.getAttribute('data-mood') === 'happy', 'buddy initial mood wrong: ' + buddy?.getAttribute('data-mood'));
        const ws = window.__pythoniaWorkspace;
        const cfg = window.__pythoniaBlockly?.config;
        __check(!!ws, 'blockly workspace missing');
        __check(cfg && cfg.snapRadius === 42 && cfg.connectingSnapRadius === 42, 'magnetic snap radius not configured: ' + JSON.stringify(cfg && { r: cfg.snapRadius, c: cfg.connectingSnapRadius }));
        return JSON.stringify(window.__fails);
      })()`,
    },
    // Run the data starter -> success celebration, sound, confetti
    { type: "evaluate", expression: `(() => { window.__pythoniaClearSoundLog?.(); return true; })()` },
    { type: "key", combo: "Control+Enter" },
    {
      type: "evaluate",
      expression: `(async () => {
        const ok = await __waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited', 9000);
        __check(ok, 'program did not finish');
        __check(document.querySelector('[data-testid=runner-status]')?.dataset.exit === '0', 'program exit not 0');
        const out = document.querySelector('[data-testid=console-output]')?.textContent || '';
        __check(out.includes('Total: 14'), 'console output wrong: ' + out.slice(0, 80));
        __check(document.querySelector('[data-testid=studio-buddy]')?.getAttribute('data-mood') === 'celebrate', 'buddy did not celebrate success');
        __check(!!document.querySelector('[data-testid=studio-confetti]'), 'confetti missing after success');
        const kinds = (window.__pythoniaSoundLog?.() || []).map(e => e.kind);
        __check(kinds.includes('success'), 'success sound not logged: ' + kinds.join(','));
        return JSON.stringify(window.__fails);
      })()`,
    },
    { type: "wait", ms: 400 },
    // Mute from topbar, add a block (no sound), unmute
    { type: "click", selector: "[data-testid=sound-toggle]" },
    { type: "wait", ms: 200 },
    {
      type: "evaluate",
      expression: `(async () => {
        __check(document.querySelector('[data-testid=sound-toggle]')?.getAttribute('aria-pressed') === 'false', 'sound toggle did not mute');
        __check(localStorage.getItem('pythonia.sound') === 'off', 'mute not persisted');
        window.__pythoniaClearSoundLog?.();
        const before = window.__pythoniaWorkspace.getAllBlocks(false).length;
        await ${addViaSearch("print")}
        const after = window.__pythoniaWorkspace.getAllBlocks(false).length;
        __check(after === before + 1, 'search add did not add block: ' + before + ' -> ' + after);
        const log = window.__pythoniaSoundLog?.() || [];
        __check(log.length === 0, 'sound played while muted: ' + JSON.stringify(log));
        const shell = document.querySelector('.blockly-shell');
        __check(shell?.dataset.lastFx === 'add', 'block add FX missing: ' + shell?.dataset.lastFx);
        const stats = window.__pythoniaMotionStats?.();
        __check((stats?.totalAnimations || 0) > 0, 'spring animation did not start');
        const buddy = document.querySelector('[data-testid=studio-buddy]');
        __check(buddy?.getAttribute('data-mood') === 'happy', 'buddy reaction missing after add');
        __check((buddy?.textContent || '').includes('Nice block'), 'buddy add message missing: ' + (buddy?.textContent || '').slice(0, 80));
        document.querySelector('[data-testid=sound-toggle]')?.click();
        await __wait(200);
        return JSON.stringify(window.__fails);
      })()`,
    },
    {
      type: "evaluate",
      expression: `(async () => {
        __check(document.querySelector('[data-testid=sound-toggle]')?.getAttribute('aria-pressed') === 'true', 'sound toggle did not unmute');
        __check(localStorage.getItem('pythonia.sound') === 'on', 'unmute not persisted');
        window.__pythoniaClearSoundLog?.();
        // Real Blockly connection -> magnetic snap feedback
        const ws = window.__pythoniaWorkspace;
        const b1 = ws.newBlock('py_print'); b1.initSvg(); b1.render(); b1.moveBy(60, 460);
        const b2 = ws.newBlock('py_print'); b2.initSvg(); b2.render(); b2.moveBy(80, 560);
        b1.nextConnection.connect(b2.previousConnection);
        await __wait(360);
        const kinds = (window.__pythoniaSoundLog?.() || []).map(e => e.kind);
        const shell = document.querySelector('.blockly-shell');
        __check(kinds.includes('snap'), 'snap sound missing after connect: ' + kinds.join(','));
        __check(shell?.dataset.lastFx === 'snap', 'snap FX not observed: lastFx=' + shell?.dataset.lastFx + ' sounds=' + kinds.join(','));
        const buddyText = document.querySelector('[data-testid=studio-buddy]')?.textContent || '';
        __check(buddyText.includes('Snap!'), 'buddy snap message missing: ' + buddyText.slice(0, 80));
        return JSON.stringify(window.__fails);
      })()`,
    },
    // Measured 60fps budget while living background + spring block add run
    {
      type: "evaluate",
      expression: `(async () => {
        window.__pythoniaResetMotionStats?.();
        const fps = await new Promise((resolve) => {
          const deltas = []; let start = null, last = null;
          const tick = (now) => {
            if (start === null) { start = now; last = now; }
            else { deltas.push(now - last); last = now; }
            if (now - start < 1300) requestAnimationFrame(tick);
            else {
              const sorted = deltas.slice().sort((a, b) => a - b);
              const avg = deltas.reduce((a, b) => a + b, 0) / Math.max(1, deltas.length);
              resolve({
                fps: Math.round((1000 / avg) * 10) / 10,
                frames: deltas.length,
                p95: Math.round((sorted[Math.floor(sorted.length * 0.95)] || 0) * 10) / 10,
                max: Math.round(Math.max(...deltas) * 10) / 10,
              });
            }
          };
          requestAnimationFrame(tick);
          setTimeout(async () => {
            const input = document.querySelector('[data-testid=block-search]');
            __setVal(input, 'if'); await __wait(150);
            document.querySelector('[data-testid=search-result]')?.click();
          }, 220);
        });
        window.__fps = fps;
        return JSON.stringify({ fps });
      })()`,
    },
    {
      type: "evaluate",
      expression: `(() => {
        const f = window.__fps;
        __check(f.fps >= 50, 'FPS below budget: ' + JSON.stringify(f));
        __check(f.p95 <= 25, 'p95 frame time above budget: ' + JSON.stringify(f));
        const stats = window.__pythoniaMotionStats?.();
        __check((stats?.frames || 0) > 10, 'spring animation did not record frames: ' + JSON.stringify(stats));
        __check((stats?.maxFrameMs || 0) <= 150, 'spring frame spike too large: ' + JSON.stringify(stats));
        window.__fps = { ...f, motion: stats };
        return JSON.stringify(window.__fails);
      })()`,
    },
    { type: "evaluate", expression: `JSON.stringify({ failures: window.__fails, fps: window.__fps, sounds: window.__pythoniaSoundLog?.()?.map(e => e.kind) || [] })` },
  ],
});

for (const ev of flow.evaluations) {
  if (typeof ev === "string" && ev.startsWith("[")) {
    try { failures.push(...JSON.parse(ev).map((m: string) => `flow: ${m}`)); } catch { /* ignore */ }
  }
}
if (flow.errors.length) failures.push(...flow.errors.map((e: string) => "flow pageerror: " + e));
const summary = flow.evaluations[flow.evaluations.length - 1];
try {
  const parsed = JSON.parse(String(summary));
  console.log("Stage 21 measured FPS/motion:", JSON.stringify(parsed.fps));
  console.log("Stage 21 sound events:", (parsed.sounds || []).join(","));
} catch { /* ignore */ }

// ---------- Reduced motion parity ----------
const calm = await capture(`${base}/?skipTour=1&lang=en&calm=1`, "docs/screenshots/stage21-calm-en.png", 1440, 1000, {
  waitMs: 700,
  steps: [
    { type: "evaluate", expression: setup },
    { type: "evaluate", expression: openDataWorkspace("Calm Studio") },
    {
      type: "evaluate",
      expression: `(async () => {
        __check(document.documentElement.dataset.motion === 'reduced', 'calm mode not marked reduced');
        const orb = document.querySelector('.living-bg .orb-a');
        __check(!!orb && getComputedStyle(orb).animationName === 'none', 'living orb still animating under reduced motion: ' + (orb && getComputedStyle(orb).animationName));
        window.__pythoniaResetMotionStats?.();
        window.__pythoniaClearSoundLog?.();
        const before = window.__pythoniaWorkspace.getAllBlocks(false).length;
        await ${addViaSearch("print")}
        __check(window.__pythoniaWorkspace.getAllBlocks(false).length === before + 1, 'block add failed under reduced motion');
        const stats = window.__pythoniaMotionStats?.();
        __check((stats?.reducedSettles || 0) > 0, 'spring did not settle immediately under reduced motion');
        __check((stats?.active || 0) === 0, 'spring left active animation under reduced motion');
        __check((window.__pythoniaSoundLog?.() || []).some(e => e.kind === 'add'), 'sound missing under reduced motion');
        __check(!!document.querySelector('[data-testid=studio-buddy]'), 'studio buddy missing under reduced motion');
        __check(!document.querySelector('[data-testid=crash-screen]'), 'crash screen under reduced motion');
        return JSON.stringify(window.__fails);
      })()`,
    },
  ],
});
for (const ev of calm.evaluations) {
  if (typeof ev === "string" && ev.startsWith("[")) {
    try { failures.push(...JSON.parse(ev).map((m: string) => `calm: ${m}`)); } catch { /* ignore */ }
  }
}
if (calm.errors.length) failures.push(...calm.errors.map((e: string) => "calm pageerror: " + e));

// ---------- EN/FA screenshots (success celebration + studio buddy) ----------
for (const [lang, name] of [["en", "Studio Lab"], ["fa", "آزمایشگاه استودیو"]] as const) {
  const shot = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage21-studio-${lang}.png`, 1440, 1000, {
    waitMs: 700,
    steps: [
      { type: "evaluate", expression: setup },
      { type: "evaluate", expression: openDataWorkspace(name) },
      { type: "key", combo: "Control+Enter" },
      {
        type: "evaluate",
        expression: `(async () => {
          const ok = await __waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited', 9000);
          return ok ? 'ran' : 'timeout';
        })()`,
      },
    ],
  });
  if (shot.errors.length) failures.push(...shot.errors.map((e: string) => `${lang} pageerror: ${e}`));
  console.log(`saved stage21-studio-${lang}`);
}

server.stop(true);

if (failures.length) {
  console.error("Stage 21 failures:", failures);
  process.exit(1);
}
console.log("Stage 21 flow passed: spring FX, magnetic snap radius, mutable sounds, mascot reactions, living background, FPS budget, reduced-motion parity (EN/FA)");
