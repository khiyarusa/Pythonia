# Pythonia v6 — Reality Audit & Locked Baseline (Stage 60)

Date: 2026-12-23. Baseline: `v5.0.0` (`main`, commit `9ae840a`).
This is the evidence-based "before" table for stages 61–69. Every number
below comes from `scripts/v6-audit.ts` (headless Chromium + the real built
bundle + real core code), not from estimates. Reproduce with:

```sh
bun run build:web && bun run audit:v6
```

Machine-readable output: `docs/perf/v6-baseline.json`.
CI runs the same script in the `Browser EN/FA phone screenshots + flows` job.

## 1. Audit method

- Full test suite on baseline: `bun test` → **385 pass / 0 fail / 59 files /
  14,106 expect() calls**; `typecheck` 0 errors; `build:web` OK.
- `scripts/v6-audit.ts` measures:
  - built JS/CSS raw + gzip sizes from `apps/desktop/dist`;
  - core codegen/validate/preview timings for 500 and 2,000 statements;
  - for each screen (Home, Templates, Learn, Gallery, Settings, Editor
    workspace) at 1280×820 desktop and 390×844 phone, EN and FA: visible
    interactive elements, visible primary buttons, home choice cards, jargon
    words in visible text, horizontal overflow, touch targets < 44×44;
  - editor canvas share = `editor-panel` area ÷ viewport area (1280×820,
    1440×900, 390×844);
  - canvas toolbar visible items and Blockly toolbox category count;
  - big-project canvas frame rate while panning (wheel + Blockly scroll) for
    a 500-statement single file (= 1,000 canvas blocks) and a 2,000-statement
    project spread over 20 files (= 200 active-file blocks).
- Source of truth for screens: `Home.tsx`, `TemplatesView.tsx`,
  `LearnView.tsx`, `GalleryView.tsx`, `Settings.tsx`, `Workspace.tsx`,
  `BlockEditor.tsx`, `styles/app.css`.

## 2. Baseline — layout & clutter (before)

All desktop runs 1280×820, phone runs 390×844. Screenshots in
`docs/screenshots/stage60-*.png`.

| Screen | Visible interactive (desktop EN/FA) | Primary buttons | Home choices | Overflow X | Jargon hit |
|---|---|---|---|---|---|
| Home | 14 / 14 | 1 / 1 | 3 / 3 | no / no | none |
| Templates | 35 / 35 | **6 / 6** | — | no / no | `dependency` |
| Learn | 18 / 18 | 0 / 0 | — | no / no | none |
| Gallery | 52 / 58 | **4 / 7** | — | no / no | `dependency` |
| Settings | 17 / 17 | 0 / 0 | — | no / no | `venv` |
| Editor workspace | 47 / 47 | 1 / 1 | — | no / no | none |
| Home (phone) | 12 / 12 | 1 / 1 | 3 / 3 | no / no | none |
| Editor workspace (phone) | 21 / 21 | 1 / 1 | — | no / no | none |

| Editor metric | 1280×820 | 1440×900 | 390×844 phone |
|---|---|---|---|
| Canvas share (measured) | **76.3%** (EN & FA) | **78.5%** (EN & FA) | 77.5% (EN & FA) |
| Top toolbar visible items | **8** (limit v6 ≤ 7) | — | 5 |
| Beginner toolbox categories | 5 (EN & FA; limit ≤ 8) | — | — |
| Advanced toolbox categories | 10 (EN & FA, one click away) | — | — |
| Touch targets < 44px | 43 desktop / **6 phone** | — | 6 |

Honest reading: the v4/v5 canvas-first shell already keeps the canvas above
75% at all three sizes, and the beginner toolbox is under 8 categories, but
the toolbar still has 8 visible items, Templates/Gallery render multiple
same-weight primary buttons (one per card), and three screens leak banned
jargon into plain-language text. Those are explicit v6 targets below.

## 3. Baseline — performance & size (before)

| Metric | Baseline (v6-s0) | v6 budget |
|---|---|---|
| Entry JS raw | **330,234 B (322.5 KiB)** | ≤ v5 − 10% → ≤ 297,211 B (290.2 KiB) |
| Entry JS gzip | **105,420 B (103.0 KiB)** | ≤ v5 − 10% → ≤ 94,878 B (92.7 KiB) |
| CSS raw | 109,549 B | informational |
| CSS gzip | **20,317 B (19.8 KiB)** | ≤ 20,317 B (never worse) |
| Codegen 500 statements | **15.68 ms** | ≤ 200 ms |
| Validate 500 statements | **4.90 ms** | ≤ 250 ms |
| Preview export 500 statements | 0.14 ms | informational |
| Codegen 2,000 statements | **20.14 ms** | informational |
| Validate 2,000 statements | **2.99 ms** | informational |
| 1,000-block single-file canvas pan | **30.4 FPS**, p95 66.7 ms | not worse than baseline |
| 2,000 stmts / 20 files (200 active blocks) pan | **53.3 FPS**, p95 33.3 ms | not worse than baseline |

Notes: FPS is measured in headless Chromium on the shared 2 GB build box with
synthetic wheel+scroll panning; it is a relative regression guard, not a
low-end-phone guarantee. Android numbers (debug APK 209 MB / AAB 60 MB,
emulator cold start 3,692 ms, PSS 103.4 MB, 2,000-block file-tree stress
11.4 s) stay locked as v5 baselines in `docs/perf-v5.md` and CI.

## 4. Baseline — animation coverage (v5)

Catalog of 30 interaction types from `docs/110-v6-mega-plan.md` (appendix
ز). "Partial" = some CSS transition/keyframe exists but not a unified token /
not consistently applied / no Calm test.

| # | Interaction | v5 state | Evidence / gap |
|---|---|---|---|
| 1 | Primary button | partial | `.btn` hover/press transitions exist, no unified press scale 0.97 token |
| 2 | Secondary button | partial | same as above |
| 3 | FAB | **missing** | no shared FAB primitive with spring entrance |
| 4 | Block panel | partial | drawer slide-in exists, no floating collapse spring |
| 5 | Code panel | partial | drawer animation only |
| 6 | Run panel | partial | drawer animation only |
| 7 | More menu | partial | details opens dry; no fade+scale/stagger |
| 8 | Tabs | **missing** | no sliding indicator primitive |
| 9 | Category chip | partial | active style only |
| 10 | Settings switch | partial | button active style, no thumb spring |
| 11 | Slider | partial | none for standard sliders |
| 12 | Pick up block | partial | Blockly FX layer (stage 21) lift partial |
| 13 | Drag block | partial | shadow follows via Blockly, compatibility sockets no glow |
| 14 | Snap connect | partial | CSS `snap-ripple` exists, not spring on all snaps |
| 15 | Reject connect | **missing** | no shake + reason animation |
| 16 | Delete block | partial | no collapse animation; undo toast exists separately |
| 17 | Duplicate block | **missing** | no duplicate animation |
| 18 | Collapse group | partial | Blockly folds without spring |
| 19 | Canvas zoom | partial | Blockly zoom, no eased zoom buttons |
| 20 | Canvas pan | yes | native scroll/pan |
| 21 | Toast | partial | inline notices, no shared enter/exit toast primitive |
| 22 | Modal | partial | fade/rise-in CSS, no exit animation |
| 23 | Bottom sheet | partial | drawer slide, no gesture dismiss |
| 24 | Success celebration | yes | confetti + mascot celebrate; works in Calm off |
| 25 | Field error | partial | red message, no gentle shake |
| 26 | Loading/skeleton | partial | loading panel/spinner; skeletons not per screen |
| 27 | Screen switch | partial | fade/rise-in only |
| 28 | Mascot Pip | partial | moods happy/wave/think/celebrate/sleep/focus/proud; no calm transition timing |
| 29 | Living background | yes | orbs, off in low-power/reduced-motion |
| 30 | Project card / template card / lesson badge / install progress / code line highlight | partial | hover lift and confetti only; no stagger/count-up/highlight fade |

Coverage v5: ~8/30 full, ~19/30 partial, 5 missing. Stage 62 must make a
unified motion engine + components cover 100% of this catalog and prove Calm
and reduced-motion behavior in tests.

## 5. Jargon, dead controls and claim verification

- **Jargon in visible plain-level copy (BUG-051):** `dependency` tag chip in
  Templates/Gallery, `venv` on Settings. Fix in stage 61/63 and lock with the
  expanded plain-language audit test.
- **Primary action overuse (BUG-052):** Templates shows 6 primary buttons and
  Gallery 4–7; plan: one primary action per view, card actions secondary.
- **Toolbar budget (BUG-053):** editor toolbar shows 8 visible items (limit 7).
- **Dead buttons / stubs:** no `TODO`, `FIXME`, `onClick={() => {}}` or `href="#"`
  handlers exist in `apps/desktop/src` or `packages/core/src`. Existing
  automated flows exercise Home, Wizard, Workspace, Templates, Learn, Gallery,
  Settings, dialogs, export/import and Android guide; the remaining deferred
  feature limits stay documented in `docs/audit-v5.md` (trace-replay debugger,
  local-only gallery, advisory pack permissions, desktop helper sidecar).
- **README/PROGRESS claim check (stages 50–59):** v5 claims match tests and
  artifacts (`v5-audit/perf/release` suites; release v5.0.0 assets with
  checksums; Option A Android honesty stated). One stale claim to fix in v6:
  README still describes v5 UI/feature set; README EN/FA will be refreshed in
  stage 69 with v6 screenshots and 3-minute path.

## 6. Beginner zero-knowledge path (baseline)

Automated desktop flow (`scripts/v6-audit.ts` opens the app with fresh storage,
creates `hello` starter through Wizard and lands in the workspace):

- **4 meaningful clicks** to a ready workspace: New project → create →
  open workspace → (one guide add-block step) — already within the v6 ≤ 15
  clicks budget.
- Guided first-success scenario (`scripts/shots-stage56.ts`) measured later in
  CI; v5 manual evidence in `docs/beginner-acceptance-v5.md`.
- Friction points found while auditing: home "More options" opens to a dense
  panel with all recent projects + share note; Settings advanced block is
  visible by default on some widths; Templates/Gallery cards compete visually
  (multiple primary buttons); plain-language jargon leaks above.

## 7. v6 targets locked for stages 61–69

| Area | v6 target | Stage |
|---|---|---|
| Home primary choices | ≤ 3 visible | 61 |
| Editor canvas share | ≥ 75% at 1280×820 and 1440×900 | 61 |
| Top toolbar | ≤ 7 visible items | 61 |
| Primary buttons per view | ≤ 1 per view at a time | 61 |
| Beginner categories | ≤ 8, advanced behind one click | 61/64 |
| Plain-language audit | zero banned jargon in visible EN/FA strings incl. template tags/card copy | 63 |
| Beginner scenario | ≤ 15 meaningful clicks, ≤ 3 minutes, EN + FA CI green | 63 |
| Animation catalog coverage | 30/30 interactions animated or documented; Calm + reduced-motion tested | 62 |
| JS gzip budget | ≤ 94,878 B (v5 − 10%) | 65 |
| CSS gzip budget | ≤ 20,317 B | 65 |
| Canvas pan FPS | not worse than baseline at 500/2,000-block tests | 62/65 |
| Touch targets (phone) | 0 visible < 44×44 | 61/67 |
| Templates execution | every template exported code runs under CPython in CI | 66 |
| i18n/a11y | EN/FA parity + RTL + AA contrast + keyboard path tests and screenshots | 67 |
| Hardening | fuzz + 5,000-block/100-file stress + visual regression green | 68 |
| Release | v6.0.0 public release with assets, checksums, EN/FA notes | 69 |

## 8. Debt carried into v6 (honest)

- Desktop packaged app still needs the local helper server to execute Python
  (documented since v5; v6 keeps honest UI, blocks/code/export work offline).
- Android does not execute Python on device (Option A, stated in UI).
- Debug Android APK is large (208.8 MiB); release-size proof needs owner
  signing secrets in GitHub Secrets.
- Headless canvas FPS baseline is relatively low (30.4 FPS at 1,000 blocks)
  on the shared server; stage 62/65 must not regress it and should improve
  rendering (visibility/culling) if feasible.
