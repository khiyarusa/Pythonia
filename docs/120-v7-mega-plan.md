# Pythonia v7 — Mega Plan: the canvas is the app (stages 70–81)

Status: specification only. No stage in this document is implemented yet.
Baseline: v6.0.0, commit `783755a` on `main`, repo `khiyarusa/Pythonia` (public).
Companion documents (read all of them before stage 70):

- `docs/121-v7-contracts-and-properties.md` — Rattle-style requires/ensures
  contracts and property-based tests. These are law, not decoration.
- `docs/122-v7-text-and-voice.md` — human text in Persian and English, the
  banned-phrase list, rewrite table, and the creator corner.
- `docs/123-v7-vertical-text-bug.md` — the one-letter-per-line bug: root-cause
  classes, reproduction matrix, detector, and regression gates.
- `docs/124-auto-continue-v7.md` — how to run stages 70–81 unattended.
- `prompts/master-prompt-v7.md` — the short pointer prompt.
- `docs/stages/stage-70.md` … `docs/stages/stage-81.md` — one file per stage.

## 1. What the owner actually said (the whole reason for v7)

Amin tested v6 himself. Two findings, and they outrank everything else:

1. **The menu/UI is lively and he loved it.** Do not flatten it, do not make it
   grey and corporate, do not "simplify" the life out of it. v7 evolves the
   motion and colour; it never copies v6 pixel-for-pixel and never regresses
   below v6 liveliness.
2. **The block-building canvas is too small.** This is the v7 headline defect.
   When he is building, the blocks must own nearly the whole screen, the way
   the editor owns the screen in VS Code. Everything else — files, code,
   console, tips, help — is a slim bar, a slim rail, or a floating panel that
   opens over the canvas and goes away.

Plus three standing orders that v7 must finally close:

3. **Vertical-letter text bug.** Some texts render one letter per line,
   stacked vertically. Find the root-cause *class* (not one instance), fix the
   class, and add regression tests plus screenshot checks so it cannot return
   silently. See `docs/123-v7-vertical-text-bug.md`.
4. **No AI-sounding marketing text.** Sentences like "Made with care. Works
   offline on Windows, macOS, Linux and Android (editor + export)." (today in
   `apps/desktop/src/i18n/en.ts`, `footer.made`, and its Persian twin in
   `fa.ts`) must disappear everywhere — UI, README, release notes, templates,
   store text — replaced by plain human sentences that say what the thing
   does and where its limits are. See `docs/122-v7-text-and-voice.md`.
5. **A discreet creator corner.** In the About corner only: Amin, Telegram
   `@mozrd`. Small, quiet, no banner, no popup, no splash screen.

## 2. Why the canvas feels small today (measured, not guessed)

The v4–v6 shell already claims "canvas-first ≥75%", and CI enforces it — but
the number being enforced is the wrong rectangle:

- `packages/core/src/layout.ts` defines `canvasShare(canvas, viewport)` and
  `Workspace.tsx` feeds it the rect of `.workspace-grid` (the whole lower
  area), **not** the Blockly canvas. `scripts/v6-audit.ts` likewise measures
  an editor/container rect and compares it to 0.75.
- Inside that grid, real block space is eaten by: the app top bar, the
  `.workspace-head` card (title, counts, actions), the flow strip, the
  `.editor-panel` padding (10px 12px) and its `.editor-head` (title + hint
  paragraph), the floating `.canvas-toolbar` overlay, the Blockly toolbox
  column, and the Blockly flyout whenever a category is open.
- So the audited number can say "≥75%" while the owner, looking at actual
  blocks, correctly says "too small". Both are true; the metric is lying by
  measuring the frame instead of the picture.

**v7 rule zero: measure the thing the user looks at.** Section 4 defines the
honest metrics. Any stage that reports a canvas percentage computed from a
container instead of the Blockly surface fails review, however green CI is.

## 3. The v7 shell (target geometry)

Desktop / large window, editing a file, all panels closed (the default state
the owner lives in):

```
┌──────────────────────────────────────────────────────────┬───┐
│ slim top bar  ≤48px: back · project name · saved state · │   │
│ run · export · search · menu (≤7 visible controls)       │ R │
├──────────────────────────────────────────────────────────┤ A │
│                                                          │ I │
│                                                          │ L │
│        BLOCK CANVAS  ≥85% of viewport area               │   │
│        (Blockly surface; toolbox is a slim icon strip    │ ≤ │
│         on its edge, flyout floats over the canvas)      │56 │
│                                                          │px │
│   floating chips only: file name, zoom, undo/redo,       │   │
│   problems count — all over the canvas, none in flow     │   │
└──────────────────────────────────────────────────────────┴───┘
```

- **Slim top bar, ≤48px tall** (44px target). One row, never wraps to two.
  Contents, left-to-right in LTR (mirrored in RTL): back/home, project name
  (truncates with ellipsis, full name in tooltip), saved indicator, then the
  primary actions Run and Export, search, and one "More" menu. At most 7
  visible controls; everything else lives in the menu or the rail. The old
  `.workspace-head` card and the flow strip leave the layout flow entirely:
  step hints become a floating chip that can be dismissed, counts move into
  the Files panel.
- **Slim right rail, ≤56px wide** (52px target), physical right edge on
  desktop in both LTR and RTL (the owner asked for a right sidebar; do not
  mirror it away in Persian — document this choice in the stage 71 evidence
  and keep text inside panels correctly directed). The rail is an icon strip:
  Tips (contextual help), Files, Code, Console, Problems, Learn, Settings.
  Icons with tooltips and `aria-label`s; a badge dot/count where relevant
  (problems, unsaved, running). Clicking an icon opens its panel floating
  over the canvas, anchored to the rail; clicking again, pressing Esc, or
  clicking the canvas closes it. The rail itself never grows.
- **Panels float, they never push.** Files / Code / Console / Tips / Problems
  / Learn are overlay panels (drawer or card) above the canvas. Opening one
  must not resize, reflow, or re-layout the Blockly workspace by a single
  pixel — blocks must not jump when a panel opens. Panels are resizable
  (drag edge, keyboard arrows on the separator), remember their size per
  panel, can be pinned (stay open while clicking canvas) or unpinned
  (auto-close on canvas click), and collapse back to the rail. Only one
  unpinned panel at a time; a pinned panel plus one unpinned panel is the
  maximum. Panel width default 320–380px, hard max 45% of viewport width.
- **Canvas ≥85% of viewport area** in the default editing state on desktop
  (hard gate, §4), target ≥88%. Fullscreen canvas mode stays (hides even the
  top bar and rail; Esc or the floating exit chip returns).
- **Blockly toolbox becomes a slim icon strip** (≤56px) on the canvas edge
  opposite the rail, category icons + short label; the flyout floats over
  the canvas and closes after picking a block (with a pin option for
  power users). Search (`Ctrl+K`) is a floating palette, not a bar.
- **Zoom / undo / redo / tidy / trash** are small floating controls in a
  canvas corner cluster, semi-transparent until hover/focus, never in flow.
- **Phone (≤760px or Android):** slim top bar ≤48px, canvas full width,
  bottom navigation stays ≤56px + safe area, rail becomes the bottom bar's
  panels as slide-up sheets. Canvas gate on phone: ≥82% of viewport area
  (safe areas excluded from the denominator, documented in the audit).
  Touch targets ≥44px even though bars are slim — slim means few controls,
  not small targets.

What must **not** happen: a second permanent sidebar, a permanent code pane
beside the canvas by default, a header card, a hint paragraph above the
canvas, a toolbar row in flow, or "canvas %" measured on a wrapper. Split
view (canvas + code side by side) may exist as an explicit user choice in
advanced mode; it is never the default and never what the ≥85% gate measures.

## 4. Honest canvas metrics (the gates)

Definitions, computed in the browser audit from live DOM rects:

- `viewport` = `innerWidth × innerHeight` (CSS pixels).
- `canvasRect` = bounding rect of the Blockly injection surface
  (`.blocklySvg` / `.blockly-workspace-container`, whichever is the visible
  surface — stage 70 picks one, documents it, and uses it everywhere).
- `canvasShare = area(canvasRect ∩ viewport) / area(viewport)`.
- `occluders` = rects of everything drawn over the canvas in the current
  state: toolbox strip, open flyout, floating chips/clusters, open panels,
  mascot buddy, toasts. `usableShare = (area(canvasRect) − area(union of
  occluder ∩ canvasRect)) / area(viewport)`. Union, not sum — overlapping
  chips must not double-count. The layout module gains a tested rect-union
  helper (contracts in doc 121).
- Report both numbers, always, with the viewport size and state. A single
  blended number is banned.

Hard gates (CI, headless Chrome, EN and FA):

| State | Viewport | canvasShare | usableShare |
|---|---|---|---|
| Editing, panels closed (default) | 1920×1080 | ≥0.87 | ≥0.80 |
| Editing, panels closed (default) | 1366×768 | ≥0.85 | ≥0.78 |
| Editing, panels closed | 1024×640 (small laptop / split screen) | ≥0.82 | ≥0.74 |
| Editing, panels closed | 390×844 (phone) | ≥0.82 | ≥0.76 |
| Tips panel open (floating) | 1366×768 | ≥0.85 (unchanged) | ≥0.55 |
| Files or Code panel open | 1366×768 | ≥0.85 (unchanged) | ≥0.50 |
| Fullscreen canvas | any desktop | ≥0.97 | ≥0.90 |
| System zoom 150% (1366 CSS px → ~910) | 910×512 CSS | ≥0.80 | ≥0.70 |

The "unchanged" rows are the point: panels overlay, so `canvasShare` must be
identical (within 0.005) open vs closed. A test asserts exactly that; it is
the regression test for "panels push the canvas" forever.

Also gated: top bar height ≤48px, rail width ≤56px, no horizontal scrollbar
at any tested viewport, Blockly workspace does not re-layout on panel
open/close (assert block screen positions before/after within 1px), and the
vertical-text detector (doc 123) reports zero flags on every audited screen.

## 5. Lively, evolved — not copied, not flattened

The owner loved the v6 menu/UI life. v7 keeps the soul and moves it forward:

- Keep: clay surfaces, spring motion, mascot (Pip) with moods, living
  background, confetti on real achievements, sound optional and off by
  default, dark mode, high contrast, Calm mode.
- Evolve (stage 77 catalogues ≥24 interactions; examples, not a checklist to
  copy): rail icons that react (badge pop, gentle bounce on new problem,
  Run button breathing while running, progress ring on export), panel
  open/close with spring + slight overshoot, block snap ripple + socket glow,
  canvas ambience that reacts to zoom/pan at near-zero cost, tip cards that
  slide from the rail, saved indicator that ticks, empty-canvas invitation
  that animates once and then rests.
- Every animation: ≤300ms for UI feedback (celebrations ≤1.2s), interruptible,
  transform/opacity only (no layout thrash), `prefers-reduced-motion` and
  Calm mode remove movement while keeping state change visible, low-power /
  weak-system mode drops blur/particles/shadows first, then ambience.
- FPS budget: ≥55fps median during panel open + block drag on the CI
  headless profile and on the throttled (4× CPU) profile ≥30fps; measured,
  reported, gated with honest numbers including losses.
- Nothing may animate in a way that moves the canvas, shifts text, or delays
  input. A beautiful animation that costs a beginner a mis-tap is a bug.

## 6. Beginner clarity (unchanged law, re-audited in the new shell)

- Any screen a beginner lands on offers **at most 3 primary choices**.
  Secondary actions hide behind "More", the rail, or advanced mode.
- One primary action per view, visually obvious. Run is the primary action
  while editing; Export second; everything else quiet.
- Plain Persian and plain English. No unglossed jargon (the plain-language
  audit grows with doc 122's banned list). Every error: what happened, in
  one short sentence, plus a "Fix it" / «درستش کن» button that actually fixes
  it, technical detail collapsed for advanced users.
- First success path (new project → add blocks → run → see output) re-tested
  end-to-end in the new shell, EN and FA, desktop and phone, click budget
  recorded (target ≤8 clicks, no dead ends, skippable guide).
- Tips in the right rail are contextual: selected block, current error,
  current tutorial step, empty canvas. At most 3 tip actions. A tip never
  covers the block it talks about; it lives in the rail panel or as a small
  anchored card with a dismiss that sticks.

## 7. Text, voice, creator corner (summary; doc 122 is law)

- Rewrite every user-facing string that sounds like marketing or like a
  model wrote it: UI dictionaries (fa/en, es footer parity), README EN/FA,
  release notes, template descriptions, quest text, error catalog, About,
  store/listing text in docs. Plain sentences. Say what it does, say the
  limit, stop.
- The footer line "Made with care. Works offline on Windows, macOS, Linux
  and Android (editor + export)." and «با عشق ساخته شده. آفلاین روی ویندوز،
  مک، لینوکس و اندروید (ویرایش و خروجی) کار می‌کند.» are deleted, not
  polished. Their replacement is the discreet creator corner (below) or
  nothing.
- Creator corner: Settings → About, bottom corner, small muted text:
  «ساختهٔ امین · تلگرام: ‎@mozrd» / "Made by Amin · Telegram: @mozrd",
  linking to `https://t.me/mozrd`. Same line may appear once in the home
  footer. Nowhere else. No modal, no banner, no first-run card.
- A banned-phrase audit script (EN + FA lists in doc 122) runs in CI over
  i18n dictionaries, README files, and release-notes templates. Historical
  release notes for ≤6.0.0 are exempt and listed as exempt; nothing new may
  add a banned phrase.

## 8. Vertical-letter bug (summary; doc 123 is law)

Symptom: a text renders one letter per line, stacked vertically. Root-cause
classes to hunt and kill as a class (stage 70 reproduces, stage 75 fixes):

1. Flex/grid child squeezed to near-zero inline size (missing
   `min-inline-size: 0` / `minmax(0, 1fr)`), combined with
   `overflow-wrap: anywhere` — the browser then breaks after every letter.
   The stylesheet already has `overflow-wrap: anywhere` on titles and
   messages (e.g. `.workspace-title`, `.project-card h3`); those are prime
   suspects wherever their container can shrink.
2. `word-break: break-all` on prose (only legitimate for hashes/paths).
3. Fixed tiny widths / `flex: 0 1 auto` siblings starving a text sibling.
4. RTL + LTR mixed text without bidi isolation (`dir="auto"`,
   `unicode-bidi: plaintext/isolate`), making line breaking pathological.
5. `letter-spacing` on Persian (breaks joining; also a readability bug).
6. Blockly SVG text measured before the font loads, then never re-measured,
   producing narrow block labels; font swap must trigger re-layout.
7. Writing-mode / transform leftovers, and `white-space` interactions in
   chips/badges inside narrow drawers.

Fix policy: prose gets `overflow-wrap: break-word` (never `anywhere`);
`anywhere`/`break-all` only on code, hashes, paths, URLs, with a minimum
inline size; every flex/grid text child gets `min-inline-size: 0` and a
sane `min-inline-size` floor where it must stay readable; long unbroken
strings truncate with ellipsis + tooltip instead of stacking. The detector
in doc 123 (DOM geometry: many lines, near-one-character width) runs over
every audited screen in EN/FA, light/dark, desktop/phone, zoom 100/150/200%,
long-name fixtures, and must report zero. Screenshot checks are part of CI,
not a favour.

## 9. Performance and the fast core (honest version)

- Weak systems first: the build server is small and shared; heavy builds run
  on GitHub Actions only. Local runs stay light, caches aggressive, never
  OOM the machine, never disturb other projects' agents on any server.
- Bundle: entry JS must not grow vs the v6 baseline recorded in stage 70;
  target −5% gzip by lazy-loading panels/dialogs that the new shell makes
  optional. CSS budget likewise. Numbers in PROGRESS, losses included.
- Rust/fast core: profile first (stage 79). Candidates where Rust or a
  faster algorithm can honestly win: incremental validation, block search
  index, layout/rect math, export ZIP, importer parsing. Ship a Rust path
  only where a benchmark on representative data shows a real win and the
  JS fallback stays correct; the v5 lesson stands (a Rust ZIP that matched
  bytes but was slower was correctly not shipped). "Written in Rust" is not
  a feature; "opens a 5,000-block project without freezing" is.
- Responsiveness budgets: input-to-paint for block drag, panel open ≤100ms
  to first frame, search results ≤50ms for the full catalog, validation of
  a 1,000-block file incremental (no full revalidate per keystroke).
- Memory: 5,000-block / 100-file stress project opens, edits, exports
  without crash; record RSS/heap honestly.

## 10. Accessibility, RTL/LTR, platforms

- Full keyboard path for the new shell: rail navigation (arrows + Enter),
  panel focus trap + Esc returns focus to the rail icon, canvas shortcuts
  unchanged where possible, visible focus rings in both themes.
- Screen reader: rail as toolbar with labels, panels as labelled regions,
  canvas share not announced (noise), problems count announced politely,
  tips not auto-announced aggressively.
- Contrast AA in light/dark/high-contrast; touch targets ≥44px; text scales
  with system font size; zoom 150%/200% layouts tested (no stacking text,
  no clipped primary action).
- Persian RTL is a first-class layout, tested first, not mirrored as an
  afterthought: panels anchor correctly, code stays LTR inside RTL UI,
  numbers/dates formatted per locale, ZWNJ preserved, mixed EN/FA strings
  bidi-isolated. The one deliberate non-mirror is the physical right rail
  (§3), documented and consistent.
- Platforms: Windows, macOS, Linux installers and Android APK/AAB from CI as
  in v6; Android honesty unchanged (editor + export on phone, Python runs on
  a computer, never faked). Signing secrets and store upload remain owner
  items, listed plainly, never blocking an unsigned-but-real release.

## 11. Contracts and property-based tests (summary; doc 121 is law)

Every core module touched in v7 carries Rattle-style contracts in code
comments and tests: `requires` (preconditions the caller must guarantee),
`ensures` (postconditions the function guarantees), `invariant` where state
persists. Property-based tests (seeded, shrinking, corpus of past failures
committed) cover at least: layout solver + rect union, panel state machine,
prefs migration v6→v7, text truncation/wrapping helpers, block search,
validator, codegen round-trip (import → blocks → export preserves behaviour
for the supported subset; unsupported = verbatim Raw Code), autosave journal
recovery, tips selection (never >3 actions, never covers its block).
A stage that adds logic without contracts + properties is not done.

## 12. Stages 70–81 (small, ordered, each verifiable)

| Stage | Deliverable in one line |
|---|---|
| 70 | Truth audit: honest canvas metrics, vertical-text repro, marketing-text inventory, baselines locked |
| 71 | New shell geometry: slim top bar + right rail, canvas ≥85% gate green |
| 72 | Floating panel system: overlay, resize, pin/collapse, focus, state machine |
| 73 | Right-rail tips & contextual help (≤3 actions, fa/en) |
| 74 | Blockly canvas maximisation: slim toolbox strip, floating flyout/search/zoom |
| 75 | Vertical-letter bug: class fix + detector + screenshot regression gates |
| 76 | Human voice rewrite fa/en (+es parity) + creator corner + banned-phrase CI audit |
| 77 | Lively evolved motion system, FPS budgets, Calm/reduced-motion parity |
| 78 | Beginner clarity re-audit in new shell: ≤3 choices, first-success path |
| 79 | Fast core & weak-system pass: profile, measured wins only, bundle diet |
| 80 | Hardening: contracts/PBT in CI, a11y/RTL/zoom, stress, migration, fuzz |
| 81 | Release 7.0.0: versions, human notes fa/en, assets, checksums, evidence |

Each stage file states goal, exact work, acceptance gates, edge cases,
evidence required in PROGRESS.md, skills/tools to use, and the hard rules.
Stages run in order, auto-continue when gates + CI are green, never merge or
skip stages, and stop only for a real blocker, an irreversible choice, a
needed secret/account, a direction change, or completion.

## 13. Hard rules (every stage, no exceptions)

- A stage is done only with: pushed commit on `main` + green CI (run link in
  PROGRESS.md) + real evidence in PROGRESS.md (tests count, screenshots
  EN/FA, before/after numbers). The agent's own claim is never evidence.
- No fake numbers, stub buttons, dead controls, demo animations without
  function, or "optimisations" without before/after measurement.
- Canvas percentages come from the Blockly surface (§4), never a wrapper.
- Panels overlay; opening one never resizes the canvas or moves blocks.
- Beginner law: ≤3 primary choices, plain fa/en, every error has a working
  Fix-it. Persian is tested first.
- No marketing voice (doc 122). Creator corner exactly as specified, only
  in About (and optionally once in the home footer).
- Vertical-text detector at zero on audited screens; screenshot checks in CI.
- Round-trip and export-mirror laws unchanged; Raw Code verbatim; secrets
  never in blocks/projects/logs, only `.env.example`; signing material only
  in owner GitHub Secrets.
- Autosave journal + atomic writes; losing user work is the worst bug class;
  a studio crash is always a bug; user input gets diagnostics, never panics.
- Motion never blocks input; Calm/reduced-motion always win; weak-system
  mode degrades decoration before function.
- Heavy builds on GitHub Actions; local machine light; do not disturb other
  projects or agents sharing any server; never change server auto-pause or
  keep-awake settings.
- Anti-overthinking: short reasoning, small steps, act with tools
  immediately; stuck on one bug for more than a few minutes → write it in
  BUGLOG.md, take the smallest next step, keep moving. Never wait for
  approval except on the stop conditions above.

## 14. Risks and honest debts carried into v7

- Blockly's own toolbox/flyout DOM may resist a slim icon strip; stage 74
  budgets for a custom toolbox rendering if the stock one cannot meet the
  geometry, and must not fork Blockly silently.
- The physical-right rail in RTL is a deliberate owner-driven choice; if
  Persian usability testing in stage 78 shows real harm, record it with
  evidence and surface it — do not silently mirror or silently keep.
- Android remains editor+export (no on-device CPython); desktop packaged
  run still needs the local helper where v6 needed it. v7 text must say so
  plainly instead of implying otherwise.
- Owner items stay owner items: OS code-signing certificates, updater
  signing secret, Android store keystore/upload, real-device walkthrough.
  List them in the release checklist; never fake them, never block on them.
