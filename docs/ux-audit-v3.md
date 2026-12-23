# Pythonia v3 — UX Audit & Declutter Inventory (Stage 30)

Method: walked every screen as a zero-knowledge beginner in EN and FA (RTL),
against the v3 north star (understand first screen <10s, first project <5 min,
no unexplained words, every error says what/why/one fix).

Baseline evidence: `docs/screenshots/stage30-before-home-en.png`,
`stage30-before-home-fa.png`, `stage30-before-settings-en.png`, and the
Stage 27 workspace/auth shots.

## Clutter budget (enforced in `apps/desktop/src/simplify.ts` + tests)

| Screen | Max primary choices | Max primary CTA | Advanced collapsed? |
|---|---|---|---|
| Home | 3 | 1 | n/a |
| Workspace | 2 visible actions (Run, Export) | 1 | yes ("More tools") |
| Settings | 3 visible sections | 1 when open | yes (advanced details) |
| Block palette | 4 beginner families / ≤24 blocks | n/a | yes ("More blocks") |

## Screen-by-screen inventory

### Home
- 4 competing hero buttons (Start, Continue, Open, Tour) + empty-state duplicate CTA + 3-step wall of text. **Confusing for beginners.** → Stage 31: replace with 3 choices (New project / Open project / Learn) + recent projects; tour stays replayable from Settings.
- Header nav has 6 destinations including Templates, Gallery, Workspace, Settings. **Competing panels.** → Stage 32: beginner header shows only Home / Learn / Settings; Templates, Gallery, Workspace opt-in via Advanced mode (still reachable).
- Theme/sound/calm icon chips in header are unexplained glyphs. → Stage 34: add plain tooltips/glossary in Settings; keep icons but label.

### Wizard
- Name + 4 starters + create. Within budget (one decision + one CTA). Good.
- Success state has 2 buttons (Back home / Open workspace) — one obvious next action is Open workspace. Keep; add guided path entry in Stage 33.

### Workspace
- Header had **12 tool buttons** (Playground, Tests, Debug, Profile, Packages, Marketplace, Data, Share, Comments, History, Classroom, Export) all equal weight. **Wall of buttons.** → Stage 30: Export stays primary; the 11 secondary tools move into a collapsed **More tools** disclosure. None deleted.
- "Exported files (live)" preview panel sat permanently next to the tree, duplicating the tree. → Stage 30: collapsed behind **Show exported files**. Data still in DOM for expert flows.
- Problems panel, hint bar, mascot buddy and confetti all visible at once. → Stage 32: in beginner mode keep problems + one next action; mascot/hints stay light (one line). Problems auto-open on errors only (already behavior).
- Block toolbox exposed 10 families including Classes, Advanced Python, Testing, Modules, Raw Code. → Stage 32: beginner toolbox curated to Print/Ask, Variables & Text, Numbers & Logic, Repeats & Choices; everything else under "More blocks" + Ctrl+K search finds all.

### Settings
- One long grid mixing updates, language, theme, motion, sound, accessibility, data. **Settings wall.** → Stage 32: beginner shows Language, Appearance, Sound; everything else (updates, accessibility, data) behind **Advanced settings**; all controls stay reachable and tested (Stage 29 update tests still target same testids inside the disclosure).
- Update manifest URL + SHA-256 fields assume expert knowledge. → Stage 34 glosses ("link where Pythonia checks for new versions").

### Learn / Templates / Gallery
- Dense subtitles and XP/quest chrome; okay as opt-in pages. → Stage 32 hides Templates/Gallery from beginner nav; Stage 34 rewrites long subtitles in plain words.

### Errors & empty states
- Runner friendly error already shows what/why/hint + frames. → Stage 35 adds one-click fix button mapped to the block, "what changed" hint, copy-details for experts, and 30-case catalog tests.
- Workspace empty state explains the first action; good.

## Dead / duplicated UI removed or collapsed
- Removed competing home tour CTA from the first screen (still in Settings → Replay tour).
- Removed the 3-step "Your first 10 minutes" wall from Home (moved into Learn lesson).
- Moved duplicate live preview behind a disclosure (same export mirror, still testable).
- Grouped 11 workspace tools under one disclosure with the same `data-testid`s.

## After evidence
EN/FA screenshots after each stage: `stage30-workspace-{en,fa}.png`, then
`stage31-home-{en,fa}.png`, `stage32-beginner/advanced-{en,fa}.png`.
