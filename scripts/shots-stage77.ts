#!/usr/bin/env bun
// Stage 77 browser evidence: evolved v7 motion normal vs Calm (reduced
// motion) vs low-power parity, desktop+phone EN/FA screenshots; reads FPS
// profile from stage 77 audit JSON (normal >=55fps, 4x throttle >=30fps).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";

const ROOT = join(import.meta.dir, "..");
const OUT = join(ROOT, "docs/perf/v7-motion-evidence.json");
mkdirSync(join(ROOT, "docs/screenshots"), { recursive: true });
mkdirSync(join(ROOT, "docs/perf"), { recursive: true });
const port = 4981;
const server = startServer(port);
const base = `http://127.0.0.1:${port}`;
const failures: string[] = [];
const evidence: any = { stage: 77, runs: [], lowPower: null, fps: null };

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
  await wait(850);
  return JSON.stringify({ ok: true });
})()`;

const CHECK = `(() => {
  const orb = document.querySelector('.living-bg .orb-a');
  const card = document.querySelector('.choice-card');
  const panel = document.querySelector('.v7-float-panel');
  const ws = document.querySelector('[data-testid=workspace]');
  const btn = document.querySelector('.btn');
  const amb = document.querySelector('.v7-canvas-ambience');
  const cs = (el) => el ? getComputedStyle(el) : null;
  const pcs = cs(panel);
  return JSON.stringify({
    motion: document.documentElement.dataset.motion || 'full',
    quality: document.documentElement.dataset.quality || '',
    lowPower: document.documentElement.dataset.lowPower || '',
    orbAnim: cs(orb)?.animationName || null,
    cardAnim: cs(card)?.animationName || null,
    panelAnim: pcs?.animationName || null,
    panelVisible: panel ? getComputedStyle(panel).display !== 'none' && panel.getBoundingClientRect().width > 100 : null,
    workspaceVisible: ws ? ws.getBoundingClientRect().width > 300 && ws.getBoundingClientRect().height > 400 : false,
    btnTransition: cs(btn)?.transitionDuration || null,
    ambience: amb ? getComputedStyle(amb, '::after').display : null,
    overflowX: document.documentElement.scrollWidth > innerWidth + 1,
  });
})()`;

try {
  for (const lang of ["en", "fa"]) {
    for (const vp of [{ label: "desktop", width: 1366, height: 768 }, { label: "phone", width: 390, height: 844 }]) {
      for (const mode of ["full", "calm"]) {
        const label = `${mode}-${vp.label}-${lang}`;
        const url = `${base}/?skipTour=1&guided=0&autoLowPower=0${mode === "calm" ? "&calm=1" : ""}&lang=${lang}`;
        const res = await capture(url, `docs/screenshots/stage77-${mode}-${vp.label}-${lang}.png`, vp.width, vp.height, {
          waitMs: 350,
          steps: [
            { type: "evaluate", expression: setup(mode === "calm" ? "Calm Motion" : "Lively Motion") },
            { type: "wait", ms: 250 },
            { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-tips]')?.click(); return 'tips'; })()` },
            { type: "wait", ms: 220 },
            { type: "evaluate", expression: CHECK },
          ],
        });
        if (res.errors.length) failures.push(`${label}: page errors ${res.errors.join("; ")}`);
        const out = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
        if (mode === "calm") {
          if (out.motion !== "reduced") failures.push(`${label}: calm attr not reduced (${out.motion})`);
          if (out.orbAnim && out.orbAnim !== "none") failures.push(`${label}: living background still animates ${out.orbAnim}`);
          if (out.panelAnim && out.panelAnim !== "none") failures.push(`${label}: panel still animates ${out.panelAnim}`);
          if (!out.panelVisible) failures.push(`${label}: panel state not visible in calm`);
          if (!out.workspaceVisible) failures.push(`${label}: workspace not visible in calm`);
        } else {
          if (out.panelAnim !== "v7-panel-spring") failures.push(`${label}: v7 panel spring animation missing`);
          if (out.orbAnim === "none") failures.push(`${label}: living background missing in full motion`);
        }
        if (out.overflowX) failures.push(`${label}: horizontal overflow`);
        evidence.runs.push({ label, mode, ...out, screenshot: `docs/screenshots/stage77-${mode}-${vp.label}-${lang}.png` });
        console.log(`stage77 ${label}: motion=${out.motion} quality=${out.quality} orb=${out.orbAnim} panel=${out.panelAnim} visible=${out.panelVisible}/${out.workspaceVisible}`);
      }
    }
  }
  // Low-power desktop EN: decoration dropped before function.
  {
    const res = await capture(`${base}/?skipTour=1&guided=0&lowpower=1&autoLowPower=0&lang=en`, "docs/screenshots/stage77-lowpower-desktop-en.png", 1366, 768, {
      waitMs: 350,
      steps: [
        { type: "evaluate", expression: setup("Low Power Motion") },
        { type: "wait", ms: 250 },
        { type: "evaluate", expression: `(() => { document.querySelector('[data-testid=rail-tips]')?.click(); return 'tips'; })()` },
        { type: "wait", ms: 200 },
        { type: "evaluate", expression: CHECK },
      ],
    });
    if (res.errors.length) failures.push(`lowpower: page errors ${res.errors.join("; ")}`);
    const out = JSON.parse(String(res.evaluations[res.evaluations.length - 1] ?? "{}"));
    if (out.lowPower !== "1") failures.push(`lowpower: lowPower attr ${out.lowPower}`);
    if (out.quality !== "low") failures.push(`lowpower: quality attr ${out.quality}`);
    if (out.ambience && out.ambience !== "none") failures.push(`lowpower: canvas ambience not dropped (${out.ambience})`);
    if (!out.workspaceVisible || !out.panelVisible) failures.push(`lowpower: function/state hidden`);
    evidence.lowPower = out;
    console.log(`stage77 lowpower: lowPower=${out.lowPower} quality=${out.quality} ambience=${out.ambience} visible=${out.workspaceVisible}/${out.panelVisible}`);
  }
  // Attach FPS profile numbers recorded by the stage 77 audit.
  const auditPath = join(ROOT, "docs/perf/v7-shell-audit.json");
  if (existsSync(auditPath)) {
    const audit = JSON.parse(readFileSync(auditPath, "utf8"));
    evidence.fps = { normal: audit.fpsProfile, throttled4x: audit.fpsProfileThrottled };
    if (!audit.fpsProfile || audit.fpsProfile.fpsMedian < 55) failures.push("FPS normal median below 55");
    if (!audit.fpsProfileThrottled || audit.fpsProfileThrottled.fpsMedian < 30) failures.push("FPS 4x median below 30");
    if (!audit.fpsProfile || audit.fpsProfile.fpsAvg < 55) failures.push("FPS normal average below 55");
    if (!audit.fpsProfileThrottled || audit.fpsProfileThrottled.fpsAvg < 30) failures.push("FPS 4x average below 30");
  } else {
    failures.push("v7-shell-audit.json missing for FPS evidence");
  }
} finally {
  server.stop(true);
}
function existsSync(p: string) { try { readFileSync(p); return true; } catch { return false; } }
writeFileSync(OUT, JSON.stringify(evidence, null, 2) + "\n");
console.log("Wrote", OUT);
if (failures.length) { console.error("Stage 77 failures:", failures); process.exit(1); }
console.log("Stage 77 motion passed (evolved animation + Calm/reduced parity + low-power dropping decoration + FPS gates).");
