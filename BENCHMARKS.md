# Benchmarks

Published per release, including losses. Numbers below were measured on the
small Linux build box (2 GB RAM, shared with other work; Bun 1.5.0, Rust
1.92.0, CPython 3.12) and on the GitHub Actions emulator where noted. They are
honest measurements, not marketing claims; phone hardware can be slower.

## Pythonia 5.0 — Stage 54 core profile (before/after, including losses)

Reproduce with `bun run scripts/bench-v5.ts` (JS core) and
`bun run scripts/bench-rust-core.ts` (Rust ZIP parity experiment; requires
`rustc`).

### JS core paths (measured on current tree)

| Path | Result | Budget / note |
|---|---|---|
| Codegen 2,000 statements (single file, 57,780 chars) | **6.2 ms** | ~0.003 ms/statement; not worth rewriting in Rust + IPC |
| Validate 2,000 statements | **1.45 ms** | validator JS fast path |
| Parse+deep-validate project JSON (2,000 statements) | **5.18 ms** | storage load boundary |
| Build block index for 10,000 blocks / 80 files | **7.8 ms** warm (57 ms cold first run) | background debounced anyway |
| Search 10,000-block index | **0.28 ms** | per keystroke, already instant |
| Export 10,000-block project (files only) **before** | **248 ms** | repeated codegen in README + `.env.example` |
| Export 10,000-block project (files only) **after** | **66 ms** | **3.8× faster** (reuse generated tree — stage 57 change; behavior identical) |
| Export project ZIP incl. codegen (10,000 blocks) | **67 ms** | ZIP worker itself ~8 ms; codegen dominates |
| Process RSS during benchmark (incl. 10k IR in memory) | ~100 MB | under 512 MB app budget |

### Rust fast-core experiment — ZIP writer (honest loss)

We implemented a pure-Rust deterministic STORE ZIP writer
(`scripts/rust/zip_core.rs`) byte-identical to the TS writer
(`packages/core/src/export.ts`) and measured it via a standalone process
(`scripts/zip_cli.rs`) so no Tauri runtime was required:

- Parity: **IDENTICAL** bytes for ASCII, Unicode/Persian paths, empty files,
  CRLF and a 3 MB payload (all in `scripts/bench-rust-core.ts`).
- Small export (3 files, ~600 B): JS **0.08 ms** → Rust process **1.69 ms**
  (**0.05× — Rust loses badly** because of process/IPC overhead).
- Large export (3 MB single file): JS **28.2 ms** → Rust process **44.4 ms**
  (**0.64× — still loses**; UTF-8 byte transfer + pipe output dominates the
  CRC32 win).

**Decision (stage 54):** do **not** move the ZIP writer (or codegen/validate/
search) into Rust in production. The JS core is already fast and moving data
across the Tauri IPC boundary would add serialization cost and a second
implementation to keep in parity. The experiment stays as a reproducible
negative-results script under `scripts/` (not compiled into the app).

### What did move to Rust (where it is actually suitable)

| Rust command | Why Rust | Evidence |
|---|---|---|
| `app_info`, `core_info` | typed, versioned (`api_version: 1`) identity/bridge handshake between JS and Rust; no Python logic duplicated | `src-tauri/src/lib.rs`, `apps/desktop/tests/native.test.ts` |
| `save_export_file` | OS-safe folder resolution + atomic temp-file+rename write + base64/size/path validation for desktop and Android without storage permissions | `src-tauri/src/native_io.rs` unit tests (traversal/unicode/atomic/base64); JS falls back to browser download on web and shows localized errors on failure |

The same Rust bridge is compiled into the Android APK (stage 53+) and used by
the export dialog; the Windows/macOS/Linux desktop shell uses the same
commands. Startup/size measurements for Android are recorded in
`docs/perf-v5.md` (stage 57).
