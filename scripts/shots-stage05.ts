#!/usr/bin/env bun
// Stage 05 screenshots + browser checks for export dialog, zip and single-file downloads.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4751);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4751";

function flow(name: string, packageName: string, fileName: string, extra = ""): string {
  return `
    (async () => {
      const failures = [];
      const assert = (cond, msg) => { if (!cond) failures.push(msg); };
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const setVal = (el, v) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
      const fillDialog = async (kindTestId, value) => {
        click('[data-testid=' + kindTestId + ']'); await wait(180);
        setVal(document.querySelector('[data-testid=tree-name-input]'), value); await wait(120);
        click('[data-testid=tree-confirm]'); await wait(250);
      };
      click('[data-testid=start-building]'); await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), ${JSON.stringify(name)}); await wait(100);
      click('[data-testid=starter-data]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1200);
      await fillDialog('add-package', ${JSON.stringify(packageName)});
      await fillDialog('add-file', ${JSON.stringify(fileName)});
      click('[data-testid=export-open]'); await wait(350);
      assert(!!document.querySelector('[data-testid=export-dialog]'), 'export dialog did not open');
      const rows = [...document.querySelectorAll('[data-testid=export-file-row]')];
      const paths = rows.map(r => r.dataset.path);
      assert(paths.includes('main.py'), 'main.py missing from export list: ' + paths);
      assert(paths.includes('README.md') && paths.includes('pyproject.toml') && paths.includes('requirements.txt') && paths.includes('.gitignore'), 'metadata files missing: ' + paths);
      assert(paths.some(p => p.endsWith('/__init__.py')), 'package __init__.py missing: ' + paths);
      assert(paths.some(p => p.endsWith('.py') && p !== 'main.py' && !p.endsWith('__init__.py')), 'new file missing: ' + paths);
      const mainRow = rows.find(r => r.dataset.path === 'main.py');
      mainRow.click(); await wait(200);
      const code = document.querySelector('[data-testid=export-code-preview]')?.textContent || '';
      assert(code.includes('numbers = [3, 1, 4, 1, 5]'), 'code preview missing list line: ' + code);
      assert(code.includes('for number in numbers:'), 'code preview missing for loop');
      assert(code.includes('print(f"Total: {total}")'), 'code preview missing print');
      const readmeRow = rows.find(r => r.dataset.path === 'README.md');
      readmeRow.click(); await wait(150);
      const readme = document.querySelector('[data-testid=export-code-preview]')?.textContent || '';
      assert(readme.includes('# ') && readme.includes('python main.py'), 'README preview wrong');
      mainRow.click(); await wait(150);

      // capture downloads
      window.__downloads = [];
      const origCreate = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => { window.__lastBlob = blob; window.__lastBlobText = null; blob.text().then(t => { window.__lastBlobText = t; }); window.__lastBlobBuf = blob.arrayBuffer(); return 'blob:captured'; };
      URL.revokeObjectURL = () => {};
      const origClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { window.__downloads.push({ name: this.download, href: this.href }); };
      ${extra}
      return JSON.stringify(failures);
    })()
  `;
}

let failures: string[] = [];
try {
  for (const [lang, name, pkg, file] of [["en", "My Export App", "utils", "tools"], ["fa", "پروژه خروجی", "ابزار", "کمکی"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}&wizard=1`, `docs/screenshots/stage05-export-${lang}.png`, 1360, 940, {
      evaluate: flow(name, pkg, file),
      waitMs: 1500,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage05-export-" + lang);
  }

  const e2e = await capture(`${base}/?skipTour=1&wizard=1`, "/tmp/opencode/e2e-stage05.png", 1360, 940, {
    evaluate: flow("Download Test", "pkg", "mod", `
      click('[data-testid=export-zip]');
      await wait(350);
      assert(window.__downloads.length === 1, 'zip download not triggered');
      assert(window.__downloads[0].name.endsWith('.zip'), 'zip filename wrong: ' + window.__downloads[0].name);
      const buf = new Uint8Array(await window.__lastBlobBuf);
      assert(buf.length > 300, 'zip too small: ' + buf.length);
      assert(buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04, 'not a zip header');
      click('[data-testid=export-single]');
      await wait(350);
      assert(window.__downloads.length === 2, 'single download not triggered');
      assert(window.__downloads[1].name === 'main.py', 'single filename wrong: ' + window.__downloads[1].name);
      assert((window.__lastBlobText || '').includes('numbers = [3, 1, 4, 1, 5]'), 'single file content wrong');
      click('[data-testid=export-close]'); await wait(200);
      assert(!document.querySelector('[data-testid=export-dialog]'), 'export dialog did not close');
    `),
    waitMs: 1500,
  });
  failures.push(...JSON.parse(e2e.evaluate ?? "[]"));
  if (e2e.errors.length) failures.push(...e2e.errors.map((e: string) => "pageerror: " + e));
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 05 failures:", failures);
  process.exit(1);
}
console.log("Stage 05 browser flow passed: export list mirrors blocks + metadata (EN/FA), code preview, real ZIP download with PK header, single-file download, dialog close");
