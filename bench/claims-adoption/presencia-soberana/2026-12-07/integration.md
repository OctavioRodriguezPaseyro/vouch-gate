# Integration record — Presencia Soberana

**Classification:** integration evidence, not pilot detection evidence.  
**Observed:** 2026-12-07  
**Merge commit:** `78c40e9` (PR #217)  
**Vouch integration:** `vouch run` + `vouch gate` in `npm run ci`; `vouch attest` with `--record`; `vouch verify --notes-ref` before deploy.  
**Deployment:** not performed.

## Observed result

| Check             | Result                                            |
| ----------------- | ------------------------------------------------- |
| CI suites         | 398                                               |
| CI tests          | 6262                                              |
| Claims            | 2 calibrated                                      |
| Gate              | pass, no findings                                 |
| Git notes ref     | `refs/notes/vouch`, new at `d1ba1af`              |
| Note verification | "Evidence note verified" via `verificar-vouch.sh` |
| Deploy            | not executed; next deploy should accept the note  |

The integration was exercised on the integration owner's machine with system
load 2.3. The session ended without changing the working directory.

## Portfolio merge — pre-pilot

| PR   | Repository | Merge commit                               | Scope                           |
| ---- | ---------- | ------------------------------------------ | ------------------------------- |
| #218 | backend    | `a890568e38e57c36bd11b9edbd92ad91273e6c98` | 18 new claims + 2 original = 20 |
| #136 | frontend   | `46c9634e7fef8fe19701a5b6b3b999c58fb92cfe` | 4 claims, separate pilot        |

The backend portfolio is the baseline at `a890568`. Local CI was green after the
merge, with the expected bootstrap `SCOPE_VIOLATION`. No newer portfolio note is
published at `refs/notes/vouch` (only #217's `d1ba1af` is visible), so the first
observed run must record and verify one. This is integration context, not pilot
detection evidence.

## What this proves

- The repository can reach a passing gate with two real claims.
- A local CI can attest the bundle to git notes.
- A deploy-side verifier can read and accept the note without a custom
  translation layer.
- The gate-bound attestation path works outside the Vouch repository.

## What this does not prove

- It is not one of the 30 daily-use changes.
- It is not independent adoption evidence; the Vouch author is involved.
- It does not show that the claims catch relevant regressions in normal work.
- It does not mark any of the 0/7 success criteria complete.
- It does not replace the baseline or the blind adjudication sample.

## Next

1. Complete the baseline and lock the claim/reviewer set.
2. Observe 30 real changes, including non-eligible ones.
3. Record Vouch result and blind reference result per change.
4. Evaluate the 7 criteria and decide keep/change/stop.

`ROLE-PARTY-001` remains deferred until the integration owner decides to add it.
