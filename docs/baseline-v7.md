# Pythonia v7 — Locked Baselines (Stage 70)

Date: 2026-12-24. Baseline commit before stage 70 work: `5d4aac0` (v6.0.0
shipped, latest green CI run `51552770568`).
Machine-readable inputs:

- `docs/perf/v7-stage70-audit.json` — honest canvas metrics from
  `scripts/v7-audit.ts` (real built bundle, headless Chromium).
- `docs/perf/v7-text-repro.json` — vertical-letter reproduction matrix from
  `scripts/v7-text-repro.ts`.
- `docs/perf/voice-inventory.json` — banned-phrase/near-miss counts from
  `scripts/voice-inventory.ts`.
- `docs/perf/3.0-after.json` and `docs/perf/v6-baseline.json` — bundle/core
  baselines carried from v6.

Reproduce:

```sh
bun run build:web && bun run audit:v7 && bun run audit:v7-text && bun run inventory:voice
```

## 1. Honest canvas metrics before (v6 shell, Blockly surface)

Measurement method (docs/120 §4): `canvasRect` is the Blockly SVG surface
`[data-testid=blockly-container] .blocklySvg` inside the editor container.
`canvasShare = area(canvasRect ∩ viewport) / area(viewport)`;
`usableShare` subtracts the union of visible occluders clipped to the canvas
(toolbox, open flyout, toolbar, flow strip, hint bar, mascot buddy, panels,
editor/workspace heads). `legacyContainerShare` is the old `editor-panel`
wrapper ratio, kept only as a labelled legacy number and never a v7 gate.

Default editing state, panels closed, short starter project:

| Viewport | Lang | canvasShare | usableShare | legacy container | top bar H | head H | toolbox W | interactive | primary |
|---|---|---|---|---|---|---|---|---|---|
| 1920×1080 | EN | 0.673 | 0.604 | 0.824 | 47 | 47 | 167.81 | 37 | 1 |
| 1920×1080 | FA | 0.663 | 0.597 | 0.821 | 50.44 | 50.44 | 163.13 | 37 | 1 |
| 1366×768 | EN | 0.545 | 0.457 | 0.753 | 47 | 47 | 167.81 | 37 | 1 |
| 1366×768 | FA | 0.531 | 0.449 | 0.749 | 50.44 | 50.44 | 163.13 | 37 | 1 |
| 1024×640 | EN | 0.445 | 0.339 | 0.692 | 47 | 47 | 167.81 | 37 | 1 |
| 1024×640 | FA | 0.381 | 0.285 | 0.617 | 103.33 | 103.33 | 163.13 | 37 | 1 |
| 390×844 | EN | 0.618 | 0.335 | 0.775 | 56 | 56 | 167.81 | 22 | 1 |
| 390×844 | FA | 0.606 | 0.336 | 0.775 | 56 | 56 | 163.13 | 22 | 1 |

Flyout open (first toolbox category):

| Viewport | Lang | flyout W | usableShare |
|---|---|---|---|
| 1920×1080 | EN / FA | 257.25 / 282.89 | 0.511 / 0.497 |
| 1366×768 | EN / FA | 257.25 / 282.89 | 0.351 / 0.335 |
| 1024×640 | EN / FA | 257.25 / 282.89 | 0.222 / 0.174 |
| 390×844 | EN / FA | 198.59 / 218.03 | 0.0003 / 0.000 |

Honest reading: the old `legacy container >= 0.75` metric looked healthy
while the real Blockly surface was **0.545** at 1366×768 EN and **0.457**
usable (0.449/0.335 FA). Only 1920×1080 barely clears 0.85 by the old
wrapper metric; every v7 gate fails today. Top bar is 47px on desktop but
50.44px in FA (wraps/labels) and 103.33px at 1024×640 FA. Toolbox is 164–168px
wide, not the v7 ≤56px strip. The flyout covers the canvas, and on phone the
open flyout leaves ~0.03% usable. All v7 visual work starts from these numbers.

Screenshots (CI artifact `pythonia-browser-screenshots`):
`docs/screenshots/stage70-workspace-{1920x1080,1366x768,1024x640,390x844}-{en,fa}.png`.

## 2. Vertical-letter reproduction matrix baseline

Script: `scripts/v7-text-repro.ts`. 72 states (4 viewports including
150%/200%-zoom-equivalent CSS sizes × EN/FA × 9 states: home long card,
templates, learn/quests, settings cards, workspace head with long name,
files drawer pinned to 240px, code drawer, console drawer, export dialog).
Fixtures include 50+ char mixed Persian/English names, `main.py`, version
`7.0.0`, ZWNJ, emoji. Geometry probe flags stacked text when
`width < 2.2 × font-size` and `height > 3 × line-height`.

Result: **0 / 72** states showed the one-letter-per-line geometry with these
fixtures. Confirmed latent classes from docs/123 §1:
- `overflow-wrap: anywhere` on prose suspects in `app.css` (`.workspace-title`,
  `.project-card h3`, `.var-value`, `.test-fail-msg`,
  `.export-save-notice`, `.comment-text`, `.update-sha code`, `.env-path`).
  `.workspace-title` is the confirmed live suspect on workspace states;
  at phone width 390 it measures only 132.6px for the long name.
- **Persian `letter-spacing` reproduced**: 1 hit on home, 17 in templates,
  6 in learn/quests and 1 in settings at 1366×768 FA (selectors with
  uppercase/`letter-spacing` rules, e.g. `H1` / section heads). This breaks
  Persian letter joining.
- `word-break: break-all` exists only on `.env-path` and `.update-sha code`
  (code/path allowlist); 0 prose leaks found in tested states.
- Phone 390×844 workspace states: 0 stacked-text flags; top bar wraps to
  56px and canvas usableShare is 0.335.

Screenshot paths (CI artifact): `docs/screenshots/stage70-repro-{1366x768,390x844,910x512,683x384}-{en,fa}-{home,workspace}.png`.
BUGLOG: `BUG-057` opened with ranked root-cause hypotheses; class fix and
detector gate are stage 75.

## 3. Voice / marketing-text inventory baseline

`docs/perf/voice-inventory.json` (details in `docs/voice-inventory-v7.md`):
- `i18n/en`: 1,056 strings, **2 banned hits** (`made with care`,
  `works offline on` — both in `footer.made`), 18 near-miss hits.
- `i18n/fa`: 1,056 strings, **1 banned hit** (`با عشق ساخته شده` in
  `footer.made`), 27 near-miss hits.
- `i18n/es`: 342 strings, 0 banned, 0 near-miss (footer says "Hecho con
  cariño").
- README EN/FA: 0 banned, 6 near-miss each.
- templates 132 strings / 0 banned / 6 near; lessons 156 / 0 / 19; quests
  132 / 0 / 6; beginner paths 20 / 0 / 0; curriculum 96 / 0 / 0;
  friendly errors 204 / 0 / 1; diagnostics 56 / 0 / 0.
Exact strings to delete in stage 76: `en.footer.made`, `fa.footer.made`,
`es.footer.made` and the `<footer>` usage in `App.tsx`.

## 4. Performance, bundle, test and beginner baselines

| Metric | Locked baseline | Source |
|---|---|---|
| Entry JS raw / gzip (v6.0.0, CI bun 1.5.0) | **275,751 B / 90,731 B** | `docs/perf/3.0-after.json` |
| CSS raw / gzip | 126,221 B / 23,047 B | `docs/perf/3.0-after.json` |
| Core codegen / validate / parse (500 stmts) | 17.72 / 7.61 / 3.6 ms | `docs/perf/3.0-after.json` |
| Headless FPS panel+drag profile (stage 70 script) | **59.9 median / 57.5 avg**, p95 16.8 ms, 91 frames, 2 blocks, 1 moved block | `docs/perf/v7-stage70-audit.json` |
| Canvas pan FPS (1,000-block single file) | 30.4 FPS, p95 66.7 ms | `docs/perf/v6-baseline.json` |
| Canvas pan FPS (2,000 stmts / 20 files) | 53.3 FPS, p95 33.3 ms | `docs/perf/v6-baseline.json` |
| Tests on disk before stage 70 additions | 421 tests / 70 files, 32,693 expect calls | CI run `51552770568` (green) |
| Beginner golden path | 8 meaningful clicks, 1,968 ms EN / 1,838 ms FA | stage 63 / `docs/beginner-acceptance-v6.md` |
| Android sizes | debug APK 209 MB (208.8 MiB), AAB 60 MB; CI budgets 260 MiB / 80 MiB | `docs/112-v6-audit.md`, CI Android job |

Honest notes:
- FPS is headless Chromium on the shared build machine; it is a relative
  regression baseline, not a low-end phone guarantee. The panel+drag script
  drags a real block via CDP input while toggling files/code panels; moved
  blocks = 1 proves the drag actually happened. On v6 the open drawer adds a
  scrim that blocks canvas interaction while open; stage 72 removes that
  blocking overlay (recorded as part of BUG-057/stage 72 scope).
- Local `bun build` in this session used Bun 1.4.4 and produced a larger
  un-split entry (477,350 B raw / 149,327 B gzip); CI pins Bun 1.5.0 and is
  the authoritative build, so the committed baseline remains the v6.0.0 CI
  bundle. Stage 79 compares against the CI number with the same toolchain.
- Local full-suite run has one environment-only failure in the existing
  "real venv creation" test because this shared machine lacks `python3-venv`;
  CI (all platforms) is green at baseline.

## 5. Stage 71 shell decisions (after v7 shell rebuild)

The v7 editing shell replaces the v6 topbar + workspace-head stack with one
slim top bar (44px) and a physical right rail (52px). The rail stays on the
physical right edge in both LTR and RTL: this is a deliberate owner-driven
choice (docs/120 §3), documented here and tested by `v7-audit` (`railWidth`
52 in EN and FA). Panels (Files/Code/Console/Tips/Problems) float over the
canvas anchored to the rail; opening one does not change `canvasShare` or
move block screen positions (see `docs/perf/v7-shell-audit.json` panelRows).
On phone widths (≤760px) the rail is hidden and the canvas is full width with
the top bar still 44px and the existing bottom navigation capped at
56px + safe area. Fullscreen hides both bars; the exit chip stays floating.
The Blockly toolbox is a slim icon strip (52px desktop, 40px phone) with full
tooltips/aria-labels; flyout/search/zoom clusters float over the canvas.
Stage 71 measured results: 1366×768 EN canvasShare 0.907 / usableShare 0.839
(FA 0.907 / 0.836) versus stage 70 baseline 0.545 / 0.457 (FA 0.531 / 0.449);
all four default viewports, fullscreen (canvas 1.000 / usable 0.928 EN, 0.928 FA)
and 150%-zoom-equivalent 910×512 (canvas 0.862 / usable 0.726 EN, 0.716 FA)
pass docs/120 §4. Phone 390×844: canvas 0.8815, usable 0.788 EN / 0.794 FA
(rail hidden, toolbox 40px, top bar 44px, bottom nav 56px).

## 6. Stage 72 floating panel system decisions

- Panels (Files, Code, Console, Problems, Tips, Learn) are driven by the pure
  reducer in `packages/core/src/panels.ts`: max one pinned + one unpinned,
  toggle/escape/canvasClick semantics, resize clamped 240..panelMaxW and
  remembered per panel, focus always valid (inside open unpinned panel or on
  the closed panel's rail icon; never body).
- Panels are overlay-only: opening, closing, pinning or resizing never changes
  `canvasShare` or block screen positions (asserted in `audit:v7` and
  `audit:v7-panels` EN/FA desktop).
- Pin button (`📌`) in every panel head; pinned state survives switching
  projects while the workspace session is open, and is intentionally not
  restored after an app restart (avoids a surprising pair of panels on launch).
- Resize: drag the left separator (panels anchor to the physical right rail),
  keyboard Left/Right (±16px, Shift ±48px), Home/End to bounds, double-click
  to reset to default (360 files, 380 code/console, 340 tips/problems/learn).
  On phone panels are full-width bottom sheets with internal scrolling.
- Phone rail: fixed 318×46px floating horizontal strip (7 buttons, 44px
  targets) centered above the bottom mobile navigation; it overlays the canvas
  and is counted honestly in `usableShare`. Focus/escape returns to these rail
  buttons on phone too.

## 7. Stage 73 tips engine decisions

- `packages/core/src/tips.ts` holds the pure bilingual tip catalog/engine:
  ranking error (0) > tutorial (1) > selection (2) > discovery (3); max 3
  tips and max 3 actions across shown tips; every title/body/action label has
  en + fa; dismissed tip ids are filtered per deterministic context key;
  selection tips require the block type to exist in the project's current
  workspace; file-requiring tips require a file.
- Tips panel never auto-opens. The rail Tips icon shows a quiet dot when a
  relevant, non-dismissed tip exists. Dismissals persist in localStorage
  (`pythonia.tips.dismissed.v1`) keyed by context (selection/error/tutorial/
  empty-canvas/run/android/file state), so they stay dismissed in the same
  context across close/reopen and reload, and reappear only when context
  changes. Tutorial step tip addition/run/focus/finish/skip actions stay in
  sync with the GuidedPath card and spotlight.
- Tips-only beginner path (blank canvas, guided off): rail Tips → Add a print
  block → Run = 3 clicks, real Hello output, EN/FA desktop and phone.
- Honest limits: dismissal storage is localStorage per device (no account
  sync), and stage 73 does not rewrite v6 voice/marketing text (stage 76).

## 8. Stage 74 canvas maximisation decisions

- Stock Blockly category toolbox is kept (not forked) and skinned as a slim
  icon strip: 52px desktop / 40px phone, each category shows emoji icon +
  short visible label + full `title`/`aria-label` tooltip; short labels are
  `nowrap` + ellipsis (no vertical stacking).
- Flyout remains stock Blockly SVG floating over the canvas; opening it never
  changes `canvasShare` (0.9068 at 1366×768). Clicking a block hides the
  flyout unless the toolbox pin toggle (`data-testid="toolbox-pin"`, persisted
  in `pythonia.toolbox.pinned`) is on; pinned reopens the same category after
  pick via real DOM category activation (documented stock-API limitation:
  `setSelected(true)` alone does not reopen the flyout).
- Floating cluster (`v7-canvas-cluster`) holds undo/redo, fit, tidy, minimap,
  zoom out/in (`zoomCenter(±1)` because `ws.zoom(x,y,amount)` needs pixel
  coords and throws if misused), delete selected block, and toolbox pin;
  semi-transparent until hover/focus; positioned inside canvas corners away
  from top bar/rail. Phone keeps tidy + toolbox pin only to preserve usable
  area.
- Ctrl+K search palette is centred-top (360px max / 34vw), keeps bilingual
  synonyms, ArrowUp/Down + Enter insert by keyboard; empty query now returns
  a curated 5-block starter set (updated v6 search test to the new contract).
- Block labels re-measure after `document.fonts.ready` and on language
  switch (BlockEditor remounts per language; browser evidence checks EN↔FA
  label widths/heights stay sane).
- Honest flyout-open numbers at 1366×768: canvasShare unchanged 0.9068;
  usableShare EN 0.663 / FA 0.644 (stage 70 baseline 0.351/0.335); phone
  390×844 flyout open usable 0.379/0.326 (baseline ~0.0003/0). A wide
  flyout is still an occluder when open; it closes after pick by default.

## 7. Stage 75 vertical-letter class fix + detector gates

- Fix policy from docs/123 applied: prose uses `overflow-wrap: break-word`
  only; code/path/hash/URL use `anywhere` only with `min-inline-size: 12ch`;
  flex/grid text children get `min-inline-size: 0`; text grid tracks use
  `minmax(0, 1fr)`; titles single-line ellipsis with tooltip; chips/badges
  nowrap + ellipsis; user-named things bidi-isolated; Persian letter-spacing
  forced normal in RTL; Blockly labels re-measured on `fonts.ready` and
  EN↔FA switch.
- Detector `scripts/audit-text-layout.ts` (`bun run audit:text-layout`) runs
  in CI over 80 states: 4 viewports (1366×768, 390×844, 910×512 ≈150%,
  683×384 ≈200%) × EN/FA × 10 screens/panels (long-name home, templates,
  learn/quests, settings, workspace head, files/code/console/tips panels,
  export dialog) checking geometry stacking, word-line stacking, computed
  overflow-wrap/word-break policy, Persian letter-spacing and Blockly label
  widths. Result: **0 flags**; deliberately-broken fixture flags 3 stacking +
  1 policy violation (detector can fail). JSON:
  `docs/perf/v7-text-layout-audit.json`.
- Stage 70 reproduction matrix re-run: `docs/perf/v7-text-repro-stage75.json`
  — 0/72 geometry stacking flags; prior suspect classes fixed (prose
  `anywhere` count 0; computed Persian letter-spacing 0 in the policy audit).
- Contracts/helpers: `packages/core/src/text.ts` `wrapPolicy(kind)` and
  `truncateForChip(text, maxChars)` with Unicode grapheme/ZWNJ/bidi/surrogate
  property tests (seed `0x75a11`, 500 random strings + 10k-char timing).
