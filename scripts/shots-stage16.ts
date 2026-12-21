#!/usr/bin/env bun
// Stage 16 screenshots + browser checks: Settings update check + checksum verification.
import { startServer } from "../packages/core/src/server";
import { capture } from "./screenshot";
import { sha256Hex } from "../packages/core/src/updater";
import { mkdirSync } from "node:fs";

const appPort = 4861;
const manifestPort = 4862;
const server = startServer(appPort);
mkdirSync("docs/screenshots", { recursive: true });
const base = `http://127.0.0.1:${appPort}`;

const installerBytes = new TextEncoder().encode("pythonia-installer-bytes-v0.2.0");
const installerSha = await sha256Hex(installerBytes);
const asset = {
  url: "https://example.com/releases/Pythonia_1.1.0_x64-setup.exe",
  sha256: installerSha,
  filename: "Pythonia_1.1.0_x64-setup.exe",
  size: installerBytes.byteLength,
};
const manifestAvailable = {
  schemaVersion: 1,
  version: "1.1.0",
  pubDate: "2026-02-01T00:00:00.000Z",
  notes: {
    en: "Faster startup, new templates and friendlier error messages.",
    fa: "شروع سریع‌تر، قالب‌های تازه و پیام‌های خطای مهربان‌تر.",
  },
  assets: { windows: asset, macos: asset, linux: asset },
};
const manifestSame = {
  schemaVersion: 1,
  version: "1.0.0",
  pubDate: "2026-01-01T00:00:00.000Z",
  notes: { en: "Current version", fa: "نسخه فعلی" },
  assets: { windows: asset, macos: asset, linux: asset },
};

const manifestServer = Bun.serve({
  port: manifestPort,
  fetch(req) {
    const url = new URL(req.url);
    const headers = {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
    };
    if (url.pathname === "/update.json") return new Response(JSON.stringify(manifestAvailable), { headers });
    if (url.pathname === "/update-same.json") return new Response(JSON.stringify(manifestSame), { headers });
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
    const dt = new DataTransfer();
    dt.items.add(file);
    const input = document.querySelector('[data-testid=update-file-input]');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
`;

function updatesFlow(lang: string): string {
  return `
    (async () => {
      ${helpers}
      assert(!!document.querySelector('[data-testid=updates-card]'), 'updates card missing');
      assert((document.querySelector('[data-testid=app-version]')?.textContent || '').includes('1.0.0'), 'app version missing');
      // 1) same-version manifest -> up to date
      setVal(document.querySelector('[data-testid=update-url]'), 'http://127.0.0.1:${manifestPort}/update-same.json');
      await wait(150);
      click('[data-testid=update-check]');
      assert(await waitUntil(() => !!document.querySelector('[data-testid=update-uptodate]')), 'up-to-date result missing');
      // 2) newer manifest -> available with localized notes + download link + checksum
      setVal(document.querySelector('[data-testid=update-url]'), 'http://127.0.0.1:${manifestPort}/update.json');
      await wait(150);
      click('[data-testid=update-check]');
      assert(await waitUntil(() => !!document.querySelector('[data-testid=update-available]')), 'update-available result missing');
      const availText = document.querySelector('[data-testid=update-available]')?.textContent || '';
      assert(availText.includes('1.1.0'), 'latest version missing: ' + availText);
      assert(availText.includes(${lang === "fa" ? "'شروع سریع‌تر'" : "'Faster startup'"}), 'localized notes missing: ' + availText);
      const link = document.querySelector('[data-testid=update-download]');
      assert(!!link && (link.getAttribute('href') || '').includes('Pythonia_1.1.0_x64-setup.exe'), 'download link missing');
      assert((document.querySelector('[data-testid=update-sha]')?.textContent || '') === ${JSON.stringify(installerSha)}, 'sha shown wrong');
      // 3) verify matching installer -> ok
      feedFile(new Uint8Array(${JSON.stringify(Array.from(installerBytes))}), 'Pythonia_1.1.0_x64-setup.exe');
      assert(await waitUntil(() => !!document.querySelector('[data-testid=update-verify-ok]')), 'checksum verification did not pass');
      assert(!document.querySelector('[data-testid=update-verify-bad]'), 'unexpected mismatch');
      // 4) verify tampered file -> mismatch
      feedFile(new TextEncoder().encode('tampered-bytes'), 'tampered.exe');
      assert(await waitUntil(() => !!document.querySelector('[data-testid=update-verify-bad]')), 'tampered file was not rejected');
      // leave verified state for the screenshot
      feedFile(new Uint8Array(${JSON.stringify(Array.from(installerBytes))}), 'Pythonia_1.1.0_x64-setup.exe');
      assert(await waitUntil(() => !!document.querySelector('[data-testid=update-verify-ok]')), 'second verification failed');
      return JSON.stringify(failures);
    })()
  `;
}

let failures: string[] = [];
try {
  for (const lang of ["en", "fa"]) {
    const res = await capture(`${base}/?skipTour=1&view=settings&lang=${lang}`, `docs/screenshots/stage16-updates-${lang}.png`, 1360, 1040, {
      evaluate: updatesFlow(lang),
      waitMs: 1200,
    });
    failures.push(...JSON.parse(res.evaluate ?? "[]"));
    if (res.errors.length) failures.push(...res.errors.map((e: string) => "pageerror: " + e));
    console.log("saved stage16-updates-" + lang);
  }
} finally {
  server.stop(true);
  manifestServer.stop(true);
}

if (failures.length) {
  console.error("Stage 16 failures:", failures);
  process.exit(1);
}
console.log("Stage 16 browser flow passed: same-version up-to-date, newer manifest available with EN/FA notes + download + SHA-256, valid installer verified, tampered installer rejected (EN+FA)");
