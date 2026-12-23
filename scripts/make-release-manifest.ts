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
//     --out update.json --sums SHA256SUMS.txt \
//     [--signing-key path/to/private.jwk | env UPDATE_SIGNING_KEY=json]
// When a signing key is provided, update.json carries an ECDSA P-256 signature.
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import {
  buildUpdateManifest,
  formatSha256Sums,
  sha256Hex,
  signUpdateManifest,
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
const signingKeyPath = flag("signing-key");
const requireSignature = args.includes("--require-signature");

let signingKey: JsonWebKey | null = null;
const envKey = process.env.UPDATE_SIGNING_KEY?.trim();
if (signingKeyPath) {
  signingKey = JSON.parse(readFileSync(signingKeyPath, "utf8"));
} else if (envKey) {
  try {
    signingKey = JSON.parse(envKey);
  } catch {
    console.error("UPDATE_SIGNING_KEY is not valid JSON JWK.");
    process.exit(1);
  }
}
if (requireSignature && !signingKey) {
  console.error("--require-signature set but no UPDATE_SIGNING_KEY / --signing-key provided.");
  process.exit(1);
}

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

// Android artifacts are attached to the release and checksummed, but are not
// part of the desktop update manifest (mobile updates go through the store or
// manual APK download; no fake mobile auto-updater).
async function addExtra(flagName: string) {
  const file = flag(flagName);
  if (!file) return;
  const data = readFileSync(file);
  const sha256 = await sha256Hex(new Uint8Array(data));
  sums.push({ name: basename(file), sha256 });
}
await addExtra("android-aab");
await addExtra("android-apk");
await addExtra("android-debug-aab");
await addExtra("android-debug-apk");

if (Object.keys(assets).length === 0 && sums.length === 0) {
  console.error("No release artifacts provided (use --windows/--linux/--macos).");
  process.exit(1);
}

let manifest = buildUpdateManifest({
  version,
  pubDate: new Date().toISOString(),
  notes: { en: notesEn, fa: notesFa },
  assets,
});
if (signingKey) {
  manifest = await signUpdateManifest(manifest, signingKey);
} else if (requireSignature) {
  console.error("Signing key missing.");
  process.exit(1);
} else {
  console.log("Warning: update.json is unsigned (set UPDATE_SIGNING_KEY to sign).");
}
writeFileSync(outPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
if (sumsPath) {
  const manifestSha = await sha256Hex(readFileSync(outPath));
  sums.push({ name: basename(outPath), sha256: manifestSha });
  writeFileSync(sumsPath, formatSha256Sums(sums), "utf8");
}
console.log(`Wrote ${outPath} (${Object.keys(assets).join(", ")})${signingKey ? " [signed]" : " [unsigned]"}${sumsPath ? ` and ${sumsPath}` : ""}`);
