# Pythonia v6 — Hardening & Visual Regression (Stage 68)

- Deterministic fuzz: 200 corrupted ProjectIR payloads (truncation, JSON
  damage, random byte mutation, wrong shape) -> parseProject never throws;
  when accepted, validate and export never throw (`v6-hardening.test.ts`).
- Stress: 5,000 blocks in a file + 99 extra files export in < 5 s; earlier
  stage 65 test checks codegen/validate/parse/export < 4 s.
- Save safety: existing autosave journal + atomic write + visible save-failure
  banner (BUG-021) and corrupt-journal recovery tests remain green.
- Security: `audit:secrets` green; sandboxed runner with temp dir/minimal env/
  output cap (v5); Android build has no fake run button.
- Visual regression: structural visual gate = `audit:v6` (canvas share, home
  choices, primary buttons, toolbar, touch targets, overflow, jargon) plus
  stage 62/63/64 browser flows EN/FA light/dark/phone screenshots in CI
  artifacts. Pixel-diff baseline is an honest v7 debt (no binary baselines in
  repo; Chrome font/raster differences across runners risk flakes).
- BUGLOG: BUG-051..056 closed with regression evidence; open items limited to
  documented v5/v6 limits (desktop helper sidecar, Android Option A, store
  signing secrets, debug APK size, Spanish long-form fallback, trace-replay
  debugger).
