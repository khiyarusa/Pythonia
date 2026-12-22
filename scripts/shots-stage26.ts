#!/usr/bin/env bun
// Stage 26 browser evidence: visual database designer (schema, SQL, seeds,
// migrations, backup/restore), virtualized huge-project tree, background
// indexing and block search (EN/FA).
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4892);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4892";

const setup = `
  window.__fails = [];
  window.__check = (cond, msg) => { if (!cond) window.__fails.push(msg); };
  window.__wait = (ms) => new Promise(r => setTimeout(r, ms));
  window.__waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { try { if (fn()) return true; } catch {} await __wait(70); } return false; };
  window.__setVal = (el, v) => { const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  true;
`;

const newProject = (name: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=start-building]'); await __wait(220);
    __setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await __wait(100);
    click('[data-testid=starter-hello]'); await __wait(100);
    click('[data-testid=wizard-create]'); await __wait(250);
    click('[data-testid=wizard-open-workspace]'); await __wait(1200);
    return JSON.stringify(window.__fails);
  })()
`;

const checkData = (lang: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=data-open]');
    let ok = await __waitUntil(() => document.querySelector('[data-testid=data-dialog]'), 4000);
    __check(ok, 'data dialog did not open');
    const heading = document.querySelector('#data-title')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(heading), 'data title not Persian: ' + heading);
    else __check(heading.includes('Visual database designer'), 'data title not English: ' + heading);
    __check(!!document.querySelector('[data-testid=data-no-issues]'), 'default schema should be valid');
    __check(document.querySelectorAll('[data-testid=data-table]').length === 1, 'default schema should show one table');
    __check(document.querySelectorAll('[data-testid=data-column]').length >= 4, 'default tasks table should have columns');

    // SQL preview
    click('[data-testid=data-tab-sql]'); await __wait(150);
    const sqlText = document.querySelector('[data-testid=data-sql-preview]')?.textContent || '';
    __check(sqlText.includes('CREATE TABLE IF NOT EXISTS "tasks"'), 'schema SQL missing CREATE TABLE: ' + sqlText.slice(0, 80));
    __check(sqlText.includes('AUTOINCREMENT'), 'schema SQL missing AUTOINCREMENT');
    click('[data-testid=data-sql-tab-seed]'); await __wait(100);
    click('[data-testid=data-tab-schema]'); await __wait(150);

    // Apply design to project -> data/database.py appears in the mirror + IR
    click('[data-testid=data-apply]');
    ok = await __waitUntil(() => localStorage.getItem('pythonia.ir.' + JSON.parse(localStorage.getItem('pythonia.projects') || '[]')[0].id)?.includes('data/database.py') || localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('pythonia.ir.')) || '')?.includes('Database module generated'), 5000);
    __check(ok, 'applying schema did not add data/database.py to the project');
    __check(localStorage.getItem('pythonia.data.v1')?.includes('"appliedSchema"'), 'applied schema baseline not persisted');

    // Add a seed row
    click('[data-testid=data-tab-seeds]'); await __wait(150);
    click('[data-testid=data-add-seed-row]');
    ok = await __waitUntil(() => document.querySelector('[data-testid=data-seed-row]'), 3000);
    __check(ok, 'seed row was not added');
    const row = document.querySelector('[data-testid=data-seed-row]');
    const inputs = row ? [...row.querySelectorAll('input')] : [];
    // Column 1 is title (id is skipped if empty); fill all inputs so SQL has data.
    inputs.forEach((inp, i) => __setVal(inp, String(i === 0 ? '1' : i === 1 ? 'Buy milk' : i === 2 ? '0' : '2026-01-01')));
    await __wait(150);
    click('[data-testid=data-tab-sql]'); await __wait(150);
    click('[data-testid=data-sql-tab-seed]'); await __wait(150);
    const seedText = document.querySelector('[data-testid=data-sql-preview]')?.textContent || '';
    __check(seedText.includes('INSERT INTO "tasks"'), 'seed SQL missing INSERT: ' + seedText.slice(0, 80));
    __check(seedText.includes('Buy milk'), 'seed SQL missing seed value');

    // Change schema: add a column -> pending migration -> apply
    click('[data-testid=data-tab-schema]'); await __wait(150);
    click('[data-testid=data-add-column]'); await __wait(150);
    const colNames = [...document.querySelectorAll('[data-testid=data-column-name]')];
    __setVal(colNames[colNames.length - 1], 'notes'); await __wait(150);
    click('[data-testid=data-tab-sql]'); await __wait(150);
    click('[data-testid=data-sql-tab-migration]'); await __wait(150);
    const migText = document.querySelector('[data-testid=data-sql-preview]')?.textContent || '';
    __check(migText.includes('ALTER TABLE "tasks" ADD COLUMN "notes"'), 'migration SQL missing ADD COLUMN: ' + migText.slice(0, 160));
    click('[data-testid=data-tab-schema]'); await __wait(100);
    click('[data-testid=data-apply]');
    ok = await __waitUntil(() => localStorage.getItem('pythonia.data.v1')?.includes('ADD COLUMN'), 4000);
    __check(ok, 'migration was not stored after apply');

    // Backup and restore
    click('[data-testid=data-tab-backup]'); await __wait(150);
    click('[data-testid=data-export-backup]');
    ok = await __waitUntil(() => (document.querySelector('[data-testid=data-backup-json]')?.value || '').includes('pythonia.data.backup'), 3000);
    __check(ok, 'backup JSON was not created');
    const backup = document.querySelector('[data-testid=data-backup-json]')?.value || '';
    __setVal(document.querySelector('[data-testid=data-import-json]'), 'not json'); await __wait(80);
    click('[data-testid=data-restore]');
    ok = await __waitUntil(() => document.querySelector('[data-testid=data-import-error]'), 2500);
    __check(ok, 'bad backup did not show friendly error');
    const errText = document.querySelector('[data-testid=data-import-error]')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(errText), 'backup error not Persian: ' + errText);
    __setVal(document.querySelector('[data-testid=data-import-json]'), backup); await __wait(100);
    click('[data-testid=data-restore]');
    ok = await __waitUntil(() => document.querySelector('[data-testid=data-notice]'), 3000);
    __check(ok, 'valid backup did not restore');

    // Leave SQL tab open for the screenshot.
    click('[data-testid=data-tab-sql]'); await __wait(150);
    click('[data-testid=data-sql-tab-schema]'); await __wait(200);
    return JSON.stringify(window.__fails);
  })()
`;

const closeData = `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=data-close]'); await __wait(300);
    return JSON.stringify(window.__fails);
  })()
`;

const bigProject = (name: string) => `
  (async () => {
    const id = 'huge-project';
    const now = new Date().toISOString();
    const summary = { id, name: ${JSON.stringify(name)}, starter: 'blank', createdAt: now, updatedAt: now };
    localStorage.setItem('pythonia.projects', JSON.stringify([summary]));
    const files = [];
    for (let f = 0; f < 80; f++) {
      const body = [];
      for (let s = 0; s < 125; s++) body.push({ id: 'h-' + f + '-' + s, kind: 'pass' });
      files.push({ id: 'hf-' + f, kind: 'file', name: 'mod_' + f, body });
    }
    const tree = [{ id: 'huge-pkg', kind: 'package', name: 'big_app', children: files }];
    const project = { schemaVersion: 1, id, name: ${JSON.stringify(name)}, tree, settings: { pythonVersion: '3.12' }, createdAt: now, updatedAt: now };
    localStorage.setItem('pythonia.ir.' + id, JSON.stringify(project));
    location.reload();
    return 'reloading';
  })()
`;

const checkHuge = (lang: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    let ok = await __waitUntil(() => document.querySelector('[data-testid="project-card-Huge Scale"]'), 5000);
    __check(ok, 'huge project card missing after reload');
    const openBtn = document.querySelector('[data-testid="project-card-Huge Scale"] .project-card-actions .btn.primary');
    if (openBtn) openBtn.click();
    ok = await __waitUntil(() => document.querySelector('[data-testid=workspace]'), 8000);
    __check(ok, 'huge project workspace did not open');
    ok = await __waitUntil(() => document.querySelector('[data-testid=tree-canvas]')?.getAttribute('data-virtualized') === 'true', 5000);
    __check(ok, 'huge tree did not switch to virtualization');
    const canvas = document.querySelector('[data-testid=tree-canvas]');
    const total = Number(canvas?.getAttribute('data-total-rows') || 0);
    const rendered = Number(canvas?.getAttribute('data-rendered-rows') || 0);
    __check(total === 81, 'expected 81 visible tree rows, got ' + total);
    __check(rendered > 0 && rendered < 30, 'virtualization should render only a window, got ' + rendered);
    __check(document.querySelectorAll('[data-testid=tree-node]').length === rendered, 'DOM rows should match virtual window');

    ok = await __waitUntil(() => Number(document.querySelector('[data-testid=tree-index-status]')?.getAttribute('data-block-count') || 0) === 10000, 9000);
    __check(ok, 'background index did not reach 10,000 blocks: ' + document.querySelector('[data-testid=tree-index-status]')?.getAttribute('data-block-count'));
    const status = document.querySelector('[data-testid=tree-index-status]')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(status), 'index status not Persian: ' + status);
    else __check(status.includes('10000') || status.includes('10,000'), 'index status missing count: ' + status);

    // Search jumps to a block in another file.
    __setVal(document.querySelector('[data-testid=tree-search]'), 'mod_79'); await __wait(200);
    ok = await __waitUntil(() => document.querySelectorAll('[data-testid=tree-search-result]').length > 0, 4000);
    __check(ok, 'block search returned no results');
    const hit = document.querySelector('[data-testid=tree-search-result]');
    __check((hit?.textContent || '').includes('big_app/mod_79.py'), 'search hit missing path: ' + (hit?.textContent || ''));
    hit.click();
    ok = await __waitUntil(() => (document.querySelector('#live-title')?.parentElement?.textContent || '').includes('mod_79.py'), 4000);
    __check(ok, 'clicking search result did not open mod_79.py');
    await __wait(500);
    return JSON.stringify(window.__fails);
  })()
`;

let failures: string[] = [];
try {
  for (const [lang, name] of [["en", "Data Designer"], ["fa", "طراح داده"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage26-data-${lang}.png`, 1440, 1050, {
      waitMs: 700,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: newProject(name) },
        { type: "evaluate", expression: checkData(lang) },
      ],
    });
    const allFails = new Set<string>();
    for (const ev of res.evaluations.slice(1)) {
      try {
        const parsed = JSON.parse(String(ev));
        if (Array.isArray(parsed)) for (const m of parsed) allFails.add(m);
      } catch { /* ignore */ }
    }
    for (const m of allFails) failures.push(`${lang}: ${m}`);
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage26 data flow ${lang}: ${res.errors.length} page errors, ${allFails.size} failed checks`);

    const huge = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage26-scale-${lang}.png`, 1440, 1000, {
      waitMs: 600,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: bigProject(lang === "en" ? "Huge Scale" : "Huge Scale") },
        { type: "wait", ms: 900 },
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: checkHuge(lang) },
      ],
    });
    const hugeFails = new Set<string>();
    for (const ev of huge.evaluations.slice(1)) {
      try {
        const parsed = JSON.parse(String(ev));
        if (Array.isArray(parsed)) for (const m of parsed) hugeFails.add(m);
      } catch { /* ignore */ }
    }
    for (const m of hugeFails) failures.push(`${lang} scale: ${m}`);
    if (huge.errors.length) failures.push(...huge.errors.map((e: string) => `${lang} scale pageerror: ${e}`));
    console.log(`stage26 scale flow ${lang}: ${huge.errors.length} page errors, ${hugeFails.size} failed checks`);
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 26 failures:", [...new Set(failures)]);
  process.exit(1);
}
console.log("Stage 26 flow passed: visual DB designer (SQL, seeds, migrations, backup/restore), 10k-block virtualized tree, background index + search (EN/FA)");
