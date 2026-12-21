# Runtime Architecture Deep Dive

Process model: UI process, Rust core, sandboxed Python runner workers with resource limits; IPC contracts versioned; crash isolation (runner crash never kills the studio); incremental codegen cache; project IR migrations; telemetry opt-in; update channel with staged rollout and rollback.

## Deep requirements
- Works identically on Windows, macOS and Linux; CI evidence per OS.
- Beginner never installs or configures anything by hand.
- English and Persian (RTL), screenshots, friendly errors, one-click fixes.
- Edge cases: no internet, partial downloads, antivirus interference,
  low disk, old OS versions, ARM vs x64, proxy environments.
- Tests per platform; performance budgets kept; reduced-motion respected.
