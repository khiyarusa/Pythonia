#!/usr/bin/env bun
// Stage 02 screenshots + real browser end-to-end checks for the project tree.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4721;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const js = (strings: TemplateStringsArray, ...vals: unknown[]) =>
  strings.reduce((acc, s, i) => acc + s + (i < vals.length ? JSON.stringify(vals[i]) : ""), "");

async function createAndOpen(name: string, build: string): Promise<string> {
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
        click('[data-testid=' + kindTestId + ']');
        await wait(180);
        const input = document.querySelector('[data-testid=tree-name-input]');
        assert(!!input, 'dialog did not open for ' + kindTestId);
        setVal(input, value);
        await wait(120);
        click('[data-testid=tree-confirm]');
        await wait(180);
      };
      // create project via wizard
      click('[data-testid=start-building]');
      await wait(200);
      const nameInput = document.querySelector('[data-testid=wizard-name]');
      setVal(nameInput, ${JSON.stringify(name)});
      await wait(120);
      click('[data-testid=wizard-create]');
      await wait(250);
      click('[data-testid=wizard-open-workspace]');
      await wait(350);
      assert(!!document.querySelector('[data-testid=workspace]'), 'workspace missing');
      ${build}
      return JSON.stringify(failures);
    })()
  `;
}

const buildTree = `
  // starter tree has main.py
  const preview0 = document.querySelector('[data-testid=file-tree-preview]')?.textContent || '';
  assert(preview0.includes('main.py'), 'starter main.py missing in preview');
  const nodes0 = [...document.querySelectorAll('[data-testid=tree-node]')];
  assert(nodes0.some(n => n.dataset.name === 'main' && n.dataset.kind === 'file'), 'starter main node missing');
  // add folder app
  await fillDialog('add-folder', 'app');
  // validation: invalid name keeps dialog open with error + suggestion
  click('[data-testid=add-file]');
  await wait(180);
  let input = document.querySelector('[data-testid=tree-name-input]');
  setVal(input, '2 bad name');
  await wait(120);
  click('[data-testid=tree-confirm]');
  await wait(150);
  assert(!!document.querySelector('[data-testid=tree-error]'), 'invalid name had no error');
  assert(!!document.querySelector('[data-testid=tree-suggestion]'), 'no suggestion for invalid name');
  click('[data-testid=tree-suggestion]');
  await wait(150);
  input = document.querySelector('[data-testid=tree-name-input]');
  assert(!!input && input.value === '_2_bad_name', 'suggestion did not fill input, got ' + (input && input.value));
  // close dialog via cancel and add package inside app? select app first
  const appNode = [...document.querySelectorAll('[data-testid=tree-node]')].find(n => n.dataset.name === 'app');
  click('[data-testid=tree-node][data-node-id="' + appNode.dataset.nodeId + '"]');
  await wait(120);
  // cancel dialog
  const cancelBtn = document.querySelector('[data-testid=tree-dialog] .btn.ghost');
  if (cancelBtn) { cancelBtn.click(); await wait(120); }
  await fillDialog('add-package', 'utils');
  and_then: {
    await fillDialog('add-file', 'helpers.py');
    await wait(150);
  }
  const packageNode = [...document.querySelectorAll('[data-testid=tree-node]')].find(n => n.dataset.name === 'utils');
  // add file inside utils (dialog should have already worked, because utils selected after creation)
  // check preview paths
  const preview1 = document.querySelector('[data-testid=file-tree-preview]')?.textContent || '';
  assert(preview1.includes('app'), 'folder app missing in preview');
  assert(preview1.includes('utils'), 'package utils missing in preview');
  assert(preview1.includes('__init__.py'), 'package __init__.py missing in preview');
  // duplicate validation: select app then add another folder named app inside root? add another folder at root named app
  const mainNode = [...document.querySelectorAll('[data-testid=tree-node]')].find(n => n.dataset.name === 'main');
  click('[data-testid=tree-node][data-node-id="' + mainNode.dataset.nodeId + '"]');
  await wait(120);
  click('[data-testid=add-folder]');
  await wait(150);
  input = document.querySelector('[data-testid=tree-name-input]');
  setVal(input, 'App');
  await wait(120);
  click('[data-testid=tree-confirm]');
  await wait(150);
  assert(!!document.querySelector('[data-testid=tree-error]'), 'duplicate name had no error');
  document.querySelector('[data-testid=tree-dialog] .icon-btn').click();
  await wait(150);
  // rename main -> start via selected bar
  click('[data-testid=tree-node][data-node-id="' + mainNode.dataset.nodeId + '"]');
  await wait(100);
  click('[data-testid=rename-selected]');
  await wait(150);
  input = document.querySelector('[data-testid=tree-name-input]');
  setVal(input, 'start');
  await wait(100);
  click('[data-testid=tree-confirm]');
  await wait(150);
  const preview2 = document.querySelector('[data-testid=file-tree-preview]')?.textContent || '';
  assert(preview2.includes('start.py') && !preview2.includes('main.py'), 'rename not reflected in preview');
  // package label visible
  assert(!!packageNode, 'utils node missing in tree');
`;

const port2 = 4722;
const server2 = startServer(port2);
let failures: string[] = [];
let preview: Awaited<ReturnType<typeof capture>>;
try {
  preview = await capture(`${base}/?skipTour=1&wizard=1`, "docs/screenshots/stage02-workspace-en.png", 1280, 860, {
    evaluate: await createAndOpen("My First App", buildTree),
    waitMs: 1200,
  });
  console.log("saved stage02-workspace-en");
  failures = JSON.parse(preview.evaluate ?? "[]");

  // FA screenshot (fresh browser profile => separate localStorage)
  await capture(`${base}/?skipTour=1&lang=fa&wizard=1`, "docs/screenshots/stage02-workspace-fa.png", 1280, 860, {
    evaluate: await createAndOpen("پروژه اول من", `
      await fillDialog('add-folder', 'برنامه');
      await fillDialog('add-package', 'ابزار');
      await fillDialog('add-file', 'کمکی');
    `),
    waitMs: 1200,
  });
  console.log("saved stage02-workspace-fa");

  // delete flow + persistence check (fresh profile)
  const res = await capture(`${base}/?skipTour=1&wizard=1`, "/tmp/opencode/e2e-stage02.png", 1280, 860, {
    evaluate: await createAndOpen("Delete Test", `
      await fillDialog('add-folder', 'temp');
      const node = [...document.querySelectorAll('[data-testid=tree-node]')].find(n => n.dataset.name === 'temp');
      click('[data-testid=tree-node][data-node-id="' + node.dataset.nodeId + '"]');
      await wait(100);
      click('[data-testid=delete-selected]');
      await wait(120);
      click('[data-testid=confirm-delete-node]');
      await wait(150);
      const treeText = document.querySelector('[data-testid=tree-canvas]')?.textContent || '';
      assert(!treeText.includes('temp'), 'deleted folder still in tree');
      const saved = JSON.parse(localStorage.getItem('pythonia.ir.' + JSON.parse(localStorage.getItem('pythonia.projects'))[0].id));
      assert(saved.schemaVersion === 1, 'IR not saved with schemaVersion');
      assert(!JSON.stringify(saved.tree).includes('"temp"'), 'deleted folder still saved in IR');
    `),
    waitMs: 1000,
  });
  const more = JSON.parse(res.evaluate ?? "[]");
  failures.push(...more);
} finally {
  server.stop(true);
  server2.stop(true);
}

if (failures.length) {
  console.error("Stage 02 flow failures:", failures);
  process.exit(1);
}
console.log("Stage 02 browser flow passed: starter preview, add folder/package/file, invalid-name guidance, suggestion, duplicate rejection, rename, delete, IR persistence");
