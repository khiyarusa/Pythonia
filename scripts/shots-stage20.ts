#!/usr/bin/env bun
// Stage 20 browser evidence: corrupt local storage never crashes the studio;
// malformed projects/gallery/ratings/progress recover into a usable app (EN + FA).
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4885);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4885";

const setup = `
  window.__fails = [];
  window.__check = (cond, msg) => { if (!cond) window.__fails.push(msg); };
  window.__wait = (ms) => new Promise(r => setTimeout(r, ms));
  true;
`;

const corruptStorage = `
  (() => {
    const now = new Date().toISOString();
    const good = { id: "probe1", name: "Recovery Lab", starter: "data", createdAt: now, updatedAt: now };
    localStorage.setItem("pythonia.projects", JSON.stringify([
      null,
      42,
      "junk",
      { id: "broken-no-name", name: null },
      good,
      { ...good, name: "Duplicate Should Be Dropped" },
    ]));
    // Valid schemaVersion but a statement with a missing required expression.
    localStorage.setItem("pythonia.ir.probe1", JSON.stringify({
      schemaVersion: 1,
      id: "probe1",
      name: "Recovery Lab",
      tree: [{ id: "f", kind: "file", name: "main", body: [{ id: "bad", kind: "expr", value: null }] }],
      settings: {},
      createdAt: now,
      updatedAt: now,
    }));
    localStorage.setItem("pythonia.gallery.v1", JSON.stringify([
      null,
      { id: "bad-item" },
      { id: "bad-item-2", title: { en: "Broken" }, project: { bad: true } },
    ]));
    localStorage.setItem("pythonia.gallery.myratings.v1", "null");
    localStorage.setItem("pythonia.gallery.reports.v1", "[]");
    localStorage.setItem("pythonia.progress.v1", JSON.stringify({ events: ["bad"], lessons: { bad: 7 } }));
    return true;
  })()
`;

const verify = `
  (async () => {
    const fails = [];
    const check = (cond, msg) => { if (!cond) fails.push(msg); };
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    await wait(900);
    check(!document.querySelector('[data-testid=crash-screen]'), 'crash screen shown after corrupt storage boot');
    check(!!document.querySelector('[data-testid=projects-grid]'), 'home project grid missing');
    check(!!document.querySelector('[data-testid="project-card-Recovery Lab"]'), 'recovered project card missing');
    check(!document.querySelector('[data-testid="project-card-Duplicate Should Be Dropped"]'), 'duplicate project id was not dropped');
    const cards = [...document.querySelectorAll('.project-card')];
    check(cards.length === 1, 'expected exactly one recovered project, got ' + cards.length);
    // Open the project whose stored IR was malformed: it must rebuild safely.
    const openBtn = document.querySelector('[data-testid="project-card-Recovery Lab"] .project-card-actions button.primary');
    check(!!openBtn, 'open project button missing');
    openBtn?.click();
    await wait(1400);
    check(!!document.querySelector('[data-testid=workspace]'), 'workspace did not open after corrupt IR recovery');
    check(!document.querySelector('[data-testid=crash-screen]'), 'crash screen shown in workspace');
    // Gallery with corrupt community data must still load official items.
    document.querySelector('[data-testid=nav-gallery]')?.click();
    await wait(900);
    const gallery = document.querySelector('[data-testid=gallery-view]');
    check(!!gallery, 'gallery view missing after corrupt gallery storage');
    const officialCards = document.querySelectorAll('[data-testid^=gallery-card-official]');
    check(officialCards.length >= 7, 'official gallery cards missing: ' + officialCards.length);
    check(!document.querySelector('[data-testid=crash-screen]'), 'crash screen shown in gallery');
    return JSON.stringify(fails);
  })()
`;

let failures: Array<{ lang: string; msg: string }> = [];
try {
  for (const lang of ["en", "fa", "es"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `/tmp/stage20-${lang}.png`, 1360, 920, {
      waitMs: 700,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: corruptStorage },
        { type: "evaluate", expression: "location.reload(); true" },
        { type: "wait", ms: 1600 },
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: verify },
      ],
      after: undefined,
    });
    const checks = res.evaluations.filter((e) => typeof e === "string" && e.startsWith("["));
    for (const raw of checks) {
      try {
        for (const msg of JSON.parse(raw)) failures.push({ lang, msg });
      } catch {
        failures.push({ lang, msg: "unparseable checks: " + raw });
      }
    }
    if (res.errors.length) failures.push(...res.errors.map((e: string) => ({ lang, msg: "pageerror: " + e })));
    // The final screenshot is taken after verify clicked into the gallery.
    console.log(`stage20 flow ${lang}: ${res.errors.length} page errors`);
  }

  // Produce final EN/FA screenshots via capture output paths after flow checks.
  for (const lang of ["en", "fa"]) {
    const out = `docs/screenshots/stage20-recovery-${lang}.png`;
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, out, 1360, 920, {
      waitMs: 600,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: corruptStorage },
        { type: "evaluate", expression: "location.reload(); true" },
        { type: "wait", ms: 1500 },
        { type: "evaluate", expression: setup },
        {
          type: "evaluate",
          expression: `(async () => {
            const wait = (ms) => new Promise(r => setTimeout(r, ms));
            const fails = [];
            const check = (cond, msg) => { if (!cond) fails.push(msg); };
            document.querySelector('[data-testid=nav-gallery]')?.click();
            await wait(900);
            check(!!document.querySelector('[data-testid=gallery-view]'), 'gallery missing on final shot');
            check(!document.querySelector('[data-testid=crash-screen]'), 'crash screen on final shot');
            return JSON.stringify(fails);
          })()`,
        },
      ],
    });
    const checks = res.evaluations.filter((e) => typeof e === "string" && e.startsWith("["));
    for (const raw of checks) {
      try {
        for (const msg of JSON.parse(raw)) failures.push({ lang, msg: "final: " + msg });
      } catch { /* ignore */ }
    }
    if (res.errors.length) failures.push(...res.errors.map((e: string) => ({ lang, msg: "pageerror (shot): " + e })));
    console.log(`saved ${out}`);
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 20 failures:", failures);
  process.exit(1);
}
console.log("Stage 20 flow passed: corrupt storage sanitized, malformed IR rebuilt, gallery recovered, no page errors (EN/FA/ES)");
