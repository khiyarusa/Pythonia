# Progress

> Continuous autonomous mode. Each stage is committed locally once its gates
> pass; see the end of each section for evidence and honest gaps.

## Stage 00 — Foundation ✅ (local gates green; remote CI pending push)
Plan: monorepo (core engine + React/TS UI + Tauri 2 shell), design tokens,
i18n (EN/FA RTL) skeleton, CI workflow, EN/FA screenshots.

Completed:
- Bun workspaces: `packages/core` (health, CLI, local API server), `apps/desktop`
  (React 18 + TS bundled by Bun), `src-tauri` (Tauri 2 shell, generated icons).
- Design tokens in `apps/desktop/src/styles/tokens.css`: 8 pastel block families,
  16/20/24/28px radii, clay shadows, dark theme, reduced-motion, WCAG AA check.
- i18n: `en.ts` / `fa.ts` with identical key sets, `document.dir = rtl` for FA,
  language/theme/calm-motion switches persist to localStorage.
- Welcome shell rendered and screenshotted in real headless Chromium.
- CI workflow `.github/workflows/ci.yml`: unit tests + web build on
  Ubuntu/Windows/macOS, Tauri build on Ubuntu/Windows.

Evidence:
- `bun test`: 9 pass, 0 fail (health, i18n parity/non-empty/Persian text, tokens
  incl. WCAG contrast, reduced motion, dark mode).
- `bun run build:web`: bundles 13 modules (~0.34 MB JS, 6.7 KB CSS).
- Screenshots: `docs/screenshots/stage00-home-en.png`, `stage00-home-fa.png`
  (1280x820, real app, RTL verified visually).
- `bun run packages/core/src/cli.ts version` → JSON health payload.

Honest gaps / notes:
- This server has no Rust toolchain and ~250 MB available RAM. The Tauri crate
  is written against Tauri 2 conventions and CI builds it on GitHub Actions,
  but the desktop binary was **not compiled locally**. Local evidence covers
  engine, UI build, browser rendering and screenshots.
- No git remote or `gh` auth on this server, so remote CI has not run yet;
  commits are local for the owner's Muse sync. Because of that, the
  "Full CI green" gate is marked pending-remote, not verified.
- Playwright/Chromium from `/opt/meta-chromium` requires a signed WebGL policy
  and blocks localhost in headless mode; screenshots/tests use standard
  Chrome for Testing `chrome-headless-shell` at `/tmp/opencode/chs/...`
  (override with `CHROME_BIN`). A CI step should install it.

## Stage 01 — Cute Shell & Onboarding ✅ (local gates green)
Plan: home screen with project cards, mascot reactions, first-10-minutes flow,
project creation wizard with name validation and starter template choice.

Completed:
- Mascot "Pip" with five moods (happy, wave, think, celebrate, sleep), springy
  bob/wave animations and reduced-motion override.
- Home: hero, project cards (open/delete with confirmation), empty state,
  "first 10 minutes" 3-step checklist, persisted projects in localStorage.
- Onboarding tour: 3 slides, skippable, shown on first visit, replayable.
- Project wizard: Unicode/Persian names, live validation (empty, too long,
  bad chars, duplicate), 4 starters (Blank, Hello World, Greeter CLI, Data
  Playground), confetti success screen, opens workspace placeholder.
- Settings: language, light/dark theme, calm motion, replay tour, delete all.
- Navigation shell: Home / Workspace / Templates / Learn / Gallery / Settings.

Evidence:
- `bun test`: 18 pass, 0 fail (core name validation + summary storage + i18n + tokens).
- `bun x tsc --noEmit -p apps/desktop/tsconfig.json`: 0 errors.
- `bun run build:web`: 0.36 MB JS, 15.8 KB CSS.
- Real browser UI flow (headless Chromium): empty name rejected, bad chars
  rejected, Persian-named project created, workspace opens, home shows card,
  duplicate name rejected.
- Screenshots: stage01-home-en/fa, stage01-tour-en/fa, stage01-wizard-en/fa,
  stage01-success-en/fa in docs/screenshots/ (EN + FA RTL verified visually).

Honest gaps: workspace view is a placeholder until Stage 02; onboarding progress
is tracked per browser (no server account, by design).

## Stage 02 — Project Tree Blocks (next)
Plan: folder/package/file blocks, tree canvas, rename validation, live file-tree
preview backed by the versioned Project IR.
