# GENERO-001 — inferred gender never decides a duplicate

**Status:** implemented in #218 as part of the frozen 20-claim portfolio. Retained
for rationale; see [`../protocol-amendment-1.md`](../protocol-amendment-1.md).
**Type:** behavioral test + revert mutant. Static scanner is a separate follow-up
claim.  
**Severity:** blocker candidate.  
**Owner:** human (integration owner).

## Guarantee

No duplicate is written or discarded because gender was inferred from a name.

The claim is about the decision to merge/discard, not about whether a display
layer normalizes a name. The static "no name→gender table" check is a separate
claim because a behavioral revert mutant cannot calibrate a repository scanner.

## Authority

- Incident history: #160, #161, #162.
- Candidate fix commits: `dece3e5b`, `c125833a`.
- Confirm which commit is the fix, its parent, and the exact changed paths before
  writing the mutant. Reverting the wrong side produces a false calibration.

## Check

```bash
vouch test --runner jest \
  --file ________________ \
  --name "________________" \
  --min-tests ____
```

The test must fail when the fix is reverted. Record the exact `failing` full
names from the mutant `result.json`; do not guess them.

## Calibration

```yaml
calibration:
  cases:
    - name: inferred-gender-duplicate
      mutant:
        revert: ________________ # the fix commit, not the parent
        paths:
          - ________________
      expect:
        failing:
          - "________________"
```

Checklist:

- [ ] Normal run passes on current `main`.
- [ ] Revert mutant fails with the expected test(s), not a load error.
- [ ] `expect.failing` uses the exact Jest `fullName` output.
- [ ] The test is not satisfied by a fixture that bypasses the decision logic.
- [ ] The mutant paths are trust-base.
- [ ] `vouch test --min-tests` prevents a zero-test pass.

## Static follow-up

A scanner that rejects a name→gender mapping table is useful, but it must have:

- a fixture root with a deliberately bad table;
- a check that fails on that fixture;
- a narrow pattern that does not flag display normalization.

Do not add the scanner to `GENERO-001` until it has its own calibration.

## Risks

- The existing test may cover several rules; if it fails for unrelated reasons,
  narrow the test or use `expect.allow_extra` only after confirming the extra
  failures are noise.
- The fix commit may include other changes; keep `paths` narrow.
- A name-based heuristic may still exist in a different form. The behavioral
  claim covers the decision, not every possible future implementation.

## Done

- [ ] Owner approved the statement and mutant.
- [ ] Claim written in `.vouch/changes`/catalog as the owner decides.
- [ ] `vouch run` and `vouch gate` pass.
- [ ] Calibration is `calibrated`.
- [ ] Baseline still records the pre-Vouch behavior.
