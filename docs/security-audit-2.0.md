# Pythonia 2.0 Security Audit & Trust Model

Scope: desktop/web app, local runner/importer server, project/export pipeline,
package manager, gallery, signed marketplace packs, updater and release supply
chain. Local audit date: Dec 2026 (v2 track, stages 20–29).

## Assets & trust boundaries

1. **User work** — Project IR autosaved locally; exports mirror the block tree.
   Corrupt storage is normalized; atomic writes/journaling are covered by
   autosave/IR validation (`parseProject`, deep `isValidProjectIR`).
2. **Secrets** — Real keys belong only in a local `.env` (never in blocks,
   projects, share links, exports or pack manifests). Exports emit
   `.env.example` key names only. `bun run audit:secrets` scans the repository
   and is enforced in tests; packs also run the same scanner in review.
3. **Untrusted projects & Python code** — Imports are AST-parsed; unsupported
   code is preserved verbatim as Raw Code. `parseProject` validates structure
   with depth limits before UI/server use. Runner sandboxes execution in a
   fresh temp folder with restricted env, timeout (10 s default), output cap
   and no network grants beyond OS permissions. Debugger/REPL/profiler use the
   same sandbox helpers.
4. **Local API server** — Serves built UI with canonical `dist` path
   containment checks, rejects malformed/traversal paths, returns JSON errors,
   and caps request bodies. It is intended for localhost only.
5. **Packs & gallery** — Official templates and marketplace packs are signed
   with ECDSA P-256; only the public JWK and signatures ship in the repo.
   Private keys are generated offline by `scripts/sign-gallery.ts` /
   `scripts/sign-packs.ts`, printed once, and never written to disk.

## Pack signing

- `packages/core/src/marketplace.ts` builds a canonical JSON payload
  (`packSigningPayload`) covering id, version, channel, bilingual metadata,
  author, category, sorted tags/permissions, dependencies, template ids,
  safety note, seed ratings and publish date.
- Signatures are ECDSA P-256 / SHA-256 (`verifyPackSignature`), stored with
  the pack and transported as `PYIA-PACK1.<base64url>` tokens.
- `verifySignedPackToken` rejects empty, oversized, malformed, unsigned,
  tampered or review-failing packs; UI shows verified/invalid status and the
  review checklist before install.
- Built-in packs are signed by `scripts/sign-packs.ts` into
  `marketplace-signatures.ts`; tests verify every built-in pack.

## Permissions

Packs must declare permissions from a closed list, each with plain-language
EN/FA explanation and risk level:

| Permission | Risk | Meaning |
| --- | --- | --- |
| `network` | medium | Templates may call web/API endpoints. |
| `filesystem` | medium | Read/write inside the project-safe folder. |
| `env-read` | medium | Read key **names** from local `.env` (never values). |
| `desktop` | low | Open a desktop window (games/charts). |
| `clipboard` | low | Copy small results. |
| `shell` | high | Run system commands; requires a bilingual safety note and human review. |

Unknown permissions are rejected. High-risk permissions without a safety note
fail validation and the review checklist.

## Review checklist (enforced in UI + tests)

1. Metadata: bilingual name/description, author, semver, category, ≤10 tags.
2. Signature: verified ECDSA P-256 signature from the trusted publisher key.
3. Permissions: declared, known, high-risk explained.
4. Dependencies: only curated package catalog entries, valid requirement syntax.
5. Templates: every referenced template exists in this app version.
6. Secrets: no embedded tokens/keys (secret scanner + placeholder handling).
7. Size: manifest ≤ 50 KB (offline-friendly).

Ratings are local-only per device (1–5 stars, capped list, corrupt entries
dropped); update channels are `stable`, `beta`, `nightly` (stable users only
see stable packs; beta adds beta; nightly sees all); newer pack versions are
detected with semver and offered as updates. The offline cache is validated on
parse and drops corrupt/duplicate packs.

## Dependency SBOM

- `bun run sbom` generates `docs/sbom.json` (CycloneDX 1.5-style) from
  `bun.lock`: sorted library components with name, version, purl and SHA-512
  integrity where present; workspace packages are excluded.
- `marketplace.test.ts` asserts the SBOM exists, includes react/blockly/
  typescript, has unique purls and matches the documented audit artefacts.
- Python packages are not vendored: users install curated packages into a
  per-project venv; requirements/lockfiles are exported per project.

## Updater & release supply chain

- Update manifests (`update.json`) are validated structurally, semver-checked
  and downloaded installers are verified with SHA-256 before running
  (`updater.ts`, Settings → Updates).
- Release bundles are built on GitHub Actions for Windows NSIS, Linux `.deb`
  and macOS `.dmg`; `scripts/make-release-manifest.ts` writes `update.json`
  and `SHA256SUMS.txt` with hashes of every artifact. Stage 29 adds optional
  ECDSA manifest signatures so auto-updates can verify the manifest publisher.
- Code signing (Authenticode/Apple notarization) requires OS certificates that
  are not provisioned in this environment; see `docs/windows-install.md` and
  `docs/release-checklist-2.0.md` for the honest gap.

## Findings / posture

- Stage 20 deep audit fixed 5 issues (BUG-014..018): malformed IR crash safety,
  frame mapping, corrupt localStorage, ErrorBoundary, server containment.
- Stages 21–27 added fuzz/crash tests, secret scanning, pack review tests,
  palette contrast audits and i18n parity checks. No new P0/P1 findings from
  this stage's review.
- Known limitations (documented, not hidden): runner sandbox is process/env/
  time/output isolation rather than an OS-level VM/container; desktop window
  permissions are declared by packs but enforced by the templates' APIs rather
  than a kernel sandbox; localStorage is the local store (no encryption at
  rest); third-party Python packages execute with user permissions as with any
  pip install.
