# Beginner usability scenarios (Stage 38)

Scripted zero-knowledge walkthroughs run in headless Chromium against the
built app (`scripts/shots-stage38.ts`), EN + FA. No docs, no terminal, beginner
default mode, guided path active for new projects.

| Scenario | Steps scripted | EN result | FA result |
|---|---|---|---|
| First project unaided (<5 min) | New project → default Hello starter → guided: add/continue block → Run real Python → change message to "Hello from Pythonia!" / "سلام از پایتونیا!" → Finish & celebrate | ✅ 1,740 ms wall (guided 1,402 ms) | ✅ 1,579 ms wall (guided 1,229 ms) |
| Fix a broken block | Add Raw Code block `print(1 / 0)` → Run → friendly error (zero_division) mapped to workspace block → one-click "Show the block to fix" → edit to `print(2 + 2)` → Run succeeds with `4` | ✅ | ✅ |
| Add a library | More tools → Packages → Add `requests` → appears in project deps list | ✅ | ✅ |
| Export + run outside app | Export dialog shows `main.py`; copy code; project IR exported via core `exportProjectFiles` to temp folder; `python3 main.py` outside Pythonia | ✅ 5 files, exit 0, output `4` + `Hello, world!`, requirements.txt includes requests | ✅ same |

Timings are automation speed (includes scripted waits) and are far under the
5-minute human target; no manual terminal or docs were used in any scenario.

Evidence:
- `scripts/shots-stage38.ts` → `docs/perf/stage38-scenarios.json`
- Screenshots: `docs/screenshots/stage38-first-project-{en,fa}.png`,
  `stage38-workflow-{en,fa}.png` (export dialog / fixed run).
- No scenario failures were found; no fixes were necessary in this stage.
