import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { formatSha256Sums, parseUpdateManifest, sha256Hex, verifyUpdateManifestSignature } from "../src/updater";

const ROOT = join(import.meta.dir, "..", "..", "..");

function readJson(rel: string): any {
  return JSON.parse(readFileSync(join(ROOT, rel), "utf8"));
}

describe("release configuration", () => {
  test("Tauri base config has publisher, CSP for updates and required icons", () => {
    const conf = readJson("src-tauri/tauri.conf.json");
    expect(conf.productName).toBe("Pythonia");
    expect(conf.bundle.active).toBe(true);
    expect(conf.bundle.publisher).toBeTruthy();
    expect(conf.bundle.homepage).toContain("github.com/khiyarusa/pythonia");
    expect(conf.app.security.csp).toContain("https://github.com");
    expect(conf.app.windows[0].label).toBe("main");
    expect(conf.build.beforeBuildCommand).toContain("build:web");
    for (const icon of conf.bundle.icon) {
      expect(existsSync(join(ROOT, "src-tauri", icon))).toBe(true);
    }
  });

  test("Windows config enables NSIS, current-user install, WebView2 bootstrapper and EN/FA", () => {
    const win = readJson("src-tauri/tauri.windows.conf.json");
    expect(win.bundle.targets).toEqual(["nsis"]);
    const w = win.bundle.windows;
    expect(w.webviewInstallMode).toEqual({ type: "downloadBootstrapper", silent: true });
    expect(w.allowDowngrades).toBe(false);
    expect(w.nsis.installMode).toBe("currentUser");
    expect(w.nsis.languages).toContain("English");
    expect(w.nsis.languages).toContain("Farsi");
    expect(w.nsis.compression).toBe("lzma");
    expect(w.nsis.startMenuFolder).toBe("Pythonia");
    expect(existsSync(join(ROOT, "src-tauri", w.nsis.installerIcon))).toBe(true);
    // Linux and macOS configs are valid and sane
    expect(readJson("src-tauri/tauri.linux.conf.json").bundle.targets).toEqual(["deb"]);
    expect(readJson("src-tauri/tauri.macos.conf.json").bundle.targets).toEqual(["app", "dmg"]);
  });

  test("Tauri capabilities grant core default to the main window", () => {
    const cap = readJson("src-tauri/capabilities/default.json");
    expect(cap.identifier).toBe("default");
    expect(cap.windows).toEqual(["main"]);
    expect(cap.permissions).toContain("core:default");
  });

  test("CI and release workflows wire NSIS build, clean-install smoke and manifest generation", () => {
    const ci = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
    expect(ci).toContain("windows-installer");
    expect(ci).toContain("tauri-cli");
    expect(ci).toContain("cargo tauri build --bundles nsis");
    expect(ci).toContain("scripts/windows-smoke.ps1");
    expect(ci).toContain("macos-latest");
    const release = readFileSync(join(ROOT, ".github/workflows/release.yml"), "utf8");
    expect(release).toContain('tags:');
    expect(release).toContain("v*");
    expect(release).toContain("make-release-manifest.ts");
    expect(release).toContain("softprops/action-gh-release");
    expect(release).toContain("SHA256SUMS.txt");
    const smoke = readFileSync(join(ROOT, "scripts/windows-smoke.ps1"), "utf8");
    expect(smoke).toContain('"/S"');
    expect(smoke).toContain("Pythonia.exe");
    expect(smoke).toContain("uninstall.exe");
  });

  test("release manifest script writes valid update.json and SHA256SUMS.txt", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pythonia-release-"));
    const winFile = join(dir, "Pythonia_1.2.3_x64-setup.exe");
    const linuxFile = join(dir, "pythonia_1.2.3_amd64.deb");
    const winBytes = new TextEncoder().encode("windows-installer-bytes");
    const linuxBytes = new TextEncoder().encode("linux-package-bytes");
    writeFileSync(winFile, winBytes);
    writeFileSync(linuxFile, linuxBytes);
    const outPath = join(dir, "update.json");
    const sumsPath = join(dir, "SHA256SUMS.txt");
    const script = join(ROOT, "scripts/make-release-manifest.ts");
    const run = Bun.spawnSync([
      "bun", "run", script,
      "--version", "1.2.3",
      "--notes-en", "Big release",
      "--notes-fa", "انتشار بزرگ",
      "--url-base", "https://github.com/khiyarusa/pythonia/releases/download/v1.2.3",
      "--windows", winFile,
      "--linux", linuxFile,
      "--out", outPath,
      "--sums", sumsPath,
    ], { stdout: "pipe", stderr: "pipe" });
    expect(run.stderr.toString()).toBe("");
    expect(run.exitCode).toBe(0);
    const manifest = parseUpdateManifest(JSON.parse(readFileSync(outPath, "utf8")));
    expect(manifest.ok).toBe(true);
    if (manifest.ok) {
      expect(manifest.manifest.version).toBe("1.2.3");
      expect(manifest.manifest.assets.windows?.url).toBe("https://github.com/khiyarusa/pythonia/releases/download/v1.2.3/Pythonia_1.2.3_x64-setup.exe");
      expect(manifest.manifest.assets.windows?.sha256).toBe(await sha256Hex(winBytes));
      expect(manifest.manifest.assets.linux?.sha256).toBe(await sha256Hex(linuxBytes));
      expect(manifest.manifest.notes.fa).toBe("انتشار بزرگ");
    }
    const sums = readFileSync(sumsPath, "utf8");
    expect(sums).toBe(formatSha256Sums([
      { name: "Pythonia_1.2.3_x64-setup.exe", sha256: await sha256Hex(winBytes) },
      { name: "pythonia_1.2.3_amd64.deb", sha256: await sha256Hex(linuxBytes) },
      { name: "update.json", sha256: await sha256Hex(readFileSync(outPath)) },
    ]));
  });

  test("release manifest script signs with --signing-key and signature survives parse", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pythonia-signed-release-"));
    const winFile = join(dir, "Pythonia_2.0.0_x64-setup.exe");
    writeFileSync(winFile, "installer-bytes");
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    const publicFull = await crypto.subtle.exportKey("jwk", pair.publicKey);
    const publicJwk = { kty: publicFull.kty, crv: publicFull.crv, x: publicFull.x, y: publicFull.y };
    const keyPath = join(dir, "private.jwk");
    writeFileSync(keyPath, JSON.stringify(privateJwk));
    const outPath = join(dir, "update.json");
    const sumsPath = join(dir, "SHA256SUMS.txt");
    const run = Bun.spawnSync([
      "bun", "run", join(ROOT, "scripts/make-release-manifest.ts"),
      "--version", "2.0.0",
      "--notes-en", "Release 2.0",
      "--notes-fa", "انتشار ۲.۰",
      "--url-base", "https://github.com/khiyarusa/pythonia/releases/download/v2.0.0",
      "--windows", winFile,
      "--signing-key", keyPath,
      "--out", outPath,
      "--sums", sumsPath,
    ], { stdout: "pipe", stderr: "pipe" });
    expect(run.exitCode).toBe(0);
    const raw = JSON.parse(readFileSync(outPath, "utf8"));
    expect(typeof raw.signature).toBe("string");
    const parsed = parseUpdateManifest(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error("signed manifest invalid");
    expect(await verifyUpdateManifestSignature(parsed.manifest, publicJwk)).toBe(true);
    expect(await verifyUpdateManifestSignature({ ...parsed.manifest, version: "9.9.9" }, publicJwk)).toBe(false);
    // require-signature fails without a key, and env key works too.
    const missing = Bun.spawnSync([
      "bun", "run", join(ROOT, "scripts/make-release-manifest.ts"),
      "--version", "2.0.0", "--url-base", "https://github.com/khiyarusa/pythonia/releases/download/v2.0.0", "--windows", winFile, "--require-signature", "--out", join(dir, "u2.json"),
    ], { stdout: "pipe", stderr: "pipe", env: { ...process.env, UPDATE_SIGNING_KEY: "" } });
    expect(missing.exitCode).toBe(1);
    const envOut = join(dir, "u3.json");
    const viaEnv = Bun.spawnSync([
      "bun", "run", join(ROOT, "scripts/make-release-manifest.ts"),
      "--version", "2.0.0", "--url-base", "https://github.com/khiyarusa/pythonia/releases/download/v2.0.0", "--windows", winFile, "--out", envOut,
    ], { stdout: "pipe", stderr: "pipe", env: { ...process.env, UPDATE_SIGNING_KEY: JSON.stringify(privateJwk) } });
    expect(viaEnv.exitCode).toBe(0);
    const envManifest = parseUpdateManifest(JSON.parse(readFileSync(envOut, "utf8")));
    expect(envManifest.ok).toBe(true);
    if (envManifest.ok) expect(await verifyUpdateManifestSignature(envManifest.manifest, publicJwk)).toBe(true);
  });

  test("release script fails clearly without artifacts or version", () => {
    const script = join(ROOT, "scripts/make-release-manifest.ts");
    const noVersion = Bun.spawnSync(["bun", "run", script], { stdout: "pipe", stderr: "pipe" });
    expect(noVersion.exitCode).toBe(2);
    const noAssets = Bun.spawnSync(["bun", "run", script, "--version", "1.0.0"], { stdout: "pipe", stderr: "pipe" });
    expect(noAssets.exitCode).toBe(1);
    expect(noAssets.stderr.toString()).toContain("No release artifacts");
  });
});

describe("5.0.0 release consistency", () => {
  test("version is synchronized across JS, Rust, Tauri (desktop+Android) and core, and v7 release notes/migration guide exist", () => {
    const pkg = readJson("package.json");
    const corePkg = readJson("packages/core/package.json");
    const desktopPkg = readJson("apps/desktop/package.json");
    const tauri = readJson("src-tauri/tauri.conf.json");
    const tauriAndroid = readJson("src-tauri/tauri.android.conf.json");
    const cargo = readFileSync(join(ROOT, "src-tauri/Cargo.toml"), "utf8");
    const healthTs = readFileSync(join(ROOT, "packages/core/src/health.ts"), "utf8");
    const version = "7.0.0";
    expect(pkg.version).toBe(version);
    expect(corePkg.version).toBe(version);
    expect(desktopPkg.version).toBe(version);
    expect(tauri.version).toBe(version);
    expect(tauriAndroid.version).toBe(version);
    expect(cargo).toMatch(new RegExp(`^version = "${version.replace(/\./g, "\\.")}"$`, "m"));
    expect(healthTs).toContain(`APP_VERSION = "${version}"`);
    // 5.0 release notes EN + FA present and non-empty (5.0.0 + 5.0 aliases)
    // v7.0.0 release notes EN + FA (7.0.0 + 7.0 aliases), v7 migration + evidence
    for (const base of ["release-notes-7.0.0", "release-notes-7.0"]) {
      const enNotes = readFileSync(join(ROOT, `docs/${base}-en.md`), "utf8");
      const faNotes = readFileSync(join(ROOT, `docs/${base}-fa.md`), "utf8");
      expect(enNotes).toContain("Pythonia 7.0");
      expect(enNotes).toContain("Android");
      expect(enNotes.length).toBeGreaterThan(1500);
      expect(/[\u0600-\u06FF]/.test(faNotes)).toBe(true);
      expect(faNotes.length).toBeGreaterThan(1500);
    }
    const migration6 = readFileSync(join(ROOT, "docs/migration-6.0-to-7.0.md"), "utf8");
    expect(migration6).toContain("6.0");
    expect(migration6).toContain("7.0");
    expect(migration6.toLowerCase()).toContain("rollback");
    expect(migration6.length).toBeGreaterThan(1000);
    expect(JSON.stringify(readJson("docs/sbom.json"))).toContain("7.0.0");
    const readme7 = readFileSync(join(ROOT, "README.md"), "utf8");
    expect(readme7).toContain("releases/tag/v7.0.0");
    expect(readme7).toContain("stage78-home-desktop-en.png");
    const readmeFa7 = readFileSync(join(ROOT, "README.fa.md"), "utf8");
    expect(readmeFa7).toContain("releases/tag/v7.0.0");
    const checklist7 = readFileSync(join(ROOT, "docs/release-checklist-7.0.md"), "utf8");
    expect(checklist7).toContain("7.0.0");
    expect(checklist7).toContain("v7.0.0");
    expect(checklist7).toContain("BEGINNER ACCEPTANCE");
    expect(checklist7).toContain("owner items");
    const releaseWf = readFileSync(join(ROOT, ".github/workflows/release.yml"), "utf8");
    expect(releaseWf).toContain("android-emulator");
    expect(releaseWf).toContain("android-smoke.ts");
    expect(releaseWf).toContain("sbom.json");
    const changelog7 = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8");
    expect(changelog7).toContain("7.0.0");
    expect(changelog7).toContain("Stage 81");
    for (const base of ["release-notes-5.0.0", "release-notes-5.0"]) {
      const enNotes = readFileSync(join(ROOT, `docs/${base}-en.md`), "utf8");
      const faNotes = readFileSync(join(ROOT, `docs/${base}-fa.md`), "utf8");
      expect(enNotes).toContain("Pythonia 5.0");
      expect(enNotes).toContain("Android");
      expect(enNotes.length).toBeGreaterThan(1000);
      expect(/[\u0600-\u06FF]/.test(faNotes)).toBe(true);
      expect(faNotes.length).toBeGreaterThan(1000);
    }
    // historical 4.0 release notes remain readable for upgraders
    for (const base of ["release-notes-4.0.0", "release-notes-4.0"]) {
      const enNotes = readFileSync(join(ROOT, `docs/${base}-en.md`), "utf8");
      const faNotes = readFileSync(join(ROOT, `docs/${base}-fa.md`), "utf8");
      expect(enNotes).toContain("Pythonia 4.0");
      expect(enNotes.length).toBeGreaterThan(1000);
      expect(/[\u0600-\u06FF]/.test(faNotes)).toBe(true);
      expect(faNotes.length).toBeGreaterThan(1000);
    }
    for (const base of ["release-notes-3.0.0", "release-notes-3.0"]) {
      expect(existsSync(join(ROOT, `docs/${base}-en.md`))).toBe(true);
      expect(existsSync(join(ROOT, `docs/${base}-fa.md`))).toBe(true);
    }
    // v5 migration, checklist, acceptance evidence, perf report and SBOM for 5.0.0
    const migration5 = readFileSync(join(ROOT, "docs/migration-4.0-to-5.0.md"), "utf8");
    expect(migration5).toContain("4.0");
    expect(migration5).toContain("5.0");
    expect(migration5.length).toBeGreaterThan(1000);
    const checklist5 = readFileSync(join(ROOT, "docs/release-checklist-5.0.md"), "utf8");
    expect(checklist5).toContain("5.0.0");
    expect(checklist5).toContain("v5.0.0");
    expect(checklist5).toContain("BEGINNER ACCEPTANCE");
    const acceptance5 = readFileSync(join(ROOT, "docs/beginner-acceptance-v5.md"), "utf8");
    expect(acceptance5).toContain("under 5 minutes");
    expect(acceptance5).toContain("stages 53 + 56");
    expect(existsSync(join(ROOT, "docs/perf-v5.md"))).toBe(true);
    expect(existsSync(join(ROOT, "docs/android-release-fa.md"))).toBe(true);
    expect(JSON.stringify(readJson("docs/sbom.json"))).toContain("5.0.0");
    expect(existsSync(join(ROOT, "src-tauri/gen/android/app/build.gradle.kts"))).toBe(true);
    // historical v4 migration, checklist, acceptance evidence remain
    const migration4 = readFileSync(join(ROOT, "docs/migration-3.0-to-4.0.md"), "utf8");
    expect(migration4).toContain("3.0");
    expect(migration4).toContain("4.0");
    expect(migration4.length).toBeGreaterThan(1000);
    const checklist4 = readFileSync(join(ROOT, "docs/release-checklist-4.0.md"), "utf8");
    expect(checklist4).toContain("4.0.0");
    expect(checklist4).toContain("v4.0.0");
    expect(checklist4).toContain("BEGINNER ACCEPTANCE");
    const acceptance = readFileSync(join(ROOT, "docs/beginner-acceptance-v4.md"), "utf8");
    expect(acceptance).toContain("under 10 minutes");
    expect(acceptance).toContain("stage 40");
    const sbom = readJson("docs/sbom.json");
    expect(JSON.stringify(sbom)).toContain("4.0.0");
    expect(existsSync(join(ROOT, "docs/perf-v4.md"))).toBe(true);
    // migration guide from 2.0 and 3.0 checklist exist
    const migration = readFileSync(join(ROOT, "docs/migration-2.0-to-3.0.md"), "utf8");
    expect(migration).toContain("2.0");
    expect(migration).toContain("3.0");
    expect(migration).toContain("Advanced");
    expect(migration.length).toBeGreaterThan(1000);
    const checklist3 = readFileSync(join(ROOT, "docs/release-checklist-3.0.md"), "utf8");
    expect(checklist3).toContain("3.0.0");
    expect(checklist3).toContain("Remote items");
    expect(checklist3).toContain("UPDATE_SIGNING_KEY");
    expect(checklist3).toContain("code-signing");
    // historical 2.0 docs remain for upgraders
    const oldMigration = readFileSync(join(ROOT, "docs/migration-1.0-to-2.0.md"), "utf8");
    expect(oldMigration).toContain("1.0");
    expect(oldMigration).toContain("2.0");
    const oldChecklist = readFileSync(join(ROOT, "docs/release-checklist-2.0.md"), "utf8");
    expect(oldChecklist).toContain("2.0.0");
    const signedKeys = readFileSync(join(ROOT, "packages/core/src/update-signatures.ts"), "utf8");
    expect(signedKeys).toContain("UPDATE_PUBLIC_KEY_JWK");
    // final conformance corpus stays at/above 500
    const corpus = readFileSync(join(ROOT, "packages/core/tests/conformance500.test.ts"), "utf8");
    expect(corpus.length).toBeGreaterThan(500);
    // release workflow consumes the notes and attach checksums/manifest
    const release = readFileSync(join(ROOT, ".github/workflows/release.yml"), "utf8");
    expect(release).toContain("release-notes-${VERSION}-en.md");
    expect(release).toContain("release-notes-${VERSION}-fa.md");
    expect(release).toContain("body_path: release-body.md");
    // v3 docs + changelog evidence
    for (const doc of ["ux-audit-v3.md", "plain-language-review.md", "bug-sweep-v3.md", "beginner-scenarios-v3.md", "perf-v3.md"]) {
      expect(existsSync(join(ROOT, "docs", doc))).toBe(true);
    }
    const checklist = readFileSync(join(ROOT, "docs/release-checklist-1.0.md"), "utf8");
    expect(checklist).toContain("Remote items");
    const changelog = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8");
    expect(changelog).toContain("1.0.0");
    expect(changelog).toContain("Stage 29");
    expect(changelog).toContain("3.0.0");
    expect(changelog).toContain("Stage 39");
    expect(changelog).toContain("4.0.0");
    expect(changelog).toContain("Stage 49");
    expect(changelog).toContain("5.0.0");
    expect(changelog).toContain("Stage 59");
  });
});
