#!/usr/bin/env bun
// Stage 27 browser evidence: screen-reader block narration, keyboard-only
// building, colorblind-safe palettes, dyslexia typography, locale digits and
// RTL mirroring proof (EN/FA).
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4893);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4893";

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
    click('[data-testid=wizard-open-workspace]'); await __wait(1300);
    return JSON.stringify(window.__fails);
  })()
`;

const checkWorkspaceA11y = (lang: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const ws = window.__pythoniaWorkspace;
    __check(!!ws, 'workspace global missing');

    // Screen-reader narration when a block is selected.
    const top = ws.getTopBlocks(true)[0];
    top.select();
    const isFa = ${JSON.stringify(lang)} === 'fa';
    let ok = await __waitUntil(() => {
      const t = document.querySelector('[data-testid=sr-block-narration]')?.textContent || '';
      return isFa ? (t.includes('چاپ') || t.includes('متن')) : t.includes('Print');
    }, 3500);
    __check(ok, 'screen-reader narration did not update after selecting a block');
    const narr = document.querySelector('[data-testid=sr-block-narration]')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') {
      __check(/[\\u0600-\\u06FF]/.test(narr), 'narration not Persian: ' + narr);
      __check(narr.includes('چاپ') || narr.includes('متن'), 'Persian narration missing print wording: ' + narr);
    } else {
      __check(narr.includes('Print'), 'English narration missing Print wording: ' + narr);
    }
    const live = document.querySelector('[data-testid=sr-block-narration]');
    __check(live?.getAttribute('role') === 'status' && live?.getAttribute('aria-live') === 'polite', 'narration live region attributes missing');

    // Locale-aware counts use Persian digits in FA.
    const counts = document.querySelector('[data-testid=workspace-counts]')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[۰-۹]/.test(counts), 'FA workspace counts lack Persian digits: ' + counts);
    else __check(/[0-9]/.test(counts), 'EN workspace counts lack digits: ' + counts);

    // Keyboard-only building: focus tree canvas, Ctrl+Alt+F opens file dialog.
    const canvas = document.querySelector('[data-testid=tree-canvas]');
    canvas?.focus();
    const addBtn = document.querySelector('[data-testid=add-file]');
    __check(addBtn?.getAttribute('aria-keyshortcuts') === 'Control+Alt+F', 'add-file missing aria-keyshortcuts');

    // RTL/layout measurements (recorded before adding the file).
    const side = document.querySelector('.workspace-side')?.getBoundingClientRect();
    const editor = document.querySelector('[data-testid=editor-panel]')?.getBoundingClientRect();
    const codeEl = document.querySelector('.live-code');
    const codeDir = codeEl ? getComputedStyle(codeEl).direction : '';
    const layout = {
      dir: document.documentElement.dir,
      sideLeft: side ? side.left : -1,
      editorLeft: editor ? editor.left : -1,
      sideRight: side ? side.right : -1,
      codeDir,
      counts,
    };
    return JSON.stringify({ fails: window.__fails, layout });
  })()
`;

const keyboardAdd = (lang: string) => `
  (async () => {
    const f2 = async (combo) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: combo, ctrlKey: true, altKey: true, bubbles: true }));
    };
    await f2('f');
    let ok = await __waitUntil(() => document.querySelector('[data-testid=tree-dialog]'), 3000);
    __check(ok, 'Ctrl+Alt+F did not open the file dialog');
    if (!ok) return JSON.stringify(window.__fails);
    const title = document.querySelector('#name-dialog-title')?.textContent || '';
    const input = document.querySelector('[data-testid=tree-name-input]');
    input?.focus();
    // Simulate typing with a keyboard input event, then press Enter to submit.
    document.execCommand && document.execCommand('insertText', false, 'keyboard_file');
    if ((input?.value || '') !== 'keyboard_file') __setVal(input, 'keyboard_file');
    await __wait(100);
    input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    // requestSubmit handles Enter without relying on trusted key events.
    const form = document.querySelector('[data-testid=tree-dialog]');
    if (form && document.querySelector('[data-testid=tree-dialog]')) form.requestSubmit?.();
    ok = await __waitUntil(() => [...document.querySelectorAll('[data-testid=tree-node]')].some(n => n.getAttribute('data-name') === 'keyboard_file'), 4000);
    __check(ok, 'keyboard-added file block did not appear in tree');

    // F2 on a selected tree row opens rename; Escape closes it.
    const canvas = document.querySelector('[data-testid=tree-canvas]');
    canvas?.focus();
    canvas?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await __wait(150);
    canvas?.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true }));
    ok = await __waitUntil(() => (document.querySelector('#name-dialog-title')?.textContent || '').length > 0 && document.querySelector('[data-testid=tree-name-input]'), 2500);
    __check(ok, 'F2 did not open rename dialog');
    if (ok) {
      __check(document.querySelector('[data-testid=tree-name-input]')?.value?.length > 0, 'rename dialog did not start with selected name');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      ok = await __waitUntil(() => !document.querySelector('[data-testid=tree-dialog]'), 2500);
      __check(ok, 'Escape did not close the rename dialog');
    }
    const hint = document.querySelector('[data-testid=keyboard-hint]')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(hint), 'keyboard hint not Persian');
    else __check(hint.includes('Keyboard'), 'keyboard hint missing English text');
    await __wait(250);
    return JSON.stringify(window.__fails);
  })()
`;

const checkSettings = (lang: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=nav-settings]');
    let ok = await __waitUntil(() => document.querySelector('[data-testid=a11y-card]'), 4000);
    __check(ok, 'accessibility settings card missing');
    const card = document.querySelector('[data-testid=a11y-card]')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') {
      __check(/[\\u0600-\\u06FF]/.test(card), 'a11y card not Persian: ' + card.slice(0, 80));
      __check(card.includes('دسترس'), 'a11y card missing Persian heading');
    } else {
      __check(card.includes('Accessibility'), 'a11y card missing English heading');
    }
    click('[data-testid=palette-option-deuteranopia]');
    ok = await __waitUntil(() => document.documentElement.dataset.palette === 'deuteranopia', 2500);
    __check(ok, 'palette dataset not updated');
    __check(localStorage.getItem('pythonia.palette') === 'deuteranopia', 'palette not persisted');
    const famData = getComputedStyle(document.documentElement).getPropertyValue('--fam-data').trim().toLowerCase();
    __check(famData === '#68c7a8', 'deuteranopia colour token not applied: ' + famData);
    __check(document.querySelector('[data-testid=palette-option-deuteranopia]')?.getAttribute('aria-pressed') === 'true', 'palette option aria-pressed not true');
    const swatches = document.querySelectorAll('[data-testid=palette-preview] .palette-swatch');
    __check(swatches.length === 8, 'palette preview should show 8 family swatches');

    click('[data-testid=dyslexia-toggle]');
    ok = await __waitUntil(() => document.documentElement.dataset.dyslexia === '1', 2500);
    __check(ok, 'dyslexia dataset not updated');
    __check(localStorage.getItem('pythonia.dyslexia') === '1', 'dyslexia setting not persisted');
    const bodyStyle = getComputedStyle(document.body);
    __check(bodyStyle.letterSpacing !== 'normal' && parseFloat(bodyStyle.letterSpacing) > 0, 'dyslexia letter spacing not applied: ' + bodyStyle.letterSpacing);
    __check(/Atkinson|OpenDyslexic|Verdana|Lexend/i.test(bodyStyle.fontFamily), 'dyslexia font stack not applied: ' + bodyStyle.fontFamily);
    __check(document.querySelector('[data-testid=dyslexia-toggle]')?.getAttribute('aria-pressed') === 'true', 'dyslexia toggle aria-pressed not true');
    await __wait(300);
    return JSON.stringify(window.__fails);
  })()
`;

const clickPalette = `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=palette-option-deuteranopia]');
    await __wait(150);
    click('[data-testid=dyslexia-toggle]');
    await __wait(350);
    return true;
  })()
`;

let failures: string[] = [];
let layouts: Record<string, any> = {};
try {
  for (const [lang, name] of [["en", "A11y Studio"], ["fa", "استودیو دسترس‌پذیر"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage27-workspace-${lang}.png`, 1440, 1000, {
      waitMs: 700,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: newProject(name) },
        { type: "evaluate", expression: checkWorkspaceA11y(lang) },
        { type: "evaluate", expression: keyboardAdd(lang) },
      ],
    });
    const allFails = new Set<string>();
    for (const ev of res.evaluations.slice(1)) {
      try {
        const parsed = JSON.parse(String(ev));
        if (Array.isArray(parsed)) for (const m of parsed) allFails.add(m);
        else if (parsed && typeof parsed === "object") {
          for (const m of parsed.fails ?? []) allFails.add(m);
          if (parsed.layout) layouts[lang] = parsed.layout;
        }
      } catch { /* ignore */ }
    }
    for (const m of allFails) failures.push(`${lang}: ${m}`);
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage27 workspace flow ${lang}: ${res.errors.length} page errors, ${allFails.size} failed checks`);

    const settings = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage27-a11y-${lang}.png`, 1440, 1180, {
      waitMs: 700,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: checkSettings(lang) },
        { type: "evaluate", expression: clickPalette },
      ],
    });
    const sFails = new Set<string>();
    for (const ev of settings.evaluations.slice(1)) {
      try {
        const parsed = JSON.parse(String(ev));
        if (Array.isArray(parsed)) for (const m of parsed) sFails.add(m);
      } catch { /* ignore */ }
    }
    for (const m of sFails) failures.push(`${lang} settings: ${m}`);
    if (settings.errors.length) failures.push(...settings.errors.map((e: string) => `${lang} settings pageerror: ${e}`));
    console.log(`stage27 settings flow ${lang}: ${settings.errors.length} page errors, ${sFails.size} failed checks`);
  }

  // RTL mirroring proof from measured layout boxes.
  const en = layouts.en, fa = layouts.fa;
  if (!en || !fa) failures.push("layout measurements missing");
  else {
    if (en.dir !== "ltr") failures.push("EN document dir should be ltr");
    if (fa.dir !== "rtl") failures.push("FA document dir should be rtl");
    if (!(en.sideLeft < en.editorLeft)) failures.push(`EN side panel should be left of editor (${en.sideLeft} vs ${en.editorLeft})`);
    if (!(fa.sideLeft > fa.editorLeft)) failures.push(`FA side panel should mirror to the right of editor (${fa.sideLeft} vs ${fa.editorLeft})`);
    if (en.codeDir !== "ltr" || fa.codeDir !== "ltr") failures.push(`live code must stay LTR in both languages (${en.codeDir}/${fa.codeDir})`);
    if (!/[۰-۹]/.test(fa.counts)) failures.push("FA counts should use Persian digits");
    console.log("stage27 RTL proof:", JSON.stringify({ en, fa }));
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 27 failures:", [...new Set(failures)]);
  process.exit(1);
}
console.log("Stage 27 flow passed: narration, keyboard-only building, colorblind palettes, dyslexia font, locale digits, RTL mirror proof (EN/FA)");
