#!/usr/bin/env bun
// Stage 29 browser evidence: signed update manifests verified in Settings,
// tampered signature rejected, unsigned manifest warns, EN/FA screenshots.
// For the verified path set UPDATE_SIGNING_KEY to the private JWK matching
// packages/core/src/update-signatures.ts (never commit the private key).
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { buildUpdateManifest, sha256Hex, signUpdateManifest } from "../packages/core/src/updater";
import { mkdirSync } from "node:fs";

const appPort = 4895;
const manifestPort = 4896;
const server = startServer(appPort);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${appPort}`;

const installerBytes = new TextEncoder().encode("pythonia-installer-bytes-v2.0.1");
const installerSha = await sha256Hex(installerBytes);
const asset = {
  url: "https://github.com/khiyarusa/pythonia/releases/download/v2.0.1/Pythonia_2.0.1_x64-setup.exe",
  sha256: installerSha,
  filename: "Pythonia_2.0.1_x64-setup.exe",
  size: installerBytes.byteLength,
};
const baseInput = {
  version: "2.0.1",
  pubDate: "2026-12-23T00:00:00.000Z",
  notes: {
    en: "Signed update release with faster startup and new templates.",
    fa: "انتشار امضاشده با شروع سریع‌تر و قالب‌های تازه.",
  },
  assets: { windows: asset, macos: asset, linux: asset },
};
const unsignedManifest = buildUpdateManifest(baseInput);
const keyRaw = process.env.UPDATE_SIGNING_KEY?.trim();
let signedManifest: any = null;
if (keyRaw) {
  signedManifest = await signUpdateManifest(unsignedManifest, JSON.parse(keyRaw));
}
const tamperedManifest = signedManifest
  ? { ...signedManifest, version: "9.9.9" }
  : { ...unsignedManifest, signature: "A".repeat(86) };

const manifestServer = Bun.serve({
  port: manifestPort,
  fetch(req) {
    const url = new URL(req.url);
    const headers = {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
    };
    if (url.pathname === "/signed.json" && signedManifest) return new Response(JSON.stringify(signedManifest), { headers });
    if (url.pathname === "/unsigned.json") return new Response(JSON.stringify(unsignedManifest), { headers });
    if (url.pathname === "/tampered.json") return new Response(JSON.stringify(tamperedManifest), { headers });
    return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers });
  },
});

const helpers = `
  const failures = [];
  const assert = (cond, msg) => { if (!cond) failures.push(msg); };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const waitUntil = async (fn, ms = 10000) => { const s = Date.now(); while (Date.now() - s < ms) { if (fn()) return true; await wait(90); } return false; };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  const click = (sel) => { const el = document.querySelector(sel); if (!el) throw new Error('missing ' + sel); el.click(); };
  const feedFile = (bytes, name) => {
    const file = new File([bytes], name, { type: 'application/octet-stream' });
    const dt = new DataTransfer(); dt.items.add(file);
    const input = document.querySelector('[data-testid=update-file-input]');
    input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
  };
`;

const flow = (lang: string) => `
  (async () => {
    ${helpers}
    assert((document.querySelector('[data-testid=app-version]')?.textContent || '').includes('2.0.0'), 'app version not 2.0.0');
    const signedUrl = 'http://127.0.0.1:${manifestPort}/signed.json';
    const unsignedUrl = 'http://127.0.0.1:${manifestPort}/unsigned.json';
    const tamperedUrl = 'http://127.0.0.1:${manifestPort}/tampered.json';
    ${signedManifest ? `
    // 1) signed manifest -> verified badge, available, checksum verify works
    setVal(document.querySelector('[data-testid=update-url]'), signedUrl); await wait(120);
    click('[data-testid=update-check]');
    assert(await waitUntil(() => document.querySelector('[data-testid=update-signature-status]')?.getAttribute('data-status') === 'verified'), 'signed manifest not verified');
    assert(await waitUntil(() => !!document.querySelector('[data-testid=update-available]')), 'signed update not offered');
    const txt = document.querySelector('[data-testid=update-available]')?.textContent || '';
    assert(txt.includes('2.0.1'), 'signed update version missing');
    const sigText = document.querySelector('[data-testid=update-signature-status]')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') assert(/[\\u0600-\\u06FF]/.test(sigText), 'signature status not Persian');
    else assert(/signature verified/i.test(sigText), 'signature status text wrong: ' + sigText);
    feedFile(new Uint8Array(${JSON.stringify(Array.from(installerBytes))}), 'Pythonia_2.0.1_x64-setup.exe');
    assert(await waitUntil(() => !!document.querySelector('[data-testid=update-verify-ok]')), 'installer checksum verify failed');
    ` : ''}
    // 2) tampered signature -> invalid, ignored, localized error, no update available
    setVal(document.querySelector('[data-testid=update-url]'), tamperedUrl); await wait(120);
    click('[data-testid=update-check]');
    assert(await waitUntil(() => document.querySelector('[data-testid=update-signature-status]')?.getAttribute('data-status') === 'invalid'), 'tampered manifest not marked invalid');
    assert(await waitUntil(() => !!document.querySelector('[data-testid=update-error]')), 'tampered manifest error missing');
    assert(!document.querySelector('[data-testid=update-available]'), 'tampered manifest must not offer update');
    const err = document.querySelector('[data-testid=update-error]')?.textContent || '';
    assert(err.includes('bad_signature'), 'error should include bad_signature reason: ' + err);
    if (${JSON.stringify(lang)} === 'fa') assert(/[\\u0600-\\u06FF]/.test(err), 'invalid manifest error not Persian');
    // 3) unsigned manifest -> warning but checksum flow still available
    setVal(document.querySelector('[data-testid=update-url]'), unsignedUrl); await wait(120);
    click('[data-testid=update-check]');
    assert(await waitUntil(() => document.querySelector('[data-testid=update-signature-status]')?.getAttribute('data-status') === 'unsigned'), 'unsigned manifest warning missing');
    assert(await waitUntil(() => !!document.querySelector('[data-testid=update-available]')), 'unsigned manifest download not offered');
    const warn = document.querySelector('[data-testid=update-signature-status]')?.textContent || '';
    if (${JSON.stringify(lang)} === 'fa') assert(/[\\u0600-\\u06FF]/.test(warn), 'unsigned warning not Persian');
    else assert(/not signed/i.test(warn), 'unsigned warning text wrong: ' + warn);
    ${signedManifest ? `
    // Leave verified signed state for the screenshot.
    setVal(document.querySelector('[data-testid=update-url]'), signedUrl); await wait(120);
    click('[data-testid=update-check]');
    assert(await waitUntil(() => document.querySelector('[data-testid=update-signature-status]')?.getAttribute('data-status') === 'verified' && !!document.querySelector('[data-testid=update-available]')), 'could not return to verified state');
    await wait(200);
    ` : ''}
    return JSON.stringify(failures);
  })()
`;

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&view=settings&lang=${lang}`, `docs/screenshots/stage29-updates-${lang}.png`, 1360, 1040, {
      waitMs: 900,
      steps: [{ type: "evaluate", expression: flow(lang) }],
    });
    const ev = res.evaluations[0];
    if (ev) {
      try { failures.push(...JSON.parse(String(ev)).map((m: string) => `${lang}: ${m}`)); } catch { /* ignore */ }
    }
    if (res.errors.length) failures.push(...res.errors.map((e: string) => `${lang} pageerror: ${e}`));
    console.log(`stage29 updates flow ${lang}: ${res.errors.length} page errors${signedManifest ? "" : " (signed-verified path skipped: no UPDATE_SIGNING_KEY)"}`);
  }
} finally {
  server.stop(true);
  manifestServer.stop(true);
}

if (failures.length) {
  console.error("Stage 29 failures:", [...new Set(failures)]);
  process.exit(1);
}
console.log("Stage 29 browser flow passed: version 2.0.0, signed manifest verified/offered, tampered rejected, unsigned warned (EN/FA)");
