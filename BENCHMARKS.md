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

## Pythonia v7 — Stage 79 core profile & bundle diet

Reproduce: `bun run build:web && bun run bench:v7` → `docs/perf/v7-core-profile.json`.
Machine: small shared Linux build box; Bun 1.4.4 local (CI Bun 1.5.0),
CPython 3.12. Timing is JS core only (no Tauri IPC).

### Hot-path profile (5000-block / 100-file representative workload)

| Path | Measured | Budget / decision |
|---|---|---|
| Codegen 500 / 2000 / 5000 statements (single file) | 3.4 / 9.6 / 16.2–27.6 ms | trace only; ~0.003–0.006 ms/statement; not bottleneck |
| Validate 500 / 2000 / 5000 statements (full) | 0.17 / 0.76 / 1.5 ms | 250 ms budget for 500; **no incremental cache added** (no measured win) |
| Parse project JSON 500 / 2000 / 5000 statements | 8.9 / 3.9 / 12.7 ms | storage load boundary; okay |
| Export files / ZIP, 5000 blocks · 100 files | 33 / 28 ms | export reuse from stage 57 held; no new Rust path |
| Block search (full catalog) | 0.24 ms/call (200 calls ≈ 48 ms total) | 50 ms budget; **no search index added** (catalog is tiny) |
| Layout math: rectUnion 1,000 rects / solveShell ×10,000 | 3.9 ms / <0.1 ms | pure JS; no Rust needed |
| Python importer, 500 statements | ~94–101 ms | once per file import; kept JS |
| Stress project RSS (5000 blocks / 100 files in memory) | 80–84 MB | 512 MB budget |
| Browser canvas pan FPS, 1000-block single file | 27.5 fps median, p95 83.3 ms | **honest loss**, unchanged from v6 baseline |
| Browser canvas pan FPS, 2000 stmts / 20 files | 60 fps median, p95 16.7 ms | unchanged |

Decision: no new Rust module and no cache/index complexity — the benchmark
shows JS core paths are already far under budget; the v5 Rust ZIP experiment
remains a documented loss (`scripts/bench-rust-core.ts`).

### Bundle diet (entry JS/CSS gzip, level 9)

`apps/desktop/src/App.tsx` now loads `collab` decoding (`share=`/`classroom=`
URLs) and `collabStore` through dynamic `import()` only when those URL
parameters are present; `Home` no longer downloads collab/codegen. Build
now clears the whole `dist` folder so stale hashed chunks cannot skew local
audits. `PERF_BUDGETS` tightened from 297,211/94,878 to **256,000 raw /
86,000 gzip** (never loosened).

| Metric | Stage 70 baseline | Stage 78 (before) | Stage 79 (after) | Change |
|---|---|---|---|---|
| Entry JS raw | 275,751 B | 276,775 B | **247,975 B** | −10.1% vs baseline |
| Entry JS gzip | 90,731 B | 91,629 B | **82,655 B** | **−8.9% vs baseline** (target −5% ≤86,194) |
| Entry CSS gzip | 23,047 B | 27,216 B | **27,216 B** | +18.1% vs baseline (v7 shell/text/motion; honest loss, under 27,400 allowance) |
| Lazy collab additional load (only for `share=`/`classroom=` links) | — | in entry | **10,451 B gzip** across wrapper+shared chunks | fetched on demand; total bytes for those flows unchanged |

Lazy chunk closure is reported in `docs/perf/v7-core-profile.json`
(`bundle.lazyLoad`), excluding the already-loaded entry chunk.
