# Trust-base promotion PR — first-wave claims

**Status:** superseded by `PROMOTION-PR-0.3.1.md`. Historical 0.3.0 candidate; not the merge candidate. The 0.3.1 candidate removes the unsupported `require_label`, uses the `0.3.1` CLI identity, and is stacked on the prerequisite release.

## Branch

| Item                          | Value                                                                     |
| ----------------------------- | ------------------------------------------------------------------------- |
| Branch                        | `self-hosting/promote-v0-clean`                                           |
| Base                          | `7ace507` (`main`, tag `v0.3.0`)                                          |
| Promotion commit              | `7bb0924d0da4805935a5815e010016b2524c0a02`                                |
| Diff                          | 15 files, +994/−1                                                         |
| CLI used                      | `sha256:f25515403dc8e311b15072ac0533cb3952fde3924fb0601134526c591e91929a` |
| Bundle from `run --base HEAD` | `sha256:a698f8cdb70ab98838eeec504891045049c3294d752ced5cd55c277b2b636f5b` |

The branch is a direct descendant of `7ace507`, so a fast-forward merge is possible. Review the diff with `git diff 7ace507..self-hosting/promote-v0-clean`. The diff is limited to `.vouch/**`. It contains no `node_modules`, no `dist`, and no reformatting of unrelated YAML.

## What the PR changes

- Adds four claims to `.vouch/claims.yaml`:
  - `CLAIM-CHANGE-CONTROL` (blocker)
  - `RELEASE-IDENTITY` (blocker)
  - `CHECK-ERRORS` (blocker)
  - `REPRODUCIBILITY` (high)
- Adds four checks under `.vouch/checks/` and eight good/bad fixtures under `.vouch/fixtures/`.
- Adds the four claim ids to `.vouch/change.yaml`.
- Updates the task title to “trust base, release identity, and runner behavior”.
- Documents the seven-claim set in `.vouch/README.md`.

## Verification on the branch

Run at `7bb0924`:

| Command                         | Result                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------- |
| `vouch validate`                | 7 claims, 7 selected, 7 calibration blocks configured                        |
| `vouch claims check --selected` | claims lock current (7 claims)                                               |
| `vouch run --base HEAD`         | **7/7 pass, 7/7 calibrated**, scope 0 files, budget 0/40 files, 0/1500 lines |
| `vouch gate`                    | **pass**, no findings                                                        |
| `vouch review`                  | **PASS**, 7/7 pass, 7 calibrated, 0 waivers                                  |
| `vouch verify`                  | **pass**, bundle `sha256:a698f8cd…`                                          |

## Expected gate result against `main`

The same branch run with its real review base:

```sh
vouch run --base 7ace507
vouch gate
```

produces:

```text
scope violations: 15
  .vouch/README.md: matches a denied path
  .vouch/change.yaml: matches a denied path
  .vouch/checks/*.mjs: matches a denied path
  .vouch/claims.yaml: matches a denied path
  .vouch/fixtures/**/*.json: matches a denied path
budget: 15/40 files, 995/1500 lines ok

Vouch gate failed.
  BLOCKER SCOPE_VIOLATION: ... (15 findings)
  BLOCKER CHANGE_FILE_CHANGED: the human-owned .vouch/change.yaml changed; task scope and claim selection must be approved separately
```

This is the intended trust boundary: a trust-base PR changes protected paths, so the feature policy cannot approve it by itself. The owner must review and approve the promotion outside the feature gate. The green `run --base HEAD` result proves the checks and calibration work; it does not claim the trust-base PR passes the feature policy.

## Owner review checklist

- [ ] Read each claim statement and confirm it is falsifiable and correctly severe.
- [ ] Confirm each check fails for the bad fixture and passes for the good fixture.
- [ ] Confirm `CLAIM-CHANGE-CONTROL` covers remove, downgrade, check edit, fixture edit, and scope widening.
- [ ] Confirm `RELEASE-IDENTITY` matches `0.3.0`: package, lock, source, Action default, tag `v0.3.0`, CLI hash, and `release.json`.
- [ ] Confirm `CHECK-ERRORS` treats timeout, launch error, result/exit mismatch, and unknown exit as errors, never passes.
- [ ] Confirm `REPRODUCIBILITY` compares substantive evidence and explicitly treats `bundle_id`, timestamps, durations, and artifact paths as volatile.
- [ ] Decide the approval path: bootstrap admin merge after review, or implement a dedicated trust-base approval label/waiver before merging.
- [ ] Record the approval: owner identity, date, commit `7bb0924`, scope, and any conditions.
- [ ] Do not push the tag, publish npm, or update Marketplace as part of this PR.

## After approval

1. Merge the clean branch to `main` without adding feature changes.
2. Re-run `vouch run --base HEAD`, `vouch gate`, `vouch review`, and `vouch verify` on the merged commit. Expect 7/7 and a green gate.
3. Keep the active trust base at seven claims; do not add later claims in the same PR.
4. Start shadow mode on subsequent PRs.

## Shadow mode

Shadow mode runs the gate on every PR but does not block. Record, per PR:

| Field          | Meaning                                                     |
| -------------- | ----------------------------------------------------------- |
| PR             | Number and title                                            |
| Base           | Base commit                                                 |
| Gate verdict   | pass/fail                                                   |
| Blocker codes  | Claim ids and policy codes                                  |
| Human judgment | true positive, false positive, or expected trust-base block |
| Fix time       | Time from first gate failure to green                       |
| Review time    | Time to substantive human approval                          |
| Escape         | Defect found after merge within 14 days                     |

Suggested minimum before enforcement: 10 PRs or 14 days, including at least three feature PRs and one trust-base PR. Exit criteria:

- no unexplained false blocker on a change the owner judges correct;
- every gate failure is either fixed or explicitly waived with an approver;
- review time and fix time are acceptable to the owner;
- branch protection and `CODEOWNERS` cover `.vouch/**`, the gate implementation, and workflows;
- the owner explicitly approves enforcement.

Enforcement is a separate decision. Auto-merge is later still, limited to non-trust-base scope.

## Limits

- Local branch only; no remote PR, no push, no publication.
- Self-hosting is not independent evaluation or a holdout.
- `NO-SELF-APPROVAL` remains blocked on approver metadata; this PR does not implement it.
- `CLAIM-CHANGE-CONTROL` cannot protect workflows, branch protection, or a compromised runner. The policy declares `require_label`, but the CLI does not read GitHub labels yet; the owner approval is external, not an automatic gate bypass.
- `RELEASE-IDENTITY` does not prove npm provenance or Marketplace alignment.
- `REPRODUCIBILITY` does not prove cross-machine reproducibility.
