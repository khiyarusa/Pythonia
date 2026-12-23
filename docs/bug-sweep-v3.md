# Pythonia v3 bug sweep (Stage 37)

Full regression + edge-case pass across empty/loading/error/offline states,
huge projects (core scale suite), RTL, keyboard, a11y and reduced motion.
Fix-only stage: no new features added.

## Bugs found and fixed

1. **Advanced settings disclosure snapped shut on re-render (beginner mode).**
   `Settings.tsx` set `<details open={mode === "advanced"}>`; after a beginner
   manually opened it, any re-render (theme/lang/props) closed it again.
   **Fix:** local `advancedOpen` state synced on mode change and on `onToggle`,
   so manual open is preserved. Covered by `sweep.test.ts` + browser sweep.
2. **Workspace reset effect could clear a fast first tree click.**
   A post-mount `useEffect([projectSummary.id])` reset `selectedId` right after
   paint; clicking a file immediately on workspace open lost the selection.
   **Fix:** skip the initial mount run using `lastProjectIdRef`; only reset when
   the project id actually changes. Covered by browser sweep (select → delete →
   empty state) and unit test.
3. **"More tools" overlay stayed open after choosing a tool** (obscured the
   panel the user just asked for). **Fix:** panel click handler closes the
   `<details>` when a button is chosen. Covered by browser sweep.
4. **Glossary tooltip could only be closed with the Got it button** (no
   keyboard dismissal). **Fix:** Escape key closes the popover and listener is
   removed on close/unmount. Covered by unit + browser sweep.
5. **Dead branch in one-click error fix handler** (`else if` duplicated
   show-block logic). **Fix:** removed dead branch; behavior unchanged.
6. **Stale hashed chunks accumulated in dist across builds** (not user-facing
   but complicates light builds/size checks). **Fix in Stage 36 build.ts:**
   clean `index-*.js/css` before rebuilding.

## Edge-state checks (all green)
- Empty home (fresh profile, RTL + LTR): calm empty state, exactly 3 choices,
  corrupt `pythonia.projects` JSON ignored without crash.
- Empty workspace: delete the only file → empty tree CTA + empty editor state;
  guided path hidden when no file; More tools closes on tool selection.
- Loading: lazy views show localized `loading-panel` fallback (EN/FA).
- Offline runner: `/api/run` failure shows localized offline friendly error,
  status `failed`, retry button (`run-again` action).
- Reduced motion: `?calm=1` sets `data-motion="reduced"`; confetti hidden;
  motion tokens zeroed.
- RTL: `dir=rtl` on FA, no horizontal overflow on home/settings, logical
  `margin-inline`/`inset-inline` properties for v3 panels.
- Keyboard/a11y: skip link focusable; summary/buttons focus-visible outlines;
  glossary Escape; modal focus trap already covered by Stage 27 tests.
- Huge projects: existing scale suite (10k blocks virtualization/indexing,
  incremental codegen, 60fps budgets) stays green; full `bun test` passes.
- Offline/secret/i18n/plain-language/perf gates all green.

## Evidence
- `bun test`: 293 pass, 0 fail across 39 files.
- Browser sweep `scripts/shots-stage37.ts` (EN/FA, 0 page errors):
  `stage37-home-{en,fa}.png`, `stage37-settings-{en,fa}.png`,
  `stage37-empty-workspace-en.png`, `stage37-offline-en.png`,
  `stage37-reduced-motion-en.png`.
- Open P0/P1: **0**.
