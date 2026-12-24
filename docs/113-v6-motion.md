# Pythonia v6 — Living Motion Coverage (Stage 62)

Engine: `apps/desktop/src/motionEngine.ts` (tokens 80/120/180/260/400ms +
ceremony 1200ms + exit 80ms, easing curves, RTL slide mirror, Calm collapse).
Catalog: `apps/desktop/src/motionCatalog.ts` — 30 interactions, enforced by
`apps/desktop/tests/v6-motion.test.ts` (every marker must exist in shipped CSS
or TSX; Calm behaviour is mandatory for every row).

| # | Interaction | Implementation | Calm / reduced-motion |
|---|---|---|---|
| 1 | Primary button | `.btn.primary` hover lift + `.btn:active` scale 0.97 + focus ring | short fade / instant |
| 2 | Secondary button | `.btn.ghost:active` scale 0.97, shared transition tokens | short fade |
| 3 | FAB | `.fab` spring entrance `fab-in`, press scale 0.94; mobile search button focuses block search | fade (≤80ms) |
| 4 | Block panel | `.files-drawer` / `.drawer-panel` slide+fade `drawer-in` | fade |
| 5 | Code panel | `.code-drawer` with shared drawer motion, resizable | fade |
| 6 | Run panel | `.console-drawer`, mobile sheet-up | fade |
| 7 | More menu | closed `<details>` truly hidden; open `menu-in` + item stagger | fade |
| 8 | Tabs | `Tabs` component with sliding `.tab-indicator`, inline RTL offset | instant |
| 9 | Category chip | `.filter-chip` hover lift, press scale | fade |
| 10 | Settings switch | `.segmented button` spring press/active transition | fade |
| 11 | Slider | `input[type=range]` accent + thumb press scale | instant |
| 12 | Pick up block | `triggerBlockFx` spring scale via `animateSpring` | off |
| 13 | Drag block | `.blocklyDraggable` hover lift shadow + native Blockly drag | off |
| 14 | Snap connect | `.snap-ripple.snap` spring ring (Blockly 42px magnetic snap) | off |
| 15 | Reject connect | `.snap-ripple.reject` + `.reject-shake` + human hint (`reject-hint`) from `connectionChecker.doTypeChecks` | fade |
| 16 | Delete block | `.snap-ripple.delete` + real Undo toast (`showToast` with restore action) | off |
| 17 | Duplicate block | `.snap-ripple.duplicate` ring style + add FX path | off |
| 18 | Collapse group | `.accordion-in` for disclosure panels (advanced settings) + native Blockly fold | instant |
| 19 | Canvas zoom | `.blocklyZoom` transform transition + Blockly pinch/wheel/buttons | instant |
| 20 | Canvas pan | Blockly scrollbars/drag/wheel with real pan FPS audit | instant |
| 21 | Toast | `ToastViewport`: `toast-in`, `toast-out` 80ms, countdown bar, dismiss, Undo action, max 3 | fade ≤80ms |
| 22 | Modal | `.modal-backdrop` fade + `.modal` scale+fade (`modal-in`) | fade |
| 23 | Bottom sheet | mobile `.modal` `sheet-up` + drawer sheet; focus return | fade |
| 24 | Success celebration | `workspace-confetti` ≤1.17s per particle, auto-clear 1.25s, click-to-dismiss, one per event | off |
| 25 | Field error | `.field-error` gentle `field-shake` + human message | fade |
| 26 | Loading/skeleton | `Skeleton` content-shaped `skeleton-shimmer` in lazy Suspense fallback | off |
| 27 | Screen switch | `.view-area > view` `view-in` / `view-in-rtl` direction-aware | fade |
| 28 | Mascot Pip | moods happy/wave/think/celebrate/sleep/focus/proud/sad with transitions; sad frown added | off |
| 29 | Living background | 4 drifting orbs (`orb-drift`), off in Calm/low-power | off |
| 30 | Cards/install/highlight | card stagger `card-stagger-in`, progress fill transitions, `.code-line.active` flash | fade |

Verification:
- `bun test apps/desktop/tests/v6-motion.test.ts` (8 tests, 173 expects):
  tokens, Calm/RTL plan, tabs offset, catalog 30/30 with real markers, short
  celebration, Calm selectors, no layout animations except documented progress
  fills, toast queue/Undo/limit-3, reject+FAB wiring.
- `scripts/shots-stage62.ts` (CI): real browser EN/FA desktop + dark + phone,
  token check, menu/panel open animation, card stagger, tab indicator slide +
  RTL mirror, workspace `view-in`/RTL, modal/sheet animation, drawer RTL,
  mobile FAB focus, toast enter/timer/exit, Calm off-switch EN/FA, FPS sample.
  Result: 0 fails, 0 page errors; home FPS 46.2 (p95 33ms) on the shared
  headless server; audit pan FPS 9.4–30.4 (1,000 blocks) / 7.5–60 (200 active
  blocks) because the shared 2 GB box is noisy — recorded honestly, not
  presented as a phone guarantee.
- Screenshots: `docs/screenshots/stage62-home-{en,fa}.png`,
  `stage62-home-dark-{en,fa}.png`, `stage62-workspace-phone-{en,fa}.png`,
  `stage62-calm-{en,fa}.png`.
