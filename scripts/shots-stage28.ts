#!/usr/bin/env bun
// Stage 28 browser evidence: signed marketplace catalog, signature verification,
// review checklist, permissions, ratings, update channels/upgrades, install to
// project dependencies, signed pack paste verification and offline cache (EN/FA).
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { mkdirSync } from "node:fs";
import { serializeSignedPack } from "../packages/core/src/marketplace";
import { builtinMarketplacePacks } from "../packages/core/src/marketplace-catalog";

const validToken = serializeSignedPack(builtinMarketplacePacks().find((p) => p.id === "ai-helper-pack")!);
const tamperedPack = builtinMarketplacePacks().find((p) => p.id === "data-explorer-pack")!;
const tamperedToken = serializeSignedPack({ ...tamperedPack, version: "9.9.9" });

const server = startServer(4894);
mkdirSync("docs/screenshots", { recursive: true });
const base = "http://127.0.0.1:4894";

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
    click('[data-testid=starter-blank]'); await __wait(100);
    click('[data-testid=wizard-create]'); await __wait(250);
    click('[data-testid=wizard-open-workspace]'); await __wait(1200);
    // Pretend an older pack version is installed so the update flow can be proven.
    localStorage.setItem('pythonia.marketplace.v1', JSON.stringify({ channel: 'stable', ratings: {}, installed: { 'web-starter-pack': '0.9.0' } }));
    return JSON.stringify(window.__fails);
  })()
`;

const checkMarket = (lang: string, valid: string, tampered: string) => `
  (async () => {
    const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
    click('[data-testid=marketplace-open]');
    let ok = await __waitUntil(() => document.querySelector('[data-testid=marketplace-dialog]'), 4000);
    __check(ok, 'marketplace dialog did not open');
    const heading = document.querySelector('#marketplace-title')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(heading), 'marketplace title not Persian: ' + heading);
    else __check(heading.includes('Trusted pack marketplace'), 'marketplace title not English: ' + heading);

    // Wait for all visible signatures to verify.
    ok = await __waitUntil(() => {
      const badges = [...document.querySelectorAll('[data-testid=marketplace-pack] [data-testid=pack-signature-badge]')];
      return badges.length >= 6 && badges.every(b => b.getAttribute('data-status') === 'verified');
    }, 6000);
    __check(ok, 'built-in pack signatures did not all verify');
    const stablePacks = [...document.querySelectorAll('[data-testid=marketplace-pack]')];
    __check(stablePacks.length === 6, 'stable channel should show 6 packs, got ' + stablePacks.length);
    __check(!stablePacks.some(p => p.getAttribute('data-pack-id') === 'game-jam-beta'), 'beta pack must be hidden on stable channel');
    __check(document.querySelector('[data-testid=marketplace-offline-badge]')?.getAttribute('data-cache-ready') === 'true', 'offline cache not ready');
    ok = await __waitUntil(() => (localStorage.getItem('pythonia.marketplace.cache.v1') || '').includes('web-starter-pack') && (localStorage.getItem('pythonia.marketplace.cache.v1') || '').includes('signature'), 3000);
    __check(ok, 'offline marketplace cache not persisted');

    // Update indicator for installed older version, then install (update).
    const webBtn = document.querySelector('[data-testid="pack-install-web-starter-pack"]');
    __check((webBtn?.textContent || '').includes('1.0.0') || (webBtn?.textContent || '').includes('به‌روزرسانی'), 'update prompt missing for older installed pack: ' + (webBtn?.textContent || ''));
    webBtn?.click();
    ok = await __waitUntil(() => (document.querySelector('[data-testid=marketplace-notice]')?.textContent || '').length > 5, 3000);
    __check(ok, 'install did not show notice');
    const prefs = JSON.parse(localStorage.getItem('pythonia.marketplace.v1') || '{}');
    __check(prefs.installed?.['web-starter-pack'] === '1.0.0', 'installed pack version not saved');
    const irKey = Object.keys(localStorage).find(k => k.startsWith('pythonia.ir.'));
    const ir = JSON.parse(localStorage.getItem(irKey) || '{}');
    const deps = ir.settings?.dependencies || [];
    __check(deps.some(d => d.includes('flask')) && deps.some(d => d.includes('fastapi')), 'pack dependencies not added to project: ' + deps.join(','));
    const progress = localStorage.getItem('pythonia.progress.v1') || '';
    __check(progress.includes('install-pack'), 'install-pack quest event not recorded');

    // Permissions & safety note on data pack.
    const dataCard = document.querySelector('[data-testid=marketplace-pack][data-pack-id=data-explorer-pack]');
    dataCard?.click(); await __wait(250);
    const perm = dataCard?.querySelector('[data-testid=pack-permission][data-permission=filesystem]');
    __check(perm?.getAttribute('data-risk') === 'medium', 'filesystem permission chip missing/wrong risk');
    __check(!!dataCard?.querySelector('[data-testid=pack-safety]'), 'safety note missing on data pack');

    // Review checklist for selected data pack: 7 passing checks.
    ok = await __waitUntil(() => document.querySelectorAll('[data-testid=review-box] [data-testid^=review-check-]').length === 7 &&
      [...document.querySelectorAll('[data-testid=review-box] [data-testid^=review-check-]')].every(el => el.getAttribute('data-ok') === 'true'), 4000);
    __check(ok, 'review checklist should show 7 passing checks');
    __check(document.querySelector('[data-testid=review-box]')?.getAttribute('data-ok') === 'true', 'review box not ok');

    // Rating persists locally and records quest event.
    click('[data-testid=pack-rate-web-starter-pack-5]');
    ok = await __waitUntil(() => (document.querySelector('[data-testid=marketplace-notice]')?.textContent || '').length > 5, 3000);
    __check(ok, 'rating did not show notice');
    const prefs2 = JSON.parse(localStorage.getItem('pythonia.marketplace.v1') || '{}');
    __check(prefs2.ratings?.['web-starter-pack']?.[0] === 5, 'rating not persisted');
    __check((localStorage.getItem('pythonia.progress.v1') || '').includes('rate-pack'), 'rate-pack quest event not recorded');

    // Beta channel adds the beta pack.
    __setVal(document.querySelector('[data-testid=marketplace-channel]'), 'beta'); await __wait(250);
    ok = await __waitUntil(() => document.querySelector('[data-testid="marketplace-pack"][data-pack-id=game-jam-beta]'), 3000);
    __check(ok, 'beta channel did not reveal game-jam-beta');
    const betaCount = document.querySelectorAll('[data-testid=marketplace-pack]').length;
    __check(betaCount === 7, 'beta channel should show 7 packs, got ' + betaCount);
    __setVal(document.querySelector('[data-testid=marketplace-channel]'), 'stable'); await __wait(250);
    __check(document.querySelectorAll('[data-testid=marketplace-pack]').length === 6, 'stable channel should return to 6 packs');

    // Invalid and tampered pack codes show localized errors.
    __setVal(document.querySelector('[data-testid=pack-import-input]'), 'not a pack'); await __wait(100);
    click('[data-testid=pack-verify-import]');
    ok = await __waitUntil(() => document.querySelector('[data-testid=pack-import-error]'), 3000);
    __check(ok, 'invalid pack code did not show error');
    const err1 = document.querySelector('[data-testid=pack-import-error]')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(/[\\u0600-\\u06FF]/.test(err1), 'pack error not Persian: ' + err1);
    __setVal(document.querySelector('[data-testid=pack-import-input]'), ${JSON.stringify(tampered)}); await __wait(100);
    click('[data-testid=pack-verify-import]');
    ok = await __waitUntil(() => {
      const t = document.querySelector('[data-testid=pack-import-error]')?.textContent || '';
      return t.length > 0 && !t.includes('شبیه کد') && t !== err1;
    }, 4000);
    __check(ok, 'tampered pack did not show signature error');
    const err2 = document.querySelector('[data-testid=pack-import-error]')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') __check(err2.includes('امضا'), 'tampered error should mention signature in FA: ' + err2);
    else __check(/signature/i.test(err2), 'tampered error should mention signature: ' + err2);

    // Valid signed pack code verifies and records verify-pack.
    __setVal(document.querySelector('[data-testid=pack-import-input]'), ${JSON.stringify(valid)}); await __wait(100);
    click('[data-testid=pack-verify-import]');
    ok = await __waitUntil(() => (document.querySelector('[data-testid=marketplace-notice]')?.textContent || '').length > 5 && !document.querySelector('[data-testid=pack-import-error]'), 5000);
    __check(ok, 'valid signed pack did not verify');
    __check((localStorage.getItem('pythonia.progress.v1') || '').includes('verify-pack'), 'verify-pack quest event not recorded');

    // Leave data pack selected for the screenshot.
    document.querySelector('[data-testid="marketplace-pack"][data-pack-id=data-explorer-pack]')?.click();
    await __wait(450);
    return JSON.stringify(window.__fails);
  })()
`;

let failures: string[] = [];
try {
  for (const [lang, name] of [["en", "Trust Lab"], ["fa", "آزمایشگاه اعتماد"]] as const) {
    const res = await capture(`${base}/?skipTour=1&lang=${lang}`, `docs/screenshots/stage28-marketplace-${lang}.png`, 1440, 1180, {
      waitMs: 700,
      steps: [
        { type: "evaluate", expression: setup },
        { type: "evaluate", expression: newProject(name) },
        { type: "evaluate", expression: checkMarket(lang, validToken, tamperedToken) },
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
    console.log(`stage28 marketplace flow ${lang}: ${res.errors.length} page errors, ${allFails.size} failed checks`);
  }
} finally {
  server.stop(true);
}

if (failures.length) {
  console.error("Stage 28 failures:", [...new Set(failures)]);
  process.exit(1);
}
console.log("Stage 28 flow passed: signed packs, 7-point review checklist, permissions, ratings, update channels/upgrades, install to project deps, signed code verification, offline cache (EN/FA)");
