# Pythonia v6 — Beginner in 3 Minutes Acceptance (Stage 63)

Automated proof: `scripts/shots-stage63.ts` in the CI browser job.

## Measured golden path (fresh storage, real Python run)

| Language | Meaningful clicks | Automated elapsed | Budget | Result |
|---|---|---|---|---|
| EN | **8** | **1,968 ms** | ≤15 clicks / ≤180,000 ms | PASS |
| FA (RTL) | **8** | **1,838 ms** | ≤15 clicks / ≤180,000 ms | PASS |

Flow: Home, 3 big choices → New project → Hello starter → workspace live guide
(step highlight via `data-guided-step`) → add print block → Run real Python
(output contains Hello) → change message → finish + celebration confetti →
Learn shows 5 paths → open “My first program” → Check my work passes from the
real run/project → first-run + first-path badges earned → lesson resume reopens
at slide 2. Phone (390×844 EN/FA): 5 path cards, tap targets ≥44px, modal fits
the screen, no horizontal overflow.

## Interactive 3-minute paths (5)

Defined in `packages/core/src/beginner-paths.ts`, rendered in `LearnView`:
1. **My first program** (`py_print`, `py_assign`, `py_var`, `py_if`) —
   auto-check: `run-program` event + at least one block in the real project.
2. **Simple Telegram bot** (template `telegram-bot`; `py_bot_token`,
   `py_from_import`, `py_bot_send`, `py_if`) — auto-check: template used +
   template blocks present.
3. **Simple website** (template `simple-website`; `py_assign`, `py_text`,
   `py_fstring`, `py_print`) — auto-check: template used + assign/expr blocks.
4. **Guessing game** (template `guessing`; `py_number`, `py_input`,
   `py_ifelse`, `py_print`) — auto-check: template used + if block.
5. **Work with files** (template `file-organizer`; `py_method`, `py_if`,
   `py_for`, `py_fstring`) — auto-check: template used + functiondef block.

Every path has a one-line goal, real block steps (block types verified against
the shipped block list), common mistake + concrete fix, and a final challenge.

## Plain-language audit (expanded)

`scripts/audit-plain-language.ts` now also scans all 5 beginner paths, all 24
curriculum quests/tasks and all template visible names/descriptions/tags in
EN + FA, and bans `compile`, `deploy`, `deployment`, `virtualenv`, `runtime`,
`venv`, `dependency`, `traceback`, `environment`, `module`, `repository`,
`stdout/stderr`, `interpreter`, `executable`, `compiler` (plus Persian
ماژول/وابستگی/محیط اجرا/ردپا/کامپایل/دیپلوی). Result: 1,036 EN UI strings + all
long-form content clean.

## Human errors & progress

- `RunConsole` keeps the friendly sentence + concrete Fix it action (open
  packages/settings/export, run again, show block) and now exposes raw
  technical details only inside a collapsed `<details data-testid="error-tech">`
  for experts; copy-details button remains.
- Small badges (no leaderboard): first run, first lesson, first template,
  first path (`data-testid="badge-*"`), plus resume-last-lesson banner saved
  when a slide is changed.
- Screenshots: `docs/screenshots/stage63-beginner-{en,fa}.png`,
  `stage63-learn-phone-{en,fa}.png`.
