# Tutorial authoring format (v4, stage 43)

Tutorials are plain JSON/TypeScript objects validated by
`validateTutorial()` in `packages/core/src/tutorials.ts`. They work offline;
no URLs, networks or remote assets are allowed.

```json
{
  "id": "first-program",
  "level": "beginner",
  "minutes": 3,
  "title": { "en": "Your first program", "fa": "اولین برنامه‌ات" },
  "desc": { "en": "…", "fa": "…" },
  "steps": [
    {
      "id": "search",
      "action": "click",
      "target": "[data-testid=block-search]",
      "ghostFrom": "[data-testid=canvas-toolbar]",
      "durationMs": 6000,
      "title": { "en": "Find a block", "fa": "یک بلوک پیدا کن" },
      "body": { "en": "Click the search box…", "fa": "روی کادر جستجو کلیک کن…" },
      "tip": { "en": "…", "fa": "…" }
    }
  ]
}
```

Fields:
- `id` lowercase-with-dashes, unique in the catalog.
- `level`: `beginner` | `intermediate`; `minutes`: 1..60.
- `steps[].action`: `click` | `drag` | `type` | `run` | `explain`.
- `target`: CSS selector of the real UI element to spotlight (Ghost cursor
  travels to its centre; spotlight follows it while drawers move).
- `ghostFrom` (optional): selector where the drag/click demo starts.
- `durationMs` (optional): 500..20000 ms for the ghost demo pace.
- `title`, `body` (and optional `tip`) must include both `en` and `fa`.

Runtime behavior: `createTutorialRun` → `advanceTutorial` / `backTutorial` /
`pauseTutorial` / `replayTutorialStep`; progress is stored locally in
`pythonia.tutorial.v4` using `recordTutorialProgress` + `parseTutorialProgress`.

## v6 template & library authoring checklist (stage 66)

- Give every template `id`, bilingual `name`/`desc`/`tour`, `level`, `minutes`,
  `tags`, explicit `dependencies` (empty when it runs with plain Python) and
  `build()` using IR nodes only (no remote URLs, no secrets).
- `bun test packages/core/tests/v6-templates.test.ts` must stay green: every
  template is instantiated, exported, copied to a temp folder and compiled with
  `python -m py_compile`; dependency-free templates are executed for real.
- Secrets only via `env` + `.env.example` (never literal tokens in blocks).
- Library packs: curated packs plus plain-language PyPI search; install runs in
  the project's own library box, writes a lockfile, supports rollback and keeps
  an offline cache. Human security warning copy lives in `i18n/*.ts`.
- Import: unsupported Python is preserved verbatim as a Raw Code block; the
  coverage report counts converted vs raw statements honestly.
