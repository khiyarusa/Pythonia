import { describe, expect, test } from "bun:test";
import { readFileSync, existsSync } from "node:fs";
import {
  PACK_PERMISSIONS,
  UPDATE_CHANNELS,
  addPackRating,
  buildMarketplaceCache,
  checkPackUpdates,
  decodeSignedPack,
  isValidRating,
  packChannel,
  packSigningPayload,
  packsForChannel,
  parseInstalledPacks,
  parseMarketplaceCache,
  parsePackRatings,
  parseUpdateChannel,
  reviewPack,
  serializeMarketplaceCache,
  serializeSignedPack,
  signPackDefinition,
  summarizePackRatings,
  validatePackDefinition,
  verifyPackSignature,
  verifySignedPackToken,
  type PackDefinition,
} from "../src/marketplace";
import {
  MARKETPLACE_PUBLIC_KEY_JWK,
  builtinMarketplacePacks,
  builtinPackDefinitions,
} from "../src/marketplace-catalog";
import { listTemplates } from "../src/templates";
import { PACKAGE_CATALOG } from "../src/packages";

const ROOT = require("node:url").fileURLToPath(new URL("../../..", import.meta.url));

describe("stage 28: signed pack catalog and trust", () => {
  test("built-in packs are unique, valid, reference real templates/deps and verify with the public key", async () => {
    const packs = builtinMarketplacePacks();
    expect(packs.length).toBeGreaterThanOrEqual(7);
    const ids = new Set<string>();
    const tplIds = new Set(listTemplates().map((t) => t.id));
    const pkgIds = new Set(PACKAGE_CATALOG.map((p) => p.id));
    for (const pack of packs) {
      expect(ids.has(pack.id)).toBe(false);
      ids.add(pack.id);
      expect(pack.signature.length).toBeGreaterThan(40);
      expect(validatePackDefinition(pack)).toEqual([]);
      const result = await verifyPackSignature(pack, MARKETPLACE_PUBLIC_KEY_JWK);
      expect(result).toBe("verified");
      for (const tid of pack.templateIds) expect(tplIds.has(tid)).toBe(true);
      for (const dep of pack.dependencies) expect(pkgIds.has(dep.split(/[<>=!~]/)[0])).toBe(true);
      const review = reviewPack(pack, { signatureValid: true });
      expect(review.ok).toBe(true);
      expect(review.passed).toBe(review.total);
    }
    expect(ids.has("game-jam-beta")).toBe(true);
    expect(packChannel(packs.find((p) => p.id === "game-jam-beta")!)).toBe("beta");
    expect(packChannel(packs.find((p) => p.id === "ai-helper-pack")!)).toBe("stable");
  });

  test("tampering with any signed field invalidates the signature", async () => {
    const original = builtinMarketplacePacks()[0];
    const tampered = JSON.parse(JSON.stringify(original)) as any;
    tampered.desc.en = "Tampered description";
    expect(await verifyPackSignature(tampered, MARKETPLACE_PUBLIC_KEY_JWK)).toBe("invalid");
    tampered.desc = original.desc;
    tampered.permissions = ["shell"];
    expect(await verifyPackSignature(tampered, MARKETPLACE_PUBLIC_KEY_JWK)).toBe("invalid");
    const unsigned = JSON.parse(JSON.stringify(original));
    delete unsigned.signature;
    expect(await verifyPackSignature(unsigned, MARKETPLACE_PUBLIC_KEY_JWK)).toBe("unsigned");
    // Canonical payload is stable regardless of tag/permission order.
    const reordered = { ...original, tags: [...original.tags].reverse(), permissions: [...original.permissions].reverse() };
    expect(packSigningPayload(reordered)).toBe(packSigningPayload(original));
  });

  test("new packs can be signed and verified with a fresh key pair", async () => {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const pub = await crypto.subtle.exportKey("jwk", kp.publicKey);
    const priv = await crypto.subtle.exportKey("jwk", kp.privateKey);
    const def: PackDefinition = {
      ...builtinPackDefinitions()[0],
      id: "test-pack",
      version: "1.0.0",
      name: { en: "Test Pack", fa: "بسته آزمایشی" },
    };
    const signed = await signPackDefinition(def, priv);
    expect(await verifyPackSignature(signed, pub)).toBe("verified");
    expect(await verifyPackSignature(signed, MARKETPLACE_PUBLIC_KEY_JWK)).toBe("invalid");
    const token = serializeSignedPack(signed);
    expect(token.startsWith("PYIA-PACK1.")).toBe(true);
    const verified = await verifySignedPackToken(token, pub);
    expect(verified.ok).toBe(true);
    if (verified.ok) {
      expect(verified.pack.id).toBe("test-pack");
      expect(verified.review.ok).toBe(true);
    }
    // Tampering the token payload fails verification.
    const bad = "PYIA-PACK1." + token.slice("PYIA-PACK1.".length, -4) + "AAAA";
    expect((await verifySignedPackToken(bad, pub)).ok).toBe(false);
  });

  test("signed pack token decoding rejects corrupt, oversized, unsigned and invalid-manifest input", () => {
    expect(decodeSignedPack("").ok).toBe(false);
    expect(decodeSignedPack("nope!").ok).toBe(false);
    expect(decodeSignedPack("PYIA-PACK1." + "A".repeat(130_000)).ok).toBe(false);
    expect(decodeSignedPack("PYIA-PACK1." + btoa("not json").replace(/=+$/, "")).ok).toBe(false);
    const unsigned = encodeObj({ ...builtinPackDefinitions()[0] });
    expect(decodeSignedPack(unsigned)).toEqual({ ok: false, error: "unsigned" });
    const badManifest = encodeObj({ ...builtinPackDefinitions()[0], signature: "abc", schemaVersion: 2 });
    expect(decodeSignedPack(badManifest).ok).toBe(false);
    const patched = encodeObj({ ...builtinPackDefinitions()[0], signature: "abc", id: "Bad ID!" });
    const decoded = decodeSignedPack(patched);
    expect(decoded.ok).toBe(false);
    if (!decoded.ok) expect(decoded.error).toContain("invalid_manifest");
  });

  test("validating manifests catches metadata, permission, dependency, template, secret and rating issues", () => {
    const base = builtinPackDefinitions()[0];
    const check = (patch: any) => validatePackDefinition({ ...JSON.parse(JSON.stringify(base)), ...patch }).map((i) => i.code);
    expect(check({ schemaVersion: 2 })).toContain("bad_schema");
    expect(check({ id: "X" })).toContain("bad_id");
    expect(check({ version: "1" })).toContain("bad_version");
    expect(check({ channel: "weekly" })).toContain("bad_channel");
    expect(check({ name: { en: "", fa: "" } })).toContain("missing_name");
    expect(check({ name: { en: "Only English", fa: "Only English" } })).toContain("name_fa");
    expect(check({ desc: { en: "", fa: "" } })).toContain("missing_desc");
    expect(check({ author: " " })).toContain("missing_author");
    expect(check({ category: "cooking" })).toContain("bad_category");
    expect(check({ tags: Array.from({ length: 12 }, (_, i) => "t" + i) })).toContain("bad_tags");
    expect(check({ permissions: ["telepathy"] })).toContain("unknown_permission");
    expect(check({ permissions: ["shell"], safety: undefined })).toContain("missing_safety");
    expect(check({ safety: { en: "only", fa: "" } })).toContain("bad_safety");
    expect(check({ dependencies: ["bad dep; rm -rf"] })).toContain("bad_dependencies");
    expect(check({ templateIds: ["ghost-template"] })).toContain("missing_template");
    expect(check({ seedRatings: [0, 9] })).toContain("bad_ratings");
    expect(check({ desc: { en: "key " + "sk-" + "abcdefghijklmnopqrstuvwxyz123456", fa: "کلید" } })).toContain("contains_secret");
    for (const issue of validatePackDefinition({ ...base, id: "X" })) {
      expect(issue.message.en.length).toBeGreaterThan(4);
      expect(/[\u0600-\u06FF]/.test(issue.message.fa)).toBe(true);
    }
  });

  test("review checklist reports each trust dimension", () => {
    const base = builtinMarketplacePacks()[0];
    const signed = reviewPack(base, { signatureValid: true });
    expect(signed.checks.map((c) => c.id)).toEqual(["metadata", "signature", "permissions", "dependencies", "templates", "secrets", "size"]);
    expect(signed.ok).toBe(true);
    const unsigned = reviewPack(base, { signatureValid: false });
    expect(unsigned.ok).toBe(false);
    expect(unsigned.checks.find((c) => c.id === "signature")?.ok).toBe(false);
    for (const c of unsigned.checks) {
      expect(c.title.en.length).toBeGreaterThan(4);
      expect(/[\u0600-\u06FF]/.test(c.title.fa)).toBe(true);
      expect(/[\u0600-\u06FF]/.test(c.detail.fa)).toBe(true);
    }
    const badDeps = reviewPack({ ...base, dependencies: ["uncurated-library>=1.0"] }, { signatureValid: true });
    expect(badDeps.checks.find((c) => c.id === "dependencies")?.ok).toBe(false);
    const secret = reviewPack({ ...base, desc: { en: ("sk-" + "abcdefghijklmnopqrstuvwxyz123456"), fa: "کلید" } }, { signatureValid: true });
    expect(secret.checks.find((c) => c.id === "secrets")?.ok).toBe(false);
    const huge = reviewPack({ ...base, desc: { en: "x".repeat(55_000), fa: "متن" } }, { signatureValid: true });
    expect(huge.checks.find((c) => c.id === "size")?.ok).toBe(false);
  });

  test("permission metadata covers all permissions with risk levels and bilingual explanations", () => {
    expect(Object.keys(PACK_PERMISSIONS).sort()).toEqual(["clipboard", "desktop", "env-read", "filesystem", "network", "shell"]);
    expect(PACK_PERMISSIONS.shell.risk).toBe("high");
    expect(PACK_PERMISSIONS.desktop.risk).toBe("low");
    for (const p of Object.values(PACK_PERMISSIONS)) {
      expect(p.name.en.length).toBeGreaterThan(2);
      expect(/[\u0600-\u06FF]/.test(p.name.fa)).toBe(true);
      expect(/[\u0600-\u06FF]/.test(p.desc.fa)).toBe(true);
    }
  });
});

describe("stage 28: ratings, channels, updates, offline cache", () => {
  test("ratings validate, summarize and persist safely", () => {
    expect(summarizePackRatings([5, 4, 4])).toEqual({ average: 4.3, count: 3 });
    expect(summarizePackRatings([])).toEqual({ average: 0, count: 0 });
    expect(summarizePackRatings([0, 9, 4])).toEqual({ average: 4, count: 1 });
    expect(isValidRating(5)).toBe(true);
    expect(isValidRating(0)).toBe(false);
    expect(isValidRating(3.5)).toBe(false);
    expect(addPackRating([], 5)).toEqual([5]);
    expect(addPackRating([5], 4)).toEqual([4, 5]);
    expect(addPackRating([5], 9)).toBeNull();
    const capped = Array.from({ length: 25 }, (_, i) => addPackRating(Array.from({ length: i }, () => 3), 5)!.length);
    expect(Math.max(...capped)).toBe(20);
    expect(parsePackRatings({ "web-starter-pack": [5, 4, 0, "x"], x: [5], "Bad Id": [5] })).toEqual({ "web-starter-pack": [5, 4] });
    expect(parsePackRatings(null)).toEqual({});
    expect(parsePackRatings("junk")).toEqual({});
  });

  test("update channels filter packs and detect newer versions", () => {
    const packs = builtinMarketplacePacks();
    const stable = packsForChannel(packs, "stable");
    const beta = packsForChannel(packs, "beta");
    const nightly = packsForChannel(packs, "nightly");
    expect(stable.every((p) => packChannel(p) === "stable")).toBe(true);
    expect(beta.length).toBeGreaterThan(stable.length);
    expect(beta.some((p) => p.id === "game-jam-beta")).toBe(true);
    expect(!stable.some((p) => p.id === "game-jam-beta")).toBe(true);
    expect(nightly.length).toBe(packs.length);
    expect(parseUpdateChannel("beta")).toBe("beta");
    expect(parseUpdateChannel("weekly")).toBe("stable");
    expect(UPDATE_CHANNELS).toEqual(["stable", "beta", "nightly"]);
    const installed = { "web-starter-pack": "0.9.0", "ai-helper-pack": "1.0.0", "ghost-pack": "1.0.0", "game-jam-beta": "0.1.0" };
    const updates = checkPackUpdates(installed, packs, "stable");
    expect(updates.map((u) => u.pack.id)).toEqual(["web-starter-pack"]);
    expect(updates[0]).toMatchObject({ from: "0.9.0", to: "1.0.0" });
    const betaUpdates = checkPackUpdates(installed, packs, "beta");
    expect(betaUpdates.map((u) => u.pack.id).sort()).toEqual(["game-jam-beta", "web-starter-pack"].sort());
    expect(parseInstalledPacks({ "web-starter-pack": "1.0.0", "game-jam-beta": "v0.9.0", bad: "nope", "Bad Id": "1.0.0" })).toEqual({
      "web-starter-pack": "1.0.0", "game-jam-beta": "0.9.0",
    });
    expect(parseInstalledPacks([])).toEqual({});
  });

  test("offline marketplace cache round-trips and drops corrupt/untrusted entries", () => {
    const packs = builtinMarketplacePacks();
    const cache = buildMarketplaceCache(packs, "2026-07-01T00:00:00.000Z");
    const parsed = parseMarketplaceCache(serializeMarketplaceCache(cache));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.cache.packs.length).toBe(packs.length);
      expect(parsed.cache.cachedAt).toBe("2026-07-01T00:00:00.000Z");
    }
    expect(parseMarketplaceCache("not json").ok).toBe(false);
    expect(parseMarketplaceCache("[]").ok).toBe(false);
    expect(parseMarketplaceCache({ schemaVersion: 2, packs: [] }).ok).toBe(false);
    expect(parseMarketplaceCache({ schemaVersion: 1, packs: "nope" }).ok).toBe(false);
    expect(parseMarketplaceCache("x".repeat(210_000)).ok).toBe(false);
    const mixed = parseMarketplaceCache({
      schemaVersion: 1,
      cachedAt: "2026-07-01T00:00:00.000Z",
      packs: [packs[0], packs[0], { id: "broken" }, { ...packs[1], signature: "" }],
    });
    expect(mixed.ok).toBe(true);
    if (mixed.ok) expect(mixed.cache.packs.map((p) => p.id)).toEqual([packs[0].id]);
    expect(parseMarketplaceCache({ schemaVersion: 1, packs: [{ id: "broken" }] }).ok).toBe(false);
  });

  test("SBOM and security audit artefacts exist and stay in sync", () => {
    const sbomPath = require("node:path").join(ROOT, "docs/sbom.json");
    expect(existsSync(sbomPath)).toBe(true);
    const sbom = JSON.parse(readFileSync(sbomPath, "utf8"));
    expect(sbom.bomFormat).toBe("CycloneDX");
    expect(Array.isArray(sbom.components)).toBe(true);
    const names = sbom.components.map((c: any) => c.name);
    expect(names).toContain("react");
    expect(names).toContain("blockly");
    expect(names).toContain("typescript");
    const purls = sbom.components.map((c: any) => c.purl);
    expect(new Set(purls).size).toBe(purls.length);
    for (const c of sbom.components) {
      expect(c.type).toBe("library");
      expect(c.version).toBeTruthy();
      expect(c.purl).toMatch(/^pkg:npm\//);
    }
    const audit = readFileSync(require("node:path").join(ROOT, "docs/security-audit-2.0.md"), "utf8");
    expect(audit).toContain("Pack signing");
    expect(audit).toContain("Permissions");
    expect(audit).toContain("SBOM");
    expect(audit).toContain("updater");
  });
});

function encodeObj(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return "PYIA-PACK1." + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
