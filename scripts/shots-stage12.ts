#!/usr/bin/env bun
// Stage 12 screenshots + browser checks: template gallery, detail/tour, template project run, packages dialog.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4821);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4821";

const helpers = `
  const failures = [];
  const assert = (cond, msg) => { if (!cond) failures.push(msg); };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 10000) => { const s = Date.now(); while (Date.now() - s < ms) { if (fn()) return true; await wait(90); } return false; };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
`;

function galleryFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=nav-templates]'); await wait(500);
      assert(!!document.querySelector('[data-testid=templates-view]'), 'templates view missing');
      const cards = [...document.querySelectorAll('[data-testid^=template-card-]')];
      assert(cards.length >= 7, 'expected at least 7 template cards, got ' + cards.length);
      assert(!!document.querySelector('[data-testid=template-card-guessing]'), 'guessing template missing');
      ${lang === "fa" ? `assert((document.querySelector('[data-testid=template-card-guessing]')?.textContent || '').includes('بازی حدس عدد'), 'Persian template name missing');` : `assert((document.querySelector('[data-testid=template-card-guessing]')?.textContent || '').includes('Number Guessing Game'), 'English template name missing');`}
      // filter to data category
      click('[data-testid=template-filter-data]'); await wait(200);
      assert(!!document.querySelector('[data-testid=template-card-data-report]'), 'data template missing after filter');
      assert(!document.querySelector('[data-testid=template-card-telegram-bot]'), 'telegram template should be filtered out');
      click('[data-testid=template-filter-all]'); await wait(200);
      // open detail modal and inspect preview
      click('[data-testid=template-details-data-report]'); await wait(250);
      assert(!!document.querySelector('[data-testid=template-detail]'), 'detail modal missing');
      const code = document.querySelector('[data-testid=template-code-preview]')?.textContent || '';
      assert(code.includes('sales = [120, 85, 200, 60, 135]'), 'template code preview wrong: ' + code.slice(0, 120));
      assert(code.includes('Total sales'), 'template output line missing in preview');
      click('[data-testid=template-detail-close]'); await wait(200);
      assert(!document.querySelector('[data-testid=template-detail]'), 'detail modal did not close');
      return JSON.stringify(failures);
    })()
  `;
}

function tourFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=nav-templates]'); await wait(500);
      click('[data-testid=template-tour-guessing]'); await wait(300);
      assert(!!document.querySelector('[data-testid=template-tour-modal]'), 'tour modal missing');
      const title1 = document.querySelector('#tpl-tour-title')?.textContent || '';
      assert(title1.length > 2, 'tour title missing');
      click('[data-testid=template-tour-next]'); await wait(250);
      const title2 = document.querySelector('#tpl-tour-title')?.textContent || '';
      assert(title2 !== title1, 'tour did not advance');
      click('[data-testid=template-tour-back]'); await wait(250);
      assert((document.querySelector('#tpl-tour-title')?.textContent || '') === title1, 'tour back failed');
      click('[data-testid=template-tour-next]'); await wait(250);
      return JSON.stringify(failures);
    })()
  `;
}

function useTemplateFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=nav-templates]'); await wait(500);
      click('[data-testid=template-use-data-report]');
      assert(await waitUntil(() => !!document.querySelector('[data-testid=workspace]') && !!document.querySelector('[data-testid=code-line]')), 'workspace did not open for template');
      await wait(900);
      const code = [...document.querySelectorAll('[data-testid=code-line]')].map(l => l.textContent).join('\\n');
      for (const needle of ['sales = [120, 85, 200, 60, 135]', 'total = sum(sales)', 'average = round(total / len(sales), 1)', 'print(f"Total sales: {total}")', 'print(f"Best day: {best}")']) {
        assert(code.includes(needle), 'template project live code missing: ' + needle);
      }
      click('[data-testid=run-button]');
      assert(await waitUntil(() => document.querySelector('[data-testid=runner-status]')?.dataset.status === 'exited'), 'template program did not finish');
      assert(document.querySelector('[data-testid=runner-status]')?.dataset.exit === '0', 'template program failed');
      const out = (document.querySelector('[data-testid=console-output]')?.textContent || '').trim();
      assert(out.includes('Total sales: 600'), 'total output missing: ' + out);
      assert(out.includes('Average per day: 120'), 'average output missing');
      assert(out.includes('Best day: 200'), 'best output missing');
      assert(out.includes('Days recorded: 5'), 'days output missing');
      return JSON.stringify(failures);
    })()
  `;
}

function packagesFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=start-building]'); await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), ${lang === "fa" ? "'آزمایشگاه بسته‌ها'" : "'Package Lab'"}); await wait(100);
      click('[data-testid=starter-blank]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1200);
      click('[data-testid=packages-open]'); await wait(500);
      assert(!!document.querySelector('[data-testid=packages-dialog]'), 'packages dialog missing');
      assert(!!document.querySelector('.safety-banner'), 'safety warning banner missing');
      assert(!!document.querySelector('[data-testid=package-card-requests]'), 'requests package missing');
      assert(!!document.querySelector('[data-testid=package-card-python-telegram-bot]'), 'telegram package missing');
      assert(await waitUntil(() => (document.querySelector('[data-testid=env-status-badge]')?.textContent || '').length > 2), 'environment status missing');
      assert((document.querySelector('[data-testid=env-status-badge]')?.textContent || '').includes(${lang === "fa" ? "'هنوز'" : "'Not created'"}), 'expected env not created: ' + document.querySelector('[data-testid=env-status-badge]')?.textContent);
      setVal(document.querySelector('[data-testid=packages-search]'), 'telegram'); await wait(250);
      const cards = [...document.querySelectorAll('[data-testid^=package-card-]')];
      assert(cards.length === 1 && cards[0].dataset.testid === 'package-card-python-telegram-bot', 'search did not filter to telegram: ' + cards.map(c => c.dataset.testid).join(','));
      setVal(document.querySelector('[data-testid=packages-search]'), ''); await wait(250);
      click('[data-testid=package-toggle-requests]'); await wait(250);
      click('[data-testid=package-toggle-python-telegram-bot]'); await wait(250);
      click('[data-testid=package-toggle-python-dotenv]'); await wait(250);
      const depsText = document.querySelector('[data-testid=deps-list]')?.textContent || '';
      assert(depsText.includes('requests>=2.31'), 'requests dependency missing: ' + depsText);
      assert(depsText.includes('python-telegram-bot>=21.0'), 'telegram dependency missing: ' + depsText);
      assert(depsText.includes('python-dotenv>=1.0'), 'dotenv dependency missing: ' + depsText);
      const installBtn = document.querySelector('[data-testid=packages-install]');
      assert(!!installBtn && !installBtn.disabled, 'install button should be enabled');
      // scroll to top for screenshot of the dialog header/env/deps
      document.querySelector('[data-testid=packages-dialog]')?.scrollTo(0, 0);
      return JSON.stringify(failures);
    })()
  `;
}

function packagesExportFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=start-building]'); await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), 'Export Deps'); await wait(100);
      click('[data-testid=starter-blank]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1200);
      click('[data-testid=packages-open]'); await wait(500);
      click('[data-testid=package-toggle-requests]'); await wait(200);
      click('[data-testid=package-toggle-python-dotenv]'); await wait(200);
      click('[data-testid=packages-close]'); await wait(250);
      click('[data-testid=export-open]'); await wait(350);
      const rows = [...document.querySelectorAll('[data-testid=export-file-row]')];
      const reqRow = rows.find(r => r.dataset.path === 'requirements.txt');
      assert(!!reqRow, 'requirements.txt missing from export');
      reqRow.click(); await wait(200);
      const reqText = document.querySelector('[data-testid=export-code-preview]')?.textContent || '';
      assert(reqText.includes('requests>=2.31') && reqText.includes('python-dotenv>=1.0'), 'requirements export missing deps: ' + reqText);
      const envRow = rows.find(r => r.dataset.path === '.env.example');
      assert(!!envRow, '.env.example missing when python-dotenv is a dependency');
      envRow.click(); await wait(200);
      const envText = document.querySelector('[data-testid=export-code-preview]')?.textContent || '';
      assert(envText.includes('Never commit .env'), '.env.example content missing warning');
      click('[data-testid=export-close]'); await wait(200);
      return JSON.stringify(failures);
    })()
  `;
}

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const specs: Array<[string, number, number, string]> = [
      [`stage12-templates-${lang}`, 1360, 900, galleryFlow(lang)],
      [`stage12-tour-${lang}`, 1360, 900, tourFlow(lang)],
      [`stage12-template-workspace-${lang}`, 1440, 1100, useTemplateFlow(lang)],
    ];
    specs.push([`stage12-packages-${lang}`, 1440, 1100, packagesFlow(lang)]);
    for (const [name, w, h, flow] of specs) {
      const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/${name}.png`, w, h, {
        evaluate: flow,
        waitMs: 1500,
      });
      failures.push(...JSON.parse(res.evaluate ?? "[]"));
      if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
      console.log("saved", name);
    }
    const exportRes = await capture(`${base}/?skipTour=1&lang=${lang}`, `/tmp/stage12-export-${lang}.png`, 1440, 1000, {
      evaluate: packagesExportFlow(lang),
      waitMs: 1200,
    });
    failures.push(...JSON.parse(exportRes.evaluate ?? "[]"));
    if (exportRes.errors.length) failures.push(...exportRes.errors.map((e: string) => "pageerror: " + e));
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 12 failures:", failures);
  process.exit(1);
}
console.log("Stage 12 browser flow passed: gallery cards/filter/detail/code preview/tour in EN+FA, template instantiated + live code + run output, packages dialog catalog/search/add deps -> export requirements");
