#!/usr/bin/env bun
// Stage 01 screenshots: tour, wizard, success + real end-to-end UI flow assertion.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const port = 4711;
const server = startServer(port);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${port}`;

async function shot(name: string, route: string, extra: Parameters<typeof capture>[4] = {}) {
  await capture(`${base}${route}`, `docs/screenshots/${name}.png`, 1280, 820, extra);
  console.log("saved", name);
}

const fillName = (value: string, thenClick: string) => `
  (() => {
    const inp = document.querySelector('[data-testid=wizard-name]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(inp, ${JSON.stringify(value)});
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => document.querySelector(${JSON.stringify(thenClick)})?.click(), 200);
    return true;
  })()
`;

try {
  await shot("stage01-home-en", "/?skipTour=1");
  await shot("stage01-home-fa", "/?skipTour=1&lang=fa");
  await shot("stage01-tour-en", "/?tour=1");
  await shot("stage01-tour-fa", "/?tour=1&lang=fa");
  await shot("stage01-wizard-en", "/?wizard=1&skipTour=1");
  await shot("stage01-wizard-fa", "/?wizard=1&skipTour=1&lang=fa");
  await shot("stage01-success-en", "/?wizard=1&skipTour=1", {
    evaluate: fillName("My First App", "[data-testid=wizard-create]"),
    waitMs: 1200,
  });
  await shot("stage01-success-fa", "/?wizard=1&skipTour=1&lang=fa", {
    evaluate: fillName("پروژه اول من", "[data-testid=wizard-create]"),
    waitMs: 1200,
  });
} finally {
  server.stop(true);
}

// ----- UI flow assertions (real browser) -----
const port2 = 4712;
const server2 = startServer(port2);
let failures: string[] = [];
try {
  const res = await capture(`http://127.0.0.1:${port2}/?skipTour=1`, "/tmp/opencode/e2e-stage01.png", 1280, 820, {
    evaluate: `
      (async () => {
        const failures = [];
        const assert = (cond, msg) => { if (!cond) failures.push(msg); };
        document.querySelector('[data-testid=start-building]').click();
        await new Promise(r => setTimeout(r, 250));
        const name = document.querySelector('[data-testid=wizard-name]');
        assert(!!name, 'wizard did not open');
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
        document.querySelector('[data-testid=wizard-create]').click();
        await new Promise(r => setTimeout(r, 200));
        assert(!!document.querySelector('[data-testid=wizard-error]'), 'empty name had no error');
        setter.call(name, 'bad/name'); name.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(r => setTimeout(r, 150));
        document.querySelector('[data-testid=wizard-create]').click();
        await new Promise(r => setTimeout(r, 200));
        assert(!!document.querySelector('[data-testid=wizard-error]'), 'bad chars had no error');
        setter.call(name, 'پروژه آزمایشی'); name.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(r => setTimeout(r, 150));
        document.querySelector('[data-testid=wizard-create]').click();
        await new Promise(r => setTimeout(r, 300));
        assert(!!document.querySelector('[data-testid=wizard-done]'), 'success screen missing');
        document.querySelector('[data-testid=wizard-open-workspace]').click();
        await new Promise(r => setTimeout(r, 250));
        assert(!!document.querySelector('[data-testid=nav-home]'), 'nav missing');
        document.querySelector('[data-testid=nav-home]').click();
        await new Promise(r => setTimeout(r, 250));
        assert(!!document.querySelector('[data-testid=projects-grid]')?.textContent?.includes('پروژه آزمایشی'), 'project card missing');
        document.querySelector('[data-testid=start-building]').click();
        await new Promise(r => setTimeout(r, 250));
        const name2 = document.querySelector('[data-testid=wizard-name]');
        assert(!!name2, 'second wizard did not open');
        setter.call(name2, 'پروژه آزمایشی'); name2.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(r => setTimeout(r, 150));
        document.querySelector('[data-testid=wizard-create]').click();
        await new Promise(r => setTimeout(r, 200));
        assert(!!document.querySelector('[data-testid=wizard-error]'), 'duplicate name had no error');
        return JSON.stringify(failures);
      })()
    `,
    waitMs: 900,
  });
  failures = JSON.parse(res.evaluate ?? "[]");
} finally {
  server2.stop(true);
}
if (failures.length) {
  console.error("UI flow failures:", failures);
  process.exit(1);
}
console.log("UI flow passed: wizard validation (empty, bad chars, duplicate), Persian project creation, navigation");
