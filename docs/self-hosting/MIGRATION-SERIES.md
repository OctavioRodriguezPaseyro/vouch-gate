# Self-hosting documentation migration series — 2026-12-04

**Status:** merged locally in three sequential increments. Not pushed.

This document declares that the following commits are one migration series, not independent cleanups:

| Stage        | Commit    | Purpose                                                                    | Files | Lines (stage) | Post-merge bundle  |
| ------------ | --------- | -------------------------------------------------------------------------- | ----: | ------------: | ------------------ |
| Prerequisite | `afe659c` | Product model, ADRs 0007–0011, release checklist                           |     7 |           407 | `sha256:b3552c31…` |
| 1/3          | `d47738c` | Move promotion/release records and claims index under `docs/self-hosting/` |     7 |           658 | `sha256:514e028d…` |
| 2/3          | `f82c612` | Claims A: check-errors, release-identity, partial claims manifest          |    19 |           780 | `sha256:bd9c8150…` |
| 3/3          | `afcec03` | Claims B: claim-change-control, reproducibility, final manifests           |    17 |           911 | `sha256:1b4f40ef…` |

## Cumulative impact

- Unique migrated files: **40**
- Unique net lines: **2331**
- Sum of per-stage lines: **2349** (the difference is the claims README edited in more than one stage)
- No `scope.allow` widening.
- No budget waiver or exception.
- No trust-base change.

## Why the manifest is in the final stage

The self-hosting manifest hashes the claims files and the promotion/release records. Moving it before those files are versioned would leave a manifest that cannot verify in a clean checkout. The series therefore keeps the manifest out of stages 1 and 2, adds a partial claims manifest in stage 2, and adds the complete self-hosting manifest only in stage 3, after every referenced file exists.

This is the reason for the adjusted grouping. It is not a budget workaround: each stage is a coherent intermediate state, and each stage was verified independently.

## Verification per stage

Stage 1:

- `vouch validate`: pass, 7 claims.
- `vouch run --base afe659c`: 7/7, 658/1500 lines.
- `vouch gate`: pass.
- `vouch review`: PASS.
- `vouch verify`: pass, bundle `sha256:e081bdbd…`.
- Relative links: pass. No manifest is present in this stage.

Stage 2:

- `vouch validate`: pass, 7 claims.
- `vouch run --base d47738c`: 7/7, 780/1500 lines.
- `vouch gate`: pass.
- `vouch review`: PASS.
- `vouch verify`: pass, bundle `sha256:8dca1c0d…`.
- Partial claims manifest: 18 entries, all verified.
- Relative links: pass.

Stage 3:

- `vouch validate`: pass, 7 claims.
- `vouch run --base f82c612`: 7/7, 911/1500 lines.
- `vouch gate`: pass.
- `vouch review`: PASS.
- `vouch verify`: pass, bundle `sha256:ad214179…`.
- Claims manifest: 32 entries, all verified.
- Self-hosting manifest: 19 entries, all verified.
- Relative links: pass.

## Post-merge verification

Each stage was also verified after the fast-forward on its merged commit:

- `d47738c`: 7/7, gate PASS, bundle `sha256:514e028d…`.
- `f82c612`: 7/7, gate PASS, bundle `sha256:bd9c8150…`.
- `afcec03`: 7/7, gate PASS, bundle `sha256:1b4f40ef…`.

## Remaining work

The original 57 untracked entries remain in the worktree, as requested. They are preserved in the external archive with a restore-verified snapshot:

- `/home/octavio/vouch-evidence/2026-12-04/`
- Tarball: `8698c3eb…`
- Classification: `e91f1a72…`
- Restore verification: 359/359 files matched.

Cleanup of the original worktree copies is deferred until the owner decides the destination of experiment evidence, pending proposals, and communication drafts. No push, npm publication, Marketplace update, or shadow mode is included in this series.
