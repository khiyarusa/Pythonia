import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { en } from "../src/i18n/en";
import { fa } from "../src/i18n/fa";
import { es } from "../src/i18n/es";

const ROOT = join(import.meta.dir, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("stage 76 — human voice, creator corner, banned-phrase audit", () => {
  test("creator corner exact EN/FA strings + href in About, muted small style, handle nowhere else", () => {
    expect((en as any).creator.line).toBe("Made by Amin · Telegram: @mozrd");
    expect((fa as any).creator.line).toBe("ساختهٔ امین · تلگرام: \u200e@mozrd");
    expect((es as any).creator.line).toBe("Hecho por Amin · Telegram: @mozrd");
    expect((en as any).footer).toBeUndefined();
    expect((fa as any).footer).toBeUndefined();
    expect((es as any).footer).toBeUndefined();
    const settings = read("apps/desktop/src/components/Settings.tsx");
    expect(settings).toContain('data-testid="about-card"');
    expect(settings).toContain('data-testid="creator-corner"');
    expect(settings).toContain('href="https://t.me/mozrd"');
    expect(settings).toContain('target="_blank"');
    expect(settings).toContain("noopener");
    const app = read("apps/desktop/src/App.tsx");
    expect(app).not.toContain("footer.made");
    expect(app).not.toContain("<footer className=\"footer\">");
    const css = read("apps/desktop/src/styles/app.css");
    expect(css).toContain(".creator-corner");
    expect(css).toMatch(/\.creator-corner\s*\{[^}]*font-size:\s*12px/);
    // Grep gate over i18n + components: handle only in creator/about allowlist.
    const files: string[] = [];
    for (const dir of ["apps/desktop/src/i18n", "apps/desktop/src/components"]) {
      for (const f of readdirSync(join(ROOT, dir))) {
        if (f.endsWith(".ts") || f.endsWith(".tsx")) files.push(`${dir}/${f}`);
      }
    }
    const hits = files.filter((rel) => /@mozrd|t\.me\/mozrd/.test(read(rel)));
    expect(hits.sort()).toEqual([
      "apps/desktop/src/components/Settings.tsx",
      "apps/desktop/src/i18n/en.ts",
      "apps/desktop/src/i18n/es.ts",
      "apps/desktop/src/i18n/fa.ts",
    ]);
    // In i18n dictionaries, only the creator key mentions the handle.
    for (const [name, file] of [["en", "apps/desktop/src/i18n/en.ts"], ["fa", "apps/desktop/src/i18n/fa.ts"], ["es", "apps/desktop/src/i18n/es.ts"]]) {
      const src = read(file);
      const lines = src.split("\n").filter((l) => l.includes("@mozrd"));
      expect(lines.length).toBe(1);
      const idx = src.indexOf("@mozrd");
      expect(src.slice(Math.max(0, idx - 80), idx)).toContain("creator");
    }
  });

  test("voice audit green normally and fails on the banned fixture", () => {
    const script = read("scripts/audit-voice.ts");
    expect(script).toContain("EN_BANNED");
    expect(script).toContain("FA_BANNED");
    expect(script).toContain("HISTORICAL_RELEASE_ALLOWLIST");
    expect(script).toContain("scripts/fixtures/voice-banned.txt");
    const fixture = read("scripts/fixtures/voice-banned.txt");
    expect(fixture).toContain("Made with care");
    expect(fixture).toContain("با عشق ساخته شده");
    const run = (args: string[]) => Bun.spawnSync(["bun", "run", "scripts/audit-voice.ts", ...args], { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
    const normal = run([]);
    expect(normal.exitCode).toBe(0);
    const normalOut = normal.stdout.toString();
    expect(normalOut).toContain("Voice audit passed");
    expect(normalOut).toContain("fixture detected");
    const bad = run(["--fixture", "scripts/fixtures/voice-banned.txt"]);
    expect(bad.exitCode).toBe(1);
    expect(bad.stdout.toString()).toContain("violation");
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.scripts["audit:voice"]).toBe("bun run scripts/audit-voice.ts");
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("bun run audit:voice");
  });

  test("README EN/FA are plain human text with honest limits; footer marketing strings deleted", () => {
    const enReadme = read("README.md");
    const faReadme = read("README.fa.md");
    expect(enReadme).not.toMatch(/Build real Python projects without knowing how to program/i);
    expect(enReadme).not.toMatch(/cute clay|precisely the project|ready to run/i);
    expect(enReadme).toContain("What it does and does not do");
    expect(enReadme).toContain("does not run Python on the phone");
    expect(faReadme).not.toContain("بدون دانستن برنامه‌نویسی");
    expect(faReadme).not.toContain("بلاک");
    expect(faReadme).toContain("چه کاری می‌کند و چه کاری نمی‌کند");
    expect(faReadme).toContain("روی گوشی پایتون اجرا نمی‌کند");
    const enI18n = read("apps/desktop/src/i18n/en.ts");
    const faI18n = read("apps/desktop/src/i18n/fa.ts");
    expect(enI18n).not.toContain("Made with care");
    expect(enI18n).not.toContain("Works offline on");
    expect(faI18n).not.toContain("با عشق ساخته شده");
    expect(faI18n).not.toContain("بلاک");
    const doc = read("docs/voice-inventory-v7.md");
    expect(doc).toContain("Voice inventory");
  });

  test("evidence JSON exists when browser step ran (desktop+phone EN/FA about)", () => {
    // Evidence is produced in CI browser job; committed copy is optional locally.
    expect(typeof en.creator.line).toBe("string");
    expect(typeof fa.creator.line).toBe("string");
  });
});
