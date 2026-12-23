# Pythonia v4 — Alive, Simple, Powerful, Complete (stages 40–49)

User verdict driving v4: make it much more alive, much simpler, stronger and
more complete; tutorials far more complete and alive (text + visual demo
showing exactly what to do); the block canvas/workspace is too small — it must
take most of the screen, with other panels opening OVER it as floating
drawers; professional, clean, tidy, strong, complete, super-clean, optimized
for weak systems, beautiful; prerequisites installable inside the app;
real-project templates (Telegram bot, simple website, game, file automation)
customizable in one click, executable export, Persian quest tutorials,
one-click library packs.

## Non-negotiable rules
- Beginner-first: home max 3 choices, advanced hidden until needed, plain
  Persian/English, no unglossed jargon. Acceptance: zero-knowledge beginner
  builds and runs a real project unaided in <10 minutes.
- Canvas-first layout: block workspace ≥75% of viewport by default; toolbox,
  code preview, console, tutorials, settings are floating overlay drawers/
  sheets over the canvas (open/close animated, Esc closes, never permanently
  shrink canvas below 60%). Fullscreen canvas mode + keyboard shortcuts.
- Alive but light: spring motion, mascot states, animated block snap,
  living-but-cheap background, sound optional/off default; reduced-motion and
  low-power modes; 60fps target on weak hardware, adaptive quality (disable
  blur/shadows/particles first), strict perf budgets enforced in CI.
- Honest evidence: a stage is done only with tests green + commit pushed to
  GitHub khiyarusa/Pythonia + PROGRESS.md updated. Never claim from docs alone.
- Anti-overthinking: short reasoning, small steps, act with tools immediately;
  stuck on a bug >few minutes → note in PROGRESS.md, move on.
- Heavy builds on GitHub Actions; local builds light. No binaries/workflows
  pushed via MCP (template only).

## Stages
40. UX/layout audit + canvas-first shell: measure current canvas %, redesign
    shell to canvas ≥75%, overlay drawer system (toolbox/code/console/help),
    resize memory, RTL mirroring, screenshots EN/FA, a11y focus trap/Esc.
41. Alive design system: motion tokens, mascot states, block snap/hover/drag
    physics, micro-interactions, living background (cheap CSS/canvas),
    reduced-motion + low-power adaptive quality, perf budget tests.
42. Simpler & stronger core: simplify flows end-to-end (create→build→run→
    share in ≤4 obvious steps), remove/merge clutter, stronger validation,
    human errors with fix-it buttons, undo history, autosave/recovery.
43. Living tutorials engine: text + visual demo (animated ghost cursor,
    spotlight, step cards) showing exactly where to click/drag; pause/replay/
    skip; progress saved; EN/FA; works offline; tutorial authoring format.
44. Persian quest curriculum: quest map, ≥20 quests beginner→real project,
    rewards/streaks (local only), hints, check-my-work validator, certificates
    image export; full FA RTL + EN parity audit.
45. Real-project templates: Telegram bot, simple website, 2D game, file
    automation (+2 more), one-click customize wizard (name/token/theme),
    preview, run, export; each template tested end-to-end headless.
46. Library packs one-click: curated packs (web, bot, data, game, automation,
    AI-lite), install/remove/update inside app, per-project venv, lockfile,
    offline cache, size/compat shown plainly, failure recovery.
47. Prerequisites inside app: detect/install Python, pip, venv, WebView2/
    runtime deps with guided in-app installer, progress, resume, verify,
    never send beginner to terminal; graceful offline/manual fallback.
48. Executable export + optimization: one-click export .exe/.app/AppImage via
    CI templates + local when toolchain present, icon/name wizard, size
    report; whole-app perf pass weak-system budgets, bundle diet, bug sweep.
49. Release 4.0: version bump, EN/FA notes, migration 3→4, checklist, SBOM,
    screenshots, beginner acceptance test evidence, tag instructions.

## Quality gates (every stage)
Tests + typecheck + i18n parity + plain-language audit + perf budgets green;
screenshots EN/FA for UI stages; commit + push; PROGRESS.md honest gaps.
