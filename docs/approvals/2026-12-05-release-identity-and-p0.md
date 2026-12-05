# Approval record — release identity scope and P0 claim graph

**Status:** approved and merged locally.

**Approver:** Octavio Rodriguez Paseyro (`OctavioRodriguezPaseyro <octavio.rod.1995@gmail.com>`)

**Approval date:** 2026-12-05

**Approval:** owner approved merging the release-identity trust-base fix and the P0 claim-graph series.

## Trust-base change

| Item         | Value                                                                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Branch       | `fix/release-identity-scope`                                                                                                       |
| Commit       | `52d6f7a`                                                                                                                          |
| Base         | `b6b8e0f`                                                                                                                          |
| Files        | `.vouch/checks/release-identity.mjs`, `.vouch/claims.yaml`, `.vouch/fixtures/release-identity/*`, `tests/release-identity.test.ts` |
| Gate at HEAD | 7/7 pass, gate PASS, review PASS, bundle `9e6ebff8…`                                                                               |

The previous check compared the current `dist/cli.js` hash with `release.json` on every commit. That made every feature branch fail `RELEASE-IDENTITY`. The fix:

- validates the release manifest version and tag;
- compares the CLI hash only at the release tag commit;
- allows commits after the release tag;
- keeps a hard failure for a release commit whose CLI hash does not match;
- adds calibration fixtures for a feature branch and a release-commit hash mismatch.

This changes the claim statement and its check, so it is a trust-base change and required owner approval. It does not widen `scope.allow` or change any other claim.

## P0 feature series

| Stage           | Commit    | Content                                               | Files | Lines | Gate     |
| --------------- | --------- | ----------------------------------------------------- | ----: | ----: | -------- |
| Sources + graph | `9ad7b41` | typed `sources[]`, normalization, deterministic graph |     9 |   802 | 7/7 PASS |
| Doctor + CLI    | `f4346be` | `claims doctor`, `claims graph`, docs                 |     7 |   820 | 7/7 PASS |

The cumulative P0 impact is 16 files and 1622 lines. Each increment is under the 1500-line per-PR budget; the full migration is recorded here rather than hidden. The earlier single branch (`3490d58`, 16 files/1622 lines) was superseded by this split.

## Post-merge verification

Merged locally in this order:

```text
b6b8e0f
  -> 52d6f7a  release identity scope
  -> 9ad7b41  typed sources + graph
  -> f4346be  doctor + CLI
```

On `f4346be`:

| Check                   | Result                                    |
| ----------------------- | ----------------------------------------- |
| `npm run ci`            | pass                                      |
| `npm run schema`        | stable                                    |
| `npm run smoke`         | pass                                      |
| `npm run format:check`  | pass                                      |
| `vouch validate`        | 7 claims, 7 calibrated                    |
| `vouch run --base HEAD` | 7/7, gate PASS                            |
| `vouch review`          | PASS                                      |
| `vouch verify`          | bundle `sha256:07aa3fb0…`                 |
| `claims doctor`         | 7 fresh; 7 `SOURCE_NOT_DECLARED` warnings |
| `claims graph`          | 29 nodes, 22 edges                        |

## Conditions

- No change to the other six claims.
- No `scope.allow` widening.
- No push or npm publication is part of this approval.
- The 0.3.1 npm package remains the released artifact; a future release must include P0.

## Follow-up

The next release decision is a separate milestone. P0 is merged locally but is not in `vouch-gate@0.3.1`.
