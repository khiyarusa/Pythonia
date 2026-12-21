#!/usr/bin/env bun
// Stage 11 screenshots + browser checks: import dialog, Python -> blocks, Raw Code, run.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4811);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4811";

const SAMPLE = `# سلام از پایتون — comment kept
"""Imported demo module."""
from dataclasses import dataclass


@dataclass
class Task:
    title: str
    done: bool = False


def greet(name: str) -> str:
    return f"Hello, {name}!"


def squares(n: int) -> list[int]:
    return [i * i for i in range(n)]


match 1:
    case 1:
        note = "kept as raw code"

print(greet("Ada"))
print(squares(5))
`;

const js = (v: unknown) => JSON.stringify(v);

function feedFile(source: string, fileName: string): string {
  return `
    (() => {
      const file = new File([${js(source)}], ${js(fileName)}, { type: 'text/x-python' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const input = document.querySelector('[data-testid=import-file-input]');
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()
  `;
}

function importAndCheck(lang: string): string {
  return `
    (async () => {
      const failures = [];
      const assert = (cond, msg) => { if (!cond) failures.push(msg); };
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const waitUntil = async (fn, ms = 12000) => {
        const start = Date.now();
        while (Date.now() - start < ms) { if (fn()) return true; await wait(100); }
        return false;
      };
      const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
      click('[data-testid=import-open]');
      await wait(250);
      assert(!!document.querySelector('[data-testid=import-dialog]'), 'import dialog missing');
      ${feedFile(SAMPLE, "demo.py")}
      assert(await waitUntil(() => !!document.querySelector('[data-testid=import-success]') || !!document.querySelector('[data-testid=import-error]')), 'import did not finish');
      assert(!!document.querySelector('[data-testid=import-success]'), 'import error: ' + (document.querySelector('[data-testid=import-error]')?.textContent || ''));
      assert(document.querySelector('[data-testid=report-files]')?.textContent?.trim() === '1', 'files imported count wrong');
      assert(document.querySelector('[data-testid=report-raw]')?.textContent?.trim() === '1', 'raw preserved count wrong: ' + document.querySelector('[data-testid=report-raw]')?.textContent);
      assert(document.querySelector('[data-testid=report-comments]')?.textContent?.trim() === '1', 'comments kept count wrong');
      click('[data-testid=import-open-workspace]');
      assert(await waitUntil(() => !!document.querySelector('[data-testid=workspace]') && !!document.querySelector('[data-testid=code-line]')), 'workspace did not open');
      await wait(1200);

      const ws = window.__pythoniaWorkspace;
      const types = new Set(ws.getAllBlocks(false).map(b => b.type));
      for (const t of ['py_dataclass', 'py_method', 'py_listcomp', 'py_print', 'py_raw']) {
        assert(types.has(t), 'missing block type after import: ' + t + ' (have ' + [...types].join(',') + ')');
      }
      const code = [...document.querySelectorAll('[data-testid=code-line]')].map(l => l.textContent).join('\\n');
      for (const needle of [
        '# سلام از پایتون', 'from dataclasses import dataclass', '@dataclass', 'class Task:', 'title: str',
        'done: bool = False', 'def greet(name: str) -> str:', 'return f"Hello, {name}!"',
        'def squares(n: int) -> list[int]:', '[i * i for i in range(n)]', 'match 1:', 'case 1:',
        'note = "kept as raw code"', 'print(greet("Ada"))', 'print(squares(5))',
      ]) {
        assert(code.includes(needle), 'live code missing: ' + needle);
      }
      const projects = JSON.parse(localStorage.getItem('pythonia.projects'));
      const ir = JSON.parse(localStorage.getItem('pythonia.ir.' + projects[0].id));
      const body = ir.tree[0].body;
      assert(body.some(s => s.kind === 'raw' && s.code.includes('match 1:')), 'match raw statement not stored verbatim');
      assert(body.some(s => s.kind === 'raw' && s.code.includes('case 1:')), 'case raw line missing');
      assert(body.some(s => s.kind === 'classdef' && s.name === 'Task' && s.decorators?.[0] === 'dataclass'), 'Task dataclass not in IR');

      click('[data-testid=run-button]');
      assert(await waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited'), 'imported program did not finish');
      assert(document.querySelector('[data-testid=runner-status]')?.dataset.exit === '0', 'imported program exited with error');
      const out = (document.querySelector('[data-testid=console-output]')?.textContent || '').trim();
      const lines = out.split('\\n').map(l => l.trim());
      assert(lines.includes('Hello, Ada!'), 'greeting output missing: ' + JSON.stringify(lines));
      assert(lines.includes('[0, 1, 4, 9, 16]'), 'squares output missing: ' + JSON.stringify(lines));
      return JSON.stringify(failures);
    })()
  `;
}

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    // dialog screenshot
    const dialog = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage11-import-dialog-${lang}.png`, 1360, 860, {
      evaluate: `
        (async () => {
          document.querySelector('[data-testid=import-open]').click();
          await new Promise(r => setTimeout(r, 300));
          return JSON.stringify(document.querySelector('[data-testid=import-dialog]') ? [] : ['dialog missing']);
        })()
      `,
      waitMs: 1000,
    });
    failures.push(...JSON.parse(dialog.evaluate ?? "[]"));
    if (dialog.errors.length) failures.push(...dialog.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage11-import-dialog-" + lang);

    // full import + workspace + run
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage11-imported-${lang}.png`, 1440, 1150, {
      evaluate: importAndCheck(lang),
      waitMs: 1400,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage11-imported-" + lang);
  }

  // syntax error UI flow (EN)
  const errFlow = `
    (async () => {
      const failures = [];
      const assert = (cond, msg) => { if (!cond) failures.push(msg); };
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const waitUntil = async (fn, ms = 8000) => { const s = Date.now(); while (Date.now() - s < ms) { if (fn()) return true; await wait(100); } return false; };
      document.querySelector('[data-testid=import-open]').click();
      await wait(250);
      ${feedFile("def broken(:\n    pass\n", "broken.py")}
      assert(await waitUntil(() => !!document.querySelector('[data-testid=import-error]')), 'error box did not appear');
      const text = document.querySelector('[data-testid=import-error]')?.textContent || '';
      assert(text.includes('broken.py'), 'error missing file name: ' + text);
      assert(text.includes('line 1'), 'error missing line: ' + text);
      assert(!!document.querySelector('[data-testid=import-retry]'), 'retry button missing');
      assert(!document.querySelector('[data-testid=workspace]'), 'workspace should not open on error');
      return JSON.stringify(failures);
    })()
  `;
  const errRes = await capture(`${base}/?skipTour=1`, "/tmp/import-error.png", 1360, 860, {
    evaluate: errFlow,
    waitMs: 1000,
  });
  failures.push(...JSON.parse(errRes.evaluate ?? "[]"));
  if (errRes.errors.length) failures.push(...errRes.errors.map((e: string) => "pageerror: " + e));
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 11 failures:", failures);
  process.exit(1);
}
console.log("Stage 11 browser flow passed: import dialog -> Python parsed into blocks + Raw Code + comments (EN/FA) -> live code -> runs; syntax error shows friendly line/file message");
