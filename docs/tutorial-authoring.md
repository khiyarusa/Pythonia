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
