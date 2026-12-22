import { describe, expect, test } from "bun:test";
import {
  buildUpdateManifest,
  checkForUpdate,
  compareSemver,
  formatSha256Sums,
  parseUpdateManifest,
  selectAsset,
  sha256Hex,
  signUpdateManifest,
  updateManifestSigningPayload,
  verifyUpdateFile,
  verifyUpdateManifestSignature,
} from "../src/updater";
import { UPDATE_PUBLIC_KEY_JWK } from "../src/update-signatures";

const sha = "a".repeat(64);
const baseManifest = {
  schemaVersion: 1,
  version: "0.2.0",
  pubDate: "2026-02-01T00:00:00.000Z",
  notes: { en: "New blocks and fixes", fa: "بلوک‌ها و اصلاح‌های تازه" },
  assets: {
    windows: { url: "https://github.com/khiyarusa/pythonia/releases/download/v0.2.0/Pythonia_0.2.0_x64-setup.exe", sha256: sha, size: 12345 },
    linux: { url: "https://example.com/pythonia_0.2.0_amd64.deb", sha256: "b".repeat(64) },
  },
};

describe("updater: semver and manifest", () => {
  test("compareSemver handles release/pre-release/ordering", () => {
    expect(compareSemver("0.1.0", "0.2.0")).toBe(-1);
    expect(compareSemver("1.0.0", "1.0.0")).toBe(0);
    expect(compareSemver("v1.2.3", "1.2.2")).toBe(1);
    expect(compareSemver("10.0.0", "9.9.9")).toBe(1);
    expect(compareSemver("1.0.0-beta.2", "1.0.0-beta.1")).toBe(1);
    expect(compareSemver("1.0.0-beta.1", "1.0.0")).toBe(-1);
    expect(compareSemver("1.0.0-alpha", "1.0.0-beta")).toBe(-1);
    expect(compareSemver("nope", "1.0.0")).toBeNull();
  });

  test("parseUpdateManifest validates fields and normalizes hashes", () => {
    const ok = parseUpdateManifest(baseManifest);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.manifest.version).toBe("0.2.0");
      expect(ok.manifest.assets.windows?.sha256).toBe(sha);
    }
    const badCases: any[] = [
      null,
      {},
      { ...baseManifest, schemaVersion: 2 },
      { ...baseManifest, version: "not-semver" },
      { ...baseManifest, notes: { en: "only english" } },
      { ...baseManifest, assets: {} },
      { ...baseManifest, assets: { windows: { url: "ftp://x/y.exe", sha256: sha } } },
      { ...baseManifest, assets: { windows: { url: "https://x/y.exe", sha256: "zz" } } },
      { ...baseManifest, assets: { windows: { url: "javascript:alert(1)", sha256: sha } } },
      { ...baseManifest, assets: { windows: { url: "https://x/y.exe", sha256: sha, size: -5 } } },
    ];
    for (const bad of badCases) expect(parseUpdateManifest(bad).ok).toBe(false);
  });

  test("checkForUpdate reports available/up-to-date and selects platform asset", () => {
    const m = parseUpdateManifest(baseManifest);
    if (!m.ok) throw new Error("manifest invalid");
    const available = checkForUpdate("0.1.0", m.manifest, "windows");
    expect(available.available).toBe(true);
    expect(available.notes?.fa).toContain("تازه");
    expect(available.asset?.filename ?? available.asset?.url).toContain("setup.exe");
    const current = checkForUpdate("0.2.0", m.manifest, "windows");
    expect(current.available).toBe(false);
    expect(current.notes).toBeUndefined();
    const newer = checkForUpdate("1.0.0", m.manifest, "windows");
    expect(newer.available).toBe(false);
    const mac = checkForUpdate("0.1.0", m.manifest, "macos");
    expect(mac.available).toBe(true);
    expect(mac.asset).toBeNull();
    expect(selectAsset(m.manifest, "linux")?.sha256).toBe("b".repeat(64));
  });

  test("update manifest accepts optional signature and rejects malformed signature field", () => {
    const unsigned = parseUpdateManifest(baseManifest);
    expect(unsigned.ok).toBe(true);
    const bad = parseUpdateManifest({ ...baseManifest, signature: "not a signature!" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toBe("bad_signature");
    const good = parseUpdateManifest({ ...baseManifest, signature: "A".repeat(86) });
    expect(good.ok).toBe(true);
    if (good.ok) expect(good.manifest.signature).toBe("A".repeat(86));
  });

  test("signed manifests verify with the matching key and reject tampering/unsigned", async () => {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    const publicFull = await crypto.subtle.exportKey("jwk", pair.publicKey);
    const publicJwk = { kty: publicFull.kty, crv: publicFull.crv, x: publicFull.x, y: publicFull.y };
    const built = buildUpdateManifest({
      version: "2.0.0",
      pubDate: "2026-12-22T00:00:00.000Z",
      notes: { en: "Release", fa: "انتشار" },
      assets: { windows: { url: "https://example.com/Pythonia_2.0.0_x64-setup.exe", sha256: sha, size: 10, filename: "Pythonia_2.0.0_x64-setup.exe" } },
    });
    expect(await verifyUpdateManifestSignature(built, publicJwk)).toBe(false);
    const signed = await signUpdateManifest(built, privateJwk);
    expect(signed.signature).toBeTruthy();
    expect(await verifyUpdateManifestSignature(signed, publicJwk)).toBe(true);
    // Parse survives JSON round-trip (the release manifest is read from JSON).
    const parsed = parseUpdateManifest(JSON.parse(JSON.stringify(signed)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error("signed manifest invalid");
    expect(await verifyUpdateManifestSignature(parsed.manifest, publicJwk)).toBe(true);
    expect(await verifyUpdateManifestSignature(parsed.manifest, UPDATE_PUBLIC_KEY_JWK)).toBe(false);
    // Tampering with any signed field invalidates the signature.
    expect(await verifyUpdateManifestSignature({ ...parsed.manifest, version: "2.0.1" }, publicJwk)).toBe(false);
    expect(await verifyUpdateManifestSignature({ ...parsed.manifest, assets: { ...parsed.manifest.assets, windows: { ...parsed.manifest.assets.windows!, sha256: "c".repeat(64) } } }, publicJwk)).toBe(false);
    expect(await verifyUpdateManifestSignature({ ...parsed.manifest, notes: { en: "Tampered", fa: "دست‌کاری" } }, publicJwk)).toBe(false);
    expect(await verifyUpdateManifestSignature({ ...parsed.manifest, signature: "A".repeat(86) }, publicJwk)).toBe(false);
    // Canonical payload is stable regardless of asset key insertion order.
    const reordered: any = { ...parsed.manifest, assets: { windows: parsed.manifest.assets.windows } };
    expect(updateManifestSigningPayload(reordered)).toBe(updateManifestSigningPayload(parsed.manifest));
    expect(UPDATE_PUBLIC_KEY_JWK.crv).toBe("P-256");
    expect(UPDATE_PUBLIC_KEY_JWK.d).toBeUndefined();
  });

  test("buildUpdateManifest validates input", () => {
    const m = buildUpdateManifest({
      version: "0.3.0", notes: { en: "x", fa: "ایکس" },
      assets: { windows: { url: "https://example.com/setup.exe", sha256: sha } },
    });
    expect(m.version).toBe("0.3.0");
    expect(() => buildUpdateManifest({ version: "bad", notes: { en: "x", fa: "y" }, assets: {} })).toThrow();
  });
});

describe("updater: SHA-256 verification", () => {
  test("known sha256 vectors and checksum comparison", async () => {
    expect(await sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(await sha256Hex(new TextEncoder().encode("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    const good = await sha256Hex("installer-bytes");
    expect(await verifyUpdateFile("installer-bytes", good)).toBe(true);
    expect(await verifyUpdateFile("installer-bytes", good.toUpperCase())).toBe(true);
    expect(await verifyUpdateFile("tampered", good)).toBe(false);
    expect(await verifyUpdateFile("installer-bytes", "not-a-hash")).toBe(false);
  });
  test("formatSha256Sums sorts and formats standard lines", () => {
    const text = formatSha256Sums([
      { name: "z.exe", sha256: "B".repeat(64) },
      { name: "a.deb", sha256: "a".repeat(64) },
    ]);
    expect(text).toBe(`${"a".repeat(64)}  a.deb\n${"b".repeat(64)}  z.exe\n`);
  });
});
