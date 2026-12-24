# Pythonia v6 — i18n, RTL, Accessibility & Platform Parity (Stage 67)

- EN/FA dictionary parity enforced by `bun run audit:i18n` (1,036 keys each,
  placeholders, Persian coverage, long-form lessons/quests/errors/diagnostics);
  plain-language audit scans UI, lessons, quests, curriculum, 5 beginner paths
  and templates (0 banned jargon).
- RTL: `dir="rtl"` set from language; layout mirrored via logical properties;
  animations mirrored (`view-in-rtl`, `drawer-in-rtl`, menu transform-origin,
  FAB/close positions, sliding `Tabs` indicator offset); code/numbers/shortcut
  keys stay `dir="ltr"`; tested in stage 62/63/64 browser flows EN+FA desktop
  and phone.
- Accessibility: `:focus-visible` 3px ring; `useModalA11y` traps focus, closes
  on Escape and returns focus; aria labels on icon buttons, panels, blocks,
  dialogs, live status regions; touch targets ≥44px on Home/Workspace/paths
  phone (enforced by `audit:v6`); AA contrast tokens and all 8 block families
  tested in `v6-design.test.ts`; Calm toggle in topbar and Settings; skip link.
- Platform parity: same Project IR + same bundles on desktop and Android;
  Android Option A (no Python execution on device, honest run-on-computer
  guide); bottom nav + bottom sheets verified by `shots-stage53`; Windows/
  macOS/Linux CI jobs (Windows installer job, macOS check, Linux desktop).
- Dark/light screenshots produced in stage 62/63/64/67 flows
  (`docs/screenshots/stage62-home-dark-*`, etc.). Screenshot matrix is in CI
  artifacts; pixel-diff visual regression remains a v7 item (honest debt).
