# Holdout evidence provenance

Two experimental identities are preserved separately. Do not mix them or present the pre-fix set as corrected evidence.

| Identity  | Adapter   | Evidence commit | Status                                                                                                                                                                    | Use                                |
| --------- | --------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Pre-fix   | `f2a0c85` | `80e8f99`       | Historical; Stryker's 1-based schema locations were treated as 0-based, so line/column/source/fingerprint labels are one line late. Mutation status counts are unchanged. | Audit only; not for review         |
| Corrected | `befbccd` | `ead3868`       | Reference; schema spans, source excerpts, columns, and fingerprints corrected.                                                                                            | Human review and future comparison |

The original adjudication sample is `adjudication/sample.json` (pre-fix labels). The corrected sample is `adjudication/sample-v2.json` (same 24 mutant IDs, corrected spans). The independent review and validation use the corrected sample.

The pre-fix files are under `evidence-pre-fix/`; the corrected files are under `evidence/`. The corrected manifests verify against the corrected evidence; the pre-fix manifests are retained only as a historical record and should not be used to reproduce classifications.

Other mutation snapshots (diff-scoped, external `unjs/ufo`, benchmark, selection) were also regenerated after the fix. Their pre-fix versions remain in git history; the current snapshot directories are corrected.
