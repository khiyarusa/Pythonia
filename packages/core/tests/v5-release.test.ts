import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("stage 58 — Android release signing pipeline (owner secrets only)", () => {
  test("release workflow builds debug APK/AAB always and signs only from owner secrets", () => {
    const wf = read(".github/workflows/release.yml");
    expect(wf).toContain("android-debug:");
    expect(wf).toContain("android-signed:");
    expect(wf).toContain("secrets.ANDROID_KEY_BASE64");
    expect(wf).toContain("secrets.ANDROID_KEY_ALIAS");
    expect(wf).toContain("secrets.ANDROID_KEY_PASSWORD");
    expect(wf).toContain("SIGNING_SKIPPED.txt");
    expect(wf).toContain("release signing skipped");
    expect(wf).toContain('"$APKSIGNER" verify --print-certs');
    expect(wf).toContain("jarsigner -verify");
    expect(wf).toContain("needs: [desktop, android-debug, android-emulator, android-signed]");
    expect(wf).toContain("--android-aab");
    expect(wf).toContain("--android-apk");
    expect(wf).toContain("release-android-debug");
    expect(wf).toContain("release-android-signed");
    expect(wf).toContain("SHA256SUMS-android-debug.txt");
    expect(wf).toContain("SHA256SUMS-android-signed.txt");
    expect(wf).toContain("--android-debug-aab");
    expect(wf).toContain("--android-debug-apk");
    expect(wf).toContain("Append honest Android download notes");
    // Never echo or commit secrets/keystore material.
    expect(wf).not.toMatch(/keytool.*-storepass.*ANDROID/);
    expect(wf).toContain("umask 077");
  });

  test("Gradle signing config reads ignored keystore.properties and no keystore is committed", () => {
    const gradle = read("src-tauri/gen/android/app/build.gradle.kts");
    expect(gradle).toContain('rootProject.file("keystore.properties")');
    expect(gradle).toContain('signingConfig = signingConfigs.getByName("release")');
    expect(gradle).toContain("keystoreProperties[\"storeFile\"]");
    expect(gradle).not.toContain("storePassword = \"");
    expect(gradle).not.toContain("keyPassword = \"");
    for (const rel of [
      "src-tauri/gen/android/keystore.properties",
      "src-tauri/gen/android/key.properties",
      "src-tauri/gen/android/upload-keystore.jks",
      "src-tauri/gen/android/app/upload-keystore.jks",
    ]) {
      expect(existsSync(join(ROOT, rel))).toBe(false);
    }
    const ignore = read("src-tauri/gen/android/.gitignore");
    expect(ignore).toContain("keystore.properties");
    expect(ignore).toContain("key.properties");
    expect(read("src-tauri/gen/android/app/.gitignore")).toContain("*.keystore");
    expect(read("src-tauri/gen/android/app/.gitignore")).toContain("*.jks");
  });

  test("CI has an explicit ephemeral-key signing pipeline test (tagged, never shipped)", () => {
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("android-release-signing-test:");
    expect(ci).toContain("[android-release-test]");
    expect(ci).toContain("ephemeral test keystore");
    expect(ci).toContain("apksigner");
    expect(ci).toContain("jarsigner -verify");
    expect(ci).toContain("pythonia-android-signing-test");
    expect(ci).toContain("--apk --aab");
  });

  test("Persian sideload guide + Play checklist exists with honest limits", () => {
    const doc = read("docs/android-release-fa.md");
    expect(doc.length).toBeGreaterThan(1500);
    expect(/[\u0600-\u06FF]/.test(doc)).toBe(true);
    expect(doc).toContain("نصب از این منبع");
    expect(doc).toContain("Play Protect");
    expect(doc).toContain("ANDROID_KEY_BASE64");
    expect(doc).toContain("Data safety");
    expect(doc).toContain("اجرای پایتون");
    expect(doc).toContain("نمی‌شود");
    expect(doc).toContain("5,000,000");
  });

  test("release manifest checksums Android artifacts but keeps them out of the update manifest", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pythonia-v5-manifest-"));
    const win = join(dir, "Pythonia_5.0.0_x64-setup.exe");
    const aab = join(dir, "Pythonia-5.0.0-android-release.aab");
    const apk = join(dir, "Pythonia-5.0.0-android-release.apk");
    const dapk = join(dir, "Pythonia-5.0.0-android-debug.apk");
    const daab = join(dir, "Pythonia-5.0.0-android-debug.aab");
    writeFileSync(win, "win-bytes");
    writeFileSync(aab, "aab-bytes");
    writeFileSync(apk, "apk-bytes");
    writeFileSync(dapk, "debug-apk-bytes");
    writeFileSync(daab, "debug-aab-bytes");
    const out = join(dir, "update.json");
    const sums = join(dir, "SHA256SUMS.txt");
    const r = Bun.spawnSync([
      "bun", "run", join(ROOT, "scripts/make-release-manifest.ts"),
      "--version", "5.0.0", "--url-base", "https://example.invalid/v5.0.0",
      "--windows", win, "--android-aab", aab, "--android-apk", apk,
      "--android-debug-aab", daab, "--android-debug-apk", dapk,
      "--out", out, "--sums", sums,
    ], { stdout: "pipe", stderr: "pipe" });
    expect(r.exitCode).toBe(0);
    const manifest = JSON.parse(readFileSync(out, "utf8"));
    expect(manifest.assets.windows).toBeTruthy();
    expect(manifest.assets.android).toBeUndefined();
    const sumText = readFileSync(sums, "utf8");
    expect(sumText).toContain("Pythonia_5.0.0_x64-setup.exe");
    expect(sumText).toContain("Pythonia-5.0.0-android-release.aab");
    expect(sumText).toContain("Pythonia-5.0.0-android-release.apk");
    expect(sumText).toContain("Pythonia-5.0.0-android-debug.aab");
    expect(sumText).toContain("Pythonia-5.0.0-android-debug.apk");
    expect(sumText).toContain("update.json");
  });
});
