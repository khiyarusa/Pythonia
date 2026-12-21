#!/usr/bin/env bun
// Stage 17 screenshots + browser checks: signed gallery, ratings, moderation, publish, remix lineage.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";

const server = startServer(4871);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4871";

const helpers = `
  const failures = [];
  const assert = (cond, msg) => { if (!cond) failures.push(msg); };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 12000) => { const s = Date.now(); while (Date.now() - s < ms) { if (fn()) return true; await wait(100); } return false; };
  const setVal = (el, v) => { const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
`;

function galleryFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=nav-gallery]'); await wait(600);
      assert(!!document.querySelector('[data-testid=gallery-view]'), 'gallery view missing');
      assert(document.querySelectorAll('[data-testid^="gallery-card-"]').length >= 7, 'official gallery cards missing');
      assert(await waitUntil(() => {
        const badges = [...document.querySelectorAll('[data-testid^="gallery-sig-"]')];
        return badges.length >= 7 && badges.every(b => b.dataset.status === 'verified');
      }), 'official signatures did not verify');
      const greeter = document.querySelector('[data-testid="gallery-card-official:greeter"]');
      assert(!!greeter, 'greeter card missing');
      assert((greeter?.textContent || '').length > 20, 'greeter card content missing');
      assert(!!document.querySelector('[data-testid="gallery-sig-official:greeter"]')?.textContent?.includes(${lang === "fa" ? "'امضاشده'" : "'Signed'"}), 'signed badge text missing');
      return JSON.stringify(failures);
    })()
  `;
}

function publishDialogFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      click('[data-testid=start-building]'); await wait(220);
      setVal(document.querySelector('[data-testid=wizard-name]'), ${lang === "fa" ? "'پروژه نمایشگاه'" : "'Gallery Demo'"}); await wait(100);
      click('[data-testid=starter-hello]'); await wait(100);
      click('[data-testid=wizard-create]'); await wait(250);
      click('[data-testid=wizard-open-workspace]'); await wait(1200);
      click('[data-testid=nav-gallery]'); await wait(500);
      click('[data-testid=gallery-publish]'); await wait(300);
      assert(!!document.querySelector('[data-testid=publish-dialog]'), 'publish dialog missing');
      setVal(document.querySelector('[data-testid=publish-title-input]'), ${lang === "fa" ? "'برنامه اشتراکی من'" : "'My Shared App'"}); await wait(100);
      setVal(document.querySelector('[data-testid=publish-desc]'), ${lang === "fa" ? "'یک پروژه کوچک برای اشتراک‌گذاری'" : "'A tiny project to share with everyone'"}); await wait(100);
      setVal(document.querySelector('[data-testid=publish-author]'), 'Tester'); await wait(100);
      setVal(document.querySelector('[data-testid=publish-tags]'), 'demo, greeting'); await wait(150);
      return JSON.stringify(failures);
    })()
  `;
}

const interactionFlow = `
  (async () => {
    ${helpers}
    // create a project to share
    click('[data-testid=start-building]'); await wait(220);
    setVal(document.querySelector('[data-testid=wizard-name]'), 'Seed Project'); await wait(100);
    click('[data-testid=starter-hello]'); await wait(100);
    click('[data-testid=wizard-create]'); await wait(250);
    click('[data-testid=wizard-open-workspace]'); await wait(1200);
    click('[data-testid=nav-gallery]'); await wait(500);
    assert(await waitUntil(() => {
      const badges = [...document.querySelectorAll('[data-testid^="gallery-sig-"]')];
      return badges.length >= 7 && badges.every(b => b.dataset.status === 'verified');
    }), 'signatures did not verify');

    // rating an official item
    const beforeSummary = document.querySelector('[data-testid="gallery-card-official:greeter"] [data-testid=gallery-rating-summary]')?.textContent || '';
    click('[data-testid="rate-official:greeter-5"]'); await wait(250);
    const afterSummary = document.querySelector('[data-testid="gallery-card-official:greeter"] [data-testid=gallery-rating-summary]')?.textContent || '';
    assert(afterSummary !== beforeSummary, 'rating did not update summary: ' + afterSummary);
    assert(document.querySelector('[data-testid="rate-official:greeter-5"]')?.classList.contains('active'), 'star not active');

    // reporting hides item, toggle shows it again, unreport restores
    click('[data-testid="report-official:guessing"]'); await wait(250);
    assert(!!document.querySelector('[data-testid=gallery-notice]'), 'report notice missing');
    assert(!document.querySelector('[data-testid="gallery-card-official:guessing"]'), 'reported item should be hidden');
    assert(!!document.querySelector('[data-testid=gallery-toggle-reported]'), 'reported toggle missing');
    click('[data-testid=gallery-toggle-reported]'); await wait(250);
    assert(!!document.querySelector('[data-testid="gallery-card-official:guessing"]'), 'reported item not shown after toggle');
    // unreport via card button (card shows reported state, report button replaced by unreport button)
    const guessCard = document.querySelector('[data-testid="gallery-card-official:guessing"]');
    const unreportBtn = [...guessCard.querySelectorAll('button')].find(b => !b.dataset.testid && b.textContent.includes('Undo'));
    assert(!!unreportBtn, 'unreport button missing');
    unreportBtn.click(); await wait(200);
    assert(!document.querySelector('[data-testid=gallery-toggle-reported]'), 'reported toggle should disappear after unreport');

    // publish a community project
    click('[data-testid=gallery-publish]'); await wait(300);
    setVal(document.querySelector('[data-testid=publish-title-input]'), 'My Shared App'); await wait(80);
    setVal(document.querySelector('[data-testid=publish-desc]'), 'A tiny greeting project'); await wait(80);
    setVal(document.querySelector('[data-testid=publish-author]'), 'Tester'); await wait(80);
    setVal(document.querySelector('[data-testid=publish-tags]'), 'greeting, demo'); await wait(120);
    click('[data-testid=publish-submit]'); await wait(400);
    assert(!!document.querySelector('[data-testid=gallery-notice]'), 'publish success notice missing');
    click('[data-testid=gallery-filter-community]'); await wait(300);
    const cards = [...document.querySelectorAll('[data-testid^="gallery-card-community_"]')];
    const myCard = cards.find(c => (c.textContent || '').includes('My Shared App'));
    assert(!!myCard, 'published community card missing: ' + cards.map(c => c.textContent?.slice(0, 40)).join('|'));
    const myId = myCard.dataset.id;
    assert(!!myCard.querySelector('[data-testid=gallery-community-badge]'), 'community badge missing');
    assert((myCard.textContent || '').includes('Tester'), 'author missing');
    assert((myCard.textContent || '').includes('greeting'), 'tag missing');
    // rate the community item
    myCard.querySelector('[data-testid="rate-' + myId + '-4"]').click(); await wait(250);
    assert((document.querySelector('[data-testid="gallery-card-' + myId + '"] [data-testid=gallery-rating-summary]')?.textContent || '').includes('(1)'), 'community rating count missing');

    // remix community item -> workspace with lineage pill
    click('[data-testid="remix-' + myId + '"]');
    assert(await waitUntil(() => !!document.querySelector('[data-testid=workspace]') && !!document.querySelector('[data-testid=remix-pill]')), 'remix workspace or pill missing');
    await wait(900);
    assert((document.querySelector('.workspace-title')?.textContent || '').includes('Remix of My Shared App'), 'remix title wrong: ' + document.querySelector('.workspace-title')?.textContent);
    assert((document.querySelector('[data-testid=remix-pill]')?.textContent || '').includes('My Shared App'), 'remix pill wrong');
    const projects = JSON.parse(localStorage.getItem('pythonia.projects') || '[]');
    assert(projects[0].remixOfTitle === 'My Shared App' && projects[0].remixOfId === myId, 'remix metadata not saved on summary');
    assert(!!window.__pythoniaWorkspace && window.__pythoniaWorkspace.getAllBlocks(false).length >= 2, 'remixed project blocks missing');

    // publish the remix to show lineage on a gallery card
    click('[data-testid=nav-gallery]'); await wait(450);
    click('[data-testid=gallery-publish]'); await wait(300);
    setVal(document.querySelector('[data-testid=publish-title-input]'), 'Second Generation'); await wait(80);
    setVal(document.querySelector('[data-testid=publish-desc]'), 'A remix of a remix'); await wait(80);
    click('[data-testid=publish-submit]'); await wait(400);
    click('[data-testid=gallery-filter-community]'); await wait(300);
    const allCards = [...document.querySelectorAll('[data-testid^="gallery-card-community_"]')];
    const second = allCards.find(c => (c.textContent || '').includes('Second Generation'));
    assert(!!second, 'second published card missing');
    const lineage = second.querySelector('[data-testid=gallery-lineage]')?.textContent || '';
    assert(lineage.includes('Remix of My Shared App'), 'lineage text missing on card: ' + lineage);

    // search finds the published card
    setVal(document.querySelector('[data-testid=gallery-search]'), 'Second Generation'); await wait(250);
    const searched = [...document.querySelectorAll('[data-testid^="gallery-card-community_"]')];
    assert(searched.length === 1 && (searched[0].textContent || '').includes('Second Generation'), 'search did not filter to published card');
    return JSON.stringify(failures);
  })()
`;

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const specs: Array<[string, string]> = [
      [`stage17-gallery-${lang}`, galleryFlow(lang)],
      [`stage17-publish-${lang}`, publishDialogFlow(lang)],
    ];
    for (const [name, flow] of specs) {
      const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/${name}.png`, 1360, 1060, {
        evaluate: flow,
        waitMs: 1300,
      });
      failures.push(...JSON.parse(res.evaluate ?? "[]"));
      if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
      console.log("saved", name);
    }
  }
  const e2e = await capture(`${base}/?skipTour=1`, "/tmp/stage17-e2e.png", 1360, 1060, {
    evaluate: interactionFlow,
    waitMs: 1300,
  });
  failures.push(...JSON.parse(e2e.evaluate ?? "[]"));
  if (e2e.errors.length) failures.push(...e2e.errors.map((e: string) => "pageerror: " + e));
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 17 failures:", failures);
  process.exit(1);
}
console.log("Stage 17 browser flow passed: official ECDSA signatures verified, rating updates, report hide/show/unreport, publish community item, rate, remix with fresh workspace + lineage pill, publish remix lineage, search (EN/FA)");
