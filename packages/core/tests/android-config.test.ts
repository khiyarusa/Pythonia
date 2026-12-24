import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..", "..");
const ANDROID = join(ROOT, "src-tauri", "gen", "android");

function readJson(rel: string): any {
  return JSON.parse(readFileSync(join(ROOT, rel), "utf8"));
}

describe("stage 51 — Android Tauri project", () => {
  test("android config locks identifier app.pythonia.mobile and syncs version", () => {
    const pkg = readJson("package.json");
    const base = readJson("src-tauri/tauri.conf.json");
    const android = readJson("src-tauri/tauri.android.conf.json");
    expect(base.identifier).toBe("app.pythonia.desktop");
    expect(android.identifier).toBe("app.pythonia.mobile");
    expect(android.version).toBe(pkg.version);
    expect(android.bundle.android.minSdkVersion).toBe(24);
    expect(base.build.beforeBuildCommand).toContain("build:web");
    expect(base.build.frontendDist).toBe("../apps/desktop/dist");
  });

  test("generated Gradle project exists with committed sources and debug ignore rules", () => {
    for (const rel of [
      "settings.gradle",
      "build.gradle.kts",
      "gradlew",
      "gradlew.bat",
      "gradle/wrapper/gradle-wrapper.properties",
      "app/build.gradle.kts",
      "app/src/main/AndroidManifest.xml",
      "app/src/main/java/app/pythonia/mobile/MainActivity.kt",
      "app/src/main/res/values/strings.xml",
    ]) {
      expect(existsSync(join(ANDROID, rel))).toBe(true);
    }
    const ignore = readFileSync(join(ANDROID, ".gitignore"), "utf8");
    expect(ignore).toContain("local.properties");
    expect(ignore).toContain("key.properties");
    expect(readFileSync(join(ANDROID, "app/.gitignore"), "utf8")).toContain("*.keystore");
    // No secret/keystore files committed
    for (const bad of ["local.properties", "key.properties", "app/keystore.jks"]) {
      expect(existsSync(join(ANDROID, bad))).toBe(false);
    }
    const gradle = readFileSync(join(ANDROID, "app/build.gradle.kts"), "utf8");
    expect(gradle).toContain('namespace = "app.pythonia.mobile"');
    expect(gradle).toContain('applicationId = "app.pythonia.mobile"');
    expect(gradle).toContain("minSdk = 24");
    expect(gradle).toContain("compileSdk = 37");
  });

  test("Android manifest asks only for the justified INTERNET permission and supports RTL", () => {
    const manifest = readFileSync(join(ANDROID, "app/src/main/AndroidManifest.xml"), "utf8");
    const perms = [...manifest.matchAll(/<uses-permission[^>]*android:name="([^"]+)"/g)].map((m) => m[1]);
    expect(perms).toEqual(["android.permission.INTERNET"]);
    expect(manifest).toContain('android:supportsRtl="true"');
    expect(manifest).not.toContain("leanback");
    expect(manifest).not.toContain("LEANBACK_LAUNCHER");
    expect(manifest).toContain('android:exported="false"');
    expect(manifest).toContain("FileProvider");
    for (const forbidden of ["CAMERA", "RECORD_AUDIO", "ACCESS_FINE_LOCATION", "READ_CONTACTS", "READ_EXTERNAL_STORAGE", "WRITE_EXTERNAL_STORAGE", "MANAGE_EXTERNAL_STORAGE"]) {
      expect(manifest).not.toContain(forbidden);
    }
    const strings = readFileSync(join(ANDROID, "app/src/main/res/values/strings.xml"), "utf8");
    expect(strings).toContain("Pythonia");
  });

  test("Android launcher icons are generated from the Pythonia brand icon", () => {
    for (const density of ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) {
      for (const name of ["ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"]) {
        const p = join(ANDROID, "app/src/main/res", `mipmap-${density}`, name);
        expect(existsSync(p)).toBe(true);
      }
    }
    expect(existsSync(join(ANDROID, "app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml"))).toBe(true);
    // The adaptive icon background color is declared exactly once (Gradle
    // rejects duplicate resources, caught by the first real CI Android build).
    const bgColor = readFileSync(join(ANDROID, "app/src/main/res/values/ic_launcher_background.xml"), "utf8");
    expect(bgColor).toContain('name="ic_launcher_background"');
    expect(readFileSync(join(ANDROID, "app/src/main/res/values/colors.xml"), "utf8")).not.toContain('name="ic_launcher_background"');
  });

  test("desktop and mobile capabilities are separate and minimal", () => {
    const cap = readJson("src-tauri/capabilities/default.json");
    expect(cap.windows).toEqual(["main"]);
    expect(cap.permissions).toEqual(["core:default"]);
    expect(cap.platforms.sort()).toEqual(["linux", "macOS", "windows"]);
    const mobile = readJson("src-tauri/capabilities/mobile.json");
    expect(mobile.windows).toEqual(["main"]);
    expect(mobile.permissions).toEqual(["core:default"]);
    expect(mobile.platforms).toEqual(["android"]);
  });

  test("Android docs explain permissions in EN/FA and CI builds debug APK/AAB", () => {
    const doc = readFileSync(join(ROOT, "docs/android.md"), "utf8");
    expect(doc).toContain("app.pythonia.mobile");
    expect(doc).toContain("INTERNET");
    expect(/[\u0600-\u06FF]/.test(doc)).toBe(true);
    expect(doc.toLowerCase()).toContain("does not bundle cpython");
    const ci = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8");
    expect(ci).toContain("android-build");
    expect(ci).toContain("27.2.12479018");
    expect(ci).toContain("android build --debug --apk --aab");
    expect(ci).toContain("platforms;android-37.0");
    expect(ci).toContain("build-tools;37.0.0");
    expect(ci).toContain("dtolnay/rust-toolchain@1.92.0");
    expect(ci).not.toContain("dtolnay/rust-toolchain@1.97.0");
    expect(ci).toContain("cargo generate-lockfile --manifest-path src-tauri/Cargo.toml");
    const cargo = readFileSync(join(ROOT, "src-tauri/Cargo.toml"), "utf8");
    expect(cargo).toContain('rust-version = "1.77.2"');
    expect(cargo).toContain('cargo-platform = "=0.3.2"');
  });
});
