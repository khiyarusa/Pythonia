#!/usr/bin/env bun
// Builds update.json + SHA256SUMS.txt from built release artifacts.
// Usage:
//   bun run scripts/make-release-manifest.ts \
//     --version 0.1.0 \
//     --notes-en "Release notes (English)" \
//     --notes-fa "یادداشت انتشار (فارسی)" \
//     --url-base https://github.com/khiyarusa/pythonia/releases/download/v0.1.0 \
//     --windows path/to/Pythonia_0.1.0_x64-setup.exe \
//     --linux path/to/pythonia_0.1.0_amd64.deb \
//     --macos path/to/Pythonia_0.1.0_aarch64.dmg \
//     --out update.json --sums SHA256SUMS.txt
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import {
  buildUpdateManifest,
  formatSha256Sums,
  sha256Hex,
  type ManifestInput,
  type UpdatePlatform,
} from "../packages/core/src/updater";

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const version = flag("version");
if (!version) {
  console.error("usage: bun run scripts/make-release-manifest.ts --version X --notes-en ... --notes-fa ... [--url-base URL] [--windows path] [--linux path] [--macos path] [--out update.json] [--sums SHA256SUMS.txt]");
  process.exit(2);
}
const notesEn = flag("notes-en") ?? `Pythonia ${version}`;
const notesFa = flag("notes-fa") ?? `پایتونیا ${version}`;
const urlBase = (flag("url-base") ?? "").replace(/\/+$/, "");
const outPath = flag("out") ?? "update.json";
const sumsPath = flag("sums");

const assets: ManifestInput["assets"] = {};
const sums: Array<{ name: string; sha256: string }> = [];

async function addAsset(platform: UpdatePlatform) {
  const file = flag(platform);
  if (!file) return;
  const data = readFileSync(file);
  const sha256 = await sha256Hex(new Uint8Array(data));
  const name = basename(file);
  assets[platform] = {
    url: urlBase ? `${urlBase}/${encodeURIComponent(name)}` : name,
    sha256,
    size: data.byteLength,
    filename: name,
  };
  sums.push({ name, sha256 });
}

await addAsset("windows");
await addAsset("linux");
await addAsset("macos");

if (Object.keys(assets).length === 0) {
  console.error("No release artifacts provided (use --windows/--linux/--macos).");
  process.exit(1);
}

const manifest = buildUpdateManifest({
  version,
  pubDate: new Date().toISOString(),
  notes: { en: notesEn, fa: notesFa },
  assets,
});
writeFileSync(outPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
if (sumsPath) {
  const manifestSha = await sha256Hex(readFileSync(outPath));
  sums.push({ name: basename(outPath), sha256: manifestSha });
  writeFileSync(sumsPath, formatSha256Sums(sums), "utf8");
}
console.log(`Wrote ${outPath} (${Object.keys(assets).join(", ")})${sumsPath ? ` and ${sumsPath}` : ""}`);
