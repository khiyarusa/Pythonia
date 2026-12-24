import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const src = (rel: string) => readFileSync(new URL(`../src/${rel}`, import.meta.url), "utf8");

describe("stage 53 — phone UI, touch and safe areas", () => {
  test("mobile bottom navigation has exactly four destinations and is wired in App", () => {
    const app = src("App.tsx");
    expect(app).toContain('data-testid="mobile-nav"');
    const ids = [...app.matchAll(/data-testid="mobile-nav-(home|build|learn|more)"/g)].map((m) => m[1]);
    expect(ids).toEqual(["home", "build", "learn", "more"]);
    expect(app).toContain("t.mobile.navLabel");
  });

  test("viewport enables safe-area insets and CSS provides sheets, touch targets and RTL", () => {
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    expect(html).toContain("viewport-fit=cover");
    const css = src("styles/app.css");
    expect(css).toContain(".mobile-nav { display: none; }");
    expect(css).toContain("env(safe-area-inset-bottom)");
    expect(css).toContain("min-height: 44px");
    expect(css).toContain("sheet-up");
    expect(css).toContain("touch-action: none");
    expect(css).toContain(".drawer-scrim");
    expect(css).toContain(".workspace.v4-canvas-first .drawer-panel {");
    expect(css).toContain('content: "←"');
  });

  test("Android shows an honest run-on-computer guide instead of a fake run button", () => {
    const rc = src("components/RunConsole.tsx");
    expect(rc).toContain("isAndroidApp");
    expect(rc).toContain('data-mode="android-guide"');
    expect(rc).toContain("t.androidRun.title");
    expect(rc).toContain("if (android) return;");
    expect(rc).toContain('data-testid="android-export-cta"');
    expect(src("platform.ts")).toContain("isAndroidApp");
    const ws = src("components/Workspace.tsx");
    expect(ws).toContain('data-platform={isAndroidApp() ? "android" : "web"}');
    expect(ws).toContain('data-testid="drawer-scrim"');
  });

  test("block editor supports pinch zoom with narrow start scale and no scroll hijack", () => {
    const ed = src("components/BlockEditor.tsx");
    expect(ed).toContain("pinch: true");
    expect(ed).toContain("isNarrowViewport()");
    expect(ed).toContain("startScale: narrow ? 0.72 : 0.95");
  });

  test("EN and FA mobile copy exists and Persian is real", () => {
    const en = src("i18n/en.ts");
    const fa = src("i18n/fa.ts");
    for (const key of ["navLabel", "build", "more"]) {
      expect(en).toContain(`${key}:`);
      expect(fa).toContain(`${key}:`);
    }
    for (const key of ["title", "body", "exportCta", "shareCta", "copyCta", "honestNote"]) {
      expect(en).toContain(`${key}:`);
      expect(fa).toContain(`${key}:`);
    }
    expect(fa).toContain("روی کامپیوتر اجرا کن");
    expect(fa).toContain("این اپ روی گوشی پایتون اجرا نمی‌کند.");
  });
});
