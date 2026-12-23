#!/usr/bin/env bun
// Stage 30 evidence: decluttered workspace (More tools + collapsible preview) EN/FA.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4890;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

const setup = `
  (async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    click('[data-testid=start-building]'); await wait(250);
    setVal(document.querySelector('[data-testid=wizard-name]'), 'First App'); await wait(100);
    click('[data-testid=starter-hello]'); await wait(100);
    click('[data-testid=wizard-create]'); await wait(250);
    click('[data-testid=wizard-open-workspace]'); await wait(1000);
    const openMore = document.querySelector('[data-testid=more-tools]');
    const openPreview = document.querySelector('[data-testid=preview-disclosure]');
    return JSON.stringify({ moreClosed: !openMore?.open, previewClosed: !openPreview?.open, toolButtons: document.querySelectorAll('.more-tools-grid button').length });
  })()
`;

try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage30-workspace-${lang}.png`, 1440, 1000, {
      waitMs: 700,
      steps: [{ type: "evaluate", expression: setup }],
    });
    const state = JSON.parse(String(res.evaluations[0] ?? "{}"));
    if (!state.moreClosed || !state.previewClosed || state.toolButtons !== 11) {
      throw new Error(`stage30 state wrong for ${lang}: ${JSON.stringify(state)}`);
    }
    if (res.errors.length) throw new Error(`stage30 ${lang} pageerror: ${res.errors.join("; ")}`);
    console.log(`stage30 workspace ${lang}: collapsed disclosures OK, 11 tools preserved`);
  }
} finally {
  server.stop(true);
}
