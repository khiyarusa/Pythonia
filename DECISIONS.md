# Decisions

- Name: Pythonia. Tauri 2 + React/TS UI + Blockly zelos.
- Project IR is source of truth; exported Python mirrors block structure exactly.
- Stage 00: core engine is written in TypeScript (runs in Bun for CLI/tests/server
  and is bundled into the UI) because this build server has no Rust toolchain and
  ~250 MB available RAM. The Tauri Rust crate is a thin native shell; heavy
  Tauri builds run on GitHub Actions. The engine stays framework-free so it can
  later be ported or wrapped by Rust without changing the IR or public contracts.
- Stage 00: app is also served by a tiny Bun server for local development,
  screenshots and headless tests, so every feature can be verified in a real
  browser even when the desktop toolchain is unavailable.
- Local verification uses `bun test`, `bun run build:web`, headless Chromium
  screenshots, and a Python 3.12 runtime for execute/import checks.
