import { describe, expect, test } from "bun:test";
import { BEGINNER_PATHS, checkBeginnerPath, findBeginnerPath } from "../src/beginner-paths";
import { instantiateTemplate, listTemplates } from "../src/templates";
import { projectHasBlockKind } from "../src/curriculum";

const BLOCK_TYPES = new Set([
  "py_print", "py_input", "py_assign", "py_var", "py_walrus", "py_list", "py_augassign", "py_list_get",
  "py_list_append", "py_text", "py_number", "py_bool", "py_math", "py_compare", "py_fstring", "py_join",
  "py_len", "py_to_str", "py_to_num", "py_not", "py_boolop", "py_if", "py_ifelse", "py_for", "py_while",
  "py_return", "py_break", "py_continue", "py_raw", "py_raw_expr", "py_class", "py_dataclass", "py_enum",
  "py_method", "py_field", "py_attr", "py_set_attr", "py_call", "py_exprstmt", "py_async_method", "py_await",
  "py_async_for", "py_listcomp", "py_dictcomp", "py_setcomp", "py_genexp", "py_yield_stmt", "py_yield_from",
  "py_with", "py_assert", "py_test", "py_import", "py_from_import", "py_env_get", "py_web_app", "py_web_route",
  "py_pd_csv", "py_pd_head", "py_plot", "py_plot_show", "py_bot_token", "py_bot_send", "py_game_init",
  "py_game_window", "py_game_draw_rect", "py_game_flip", "py_game_quit", "py_http_get", "py_file_read",
  "py_file_write", "py_ai_client", "py_ai_ask",
]);

describe("stage 63 — five 3-minute beginner paths", () => {
  test("all five required paths exist, bilingual, short and reference real block types", () => {
    const required = ["first-app", "telegram-bot", "simple-website", "guessing-game", "file-work"];
    expect(BEGINNER_PATHS.length).toBeGreaterThanOrEqual(5);
    for (const id of required) expect(findBeginnerPath(id)).toBeTruthy();
    for (const p of BEGINNER_PATHS) {
      expect(p.minutes).toBeLessThanOrEqual(3);
      expect(p.steps.length).toBeGreaterThanOrEqual(3);
      for (const lang of ["en", "fa"] as const) {
        for (const text of [p.title[lang], p.goal[lang], p.commonMistake[lang], p.solution[lang], p.challenge[lang]]) {
          expect(text.trim().length).toBeGreaterThan(3);
        }
        if (lang === "fa") expect(/[\u0600-\u06FF]/.test(p.goal.fa)).toBe(true);
      }
      for (const step of p.steps) {
        expect(BLOCK_TYPES.has(step.blockType)).toBe(true);
        expect(step.title.en.length).toBeGreaterThan(2);
        expect(/[\u0600-\u06FF]/.test(step.body.fa)).toBe(true);
      }
      // Common mistake has a concrete solution and a challenge.
      expect(p.solution.en.length).toBeGreaterThan(10);
      expect(p.challenge.en.length).toBeGreaterThan(10);
    }
  });

  test("automatic check uses real events, template and project blocks", () => {
    const first = findBeginnerPath("first-app")!;
    expect(checkBeginnerPath(first, { events: {} }).ok).toBe(false);
    const hello = instantiateTemplate("greeter")!;
    expect(checkBeginnerPath(first, { events: { "run-program": "now" }, project: hello }).ok).toBe(true);
    expect(checkBeginnerPath(first, { events: { "run-program": "now" }, project: null }).ok).toBe(false);

    const cases: Array<[string, string]> = [
      ["telegram-bot", "telegram-bot"],
      ["simple-website", "simple-website"],
      ["guessing-game", "guessing"],
      ["file-work", "file-organizer"],
    ];
    for (const [pathId, templateId] of cases) {
      const p = findBeginnerPath(pathId)!;
      const tpl = instantiateTemplate(templateId);
      expect(tpl).toBeTruthy();
      // Each referenced required block kind really exists in the shipped template.
      for (const kind of p.requiredBlockKinds ?? []) {
        expect(projectHasBlockKind(tpl, kind)).toBe(true);
      }
      // Not passed before the template is used; passed once it is used.
      expect(checkBeginnerPath(p, { events: {}, project: tpl, templateId: null }).ok).toBe(false);
      expect(checkBeginnerPath(p, { events: { "use-template": "now" }, project: tpl, templateId }).ok).toBe(true);
    }
  });

  test("every path template id resolves to a real template", () => {
    const ids = new Set(listTemplates().map((t) => t.id));
    for (const p of BEGINNER_PATHS) {
      if (p.templateId) expect(ids.has(p.templateId)).toBe(true);
    }
  });
});
