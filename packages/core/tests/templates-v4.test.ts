import { describe, expect, test, afterAll } from "bun:test";
import { REAL_PROJECT_TEMPLATES, instantiateTemplate, listTemplates, getTemplate } from "../src/templates";
import { THEMES, customizeProject, templateTitle, validateBotToken } from "../src/customize";
import { runProjectOnce, stopAllRuns } from "../src/runner";
import { validateProject } from "../src/validator";
import { generateProjectFiles } from "../src/codegen";

afterAll(() => stopAllRuns());

describe("stage 45 real-project templates", () => {
  test("six real-project templates exist with EN/FA metadata and validate", () => {
    const ids = listTemplates().map((t) => t.id);
    for (const id of ["telegram-bot", "simple-website", "game-2d", "file-organizer", "weather-dashboard", "web-api"]) {
      expect(ids).toContain(id);
      expect(REAL_PROJECT_TEMPLATES).toContain(id as any);
      const tpl = getTemplate(id)!;
      expect(tpl.name.fa).toMatch(/[\u0600-\u06FF]/);
      const project = instantiateTemplate(id)!;
      expect(validateProject(project).filter((d) => d.severity === "error")).toEqual([]);
    }
  });

  test("customize wizard changes name, title, theme for website/game/weather", () => {
    for (const [id, titleVar] of [["simple-website", "SITE_TITLE"], ["game-2d", "GAME_TITLE"], ["weather-dashboard", "DASHBOARD_TITLE"]] as const) {
      const res = customizeProject(id, { name: "My Cool Project", title: "Sara Studio", theme: "ocean" }, "2026-01-01T00:00:00.000Z");
      expect(res.ok).toBe(true);
      const p = res.project!;
      expect(p.name).toBe("My Cool Project");
      const files = generateProjectFiles(p).map((f) => f.content).join("\n");
      expect(files).toContain("Sara Studio");
      expect(files).toContain("ocean");
      expect(files).toContain(titleVar);
    }
  });

  test("bad theme and bad token are rejected with plain errors", () => {
    expect(customizeProject("simple-website", { theme: "neon" }).ok).toBe(false);
    expect(validateBotToken("123456:abcdefghij").ok).toBe(true);
    expect(validateBotToken("bad token with spaces").ok).toBe(false);
    expect(validateBotToken("short").ok).toBe(false);
    expect(customizeProject("telegram-bot", { token: "bad token" }).ok).toBe(false);
  });

  test("bot token stays local — never in project files, only env key/example", () => {
    const token = ["123456789", "AAbbCCddEEffGGhhIIjjKKllMMnnOOpp"].join(":");
    const res = customizeProject("telegram-bot", { name: "Sara Bot", token }, "2026-01-01T00:00:00.000Z");
    expect(res.ok).toBe(true);
    expect(res.envKey).toBe("TELEGRAM_BOT_TOKEN");
    expect(res.envValueLocal).toBe(token);
    expect(res.envExample).toContain("TELEGRAM_BOT_TOKEN=");
    expect(res.envExample).not.toContain(token);
    expect(JSON.stringify(res.project)).not.toContain(token);
    for (const f of generateProjectFiles(res.project!)) expect(f.content).not.toContain(token);
  });

  test("every real-project template runs end-to-end headless (including customized)", async () => {
    const cases: Array<{ id: string; options?: any; expect: string[] }> = [
      { id: "telegram-bot", expect: ["Hi! Send me any message", "You said: Hello Pythonia"] },
      { id: "simple-website", options: { title: "Sara Site", theme: "ocean" }, expect: ["<title>Sara Site</title>", "<main class=ocean>", "Built page: Sara Site (theme: ocean)"] },
      { id: "game-2d", options: { title: "My Quest", theme: "dark" }, expect: ["== My Quest ==", "P..#", "...T", "Theme: dark"] },
      { id: "file-organizer", expect: ["holiday.jpg -> Pictures", "notes.txt -> Other"] },
      { id: "weather-dashboard", options: { title: "Home Weather", theme: "light" }, expect: ["== Home Weather ==", "Tehran: 22C sunny", "Theme: light"] },
      { id: "web-api", expect: ['GET /health -> {"status": "ok"}'] },
    ];
    for (const c of cases) {
      const custom = c.options ? customizeProject(c.id, c.options) : { ok: true, project: instantiateTemplate(c.id)! };
      expect(custom.ok).toBe(true);
      const res = await runProjectOnce(custom.project!, { timeoutMs: 5000 });
      expect(res.status).toBe("exited");
      expect(res.exitCode).toBe(0);
      const out = res.chunks.map((x) => x.text).join("");
      for (const line of c.expect) expect(out).toContain(line);
    }
  });
});
