# DUP-EVIDENCIA-001A — a name match is not evidence

**Status:** implemented in #218 as part of the frozen 20-claim portfolio (the
merged catalog may have a different final ID). Retained for the narrow-rule
rationale; see [`../protocol-amendment-1.md`](../protocol-amendment-1.md).
**Type:** behavioral test + revert mutant.  
**Severity:** blocker candidate.  
**Owner:** human (integration owner).

## Why this is only 001A

The original `DUP-EVIDENCIA-001` candidate contains at least three independent
rules:

- **001A:** a name match alone never merges or discards a duplicate.
- **001B:** pairs with third parties remain open.
- **001C:** the survivor is the profile with a photo, not the oldest `_id`.

Those are separate behaviors and separate fixes. The first wave contains only
001A. Bundling the other two would make failure diagnosis and maintenance
expensive.

## Guarantee

A name match alone never merges or discards a duplicate record. The decision
requires evidence beyond the name.

## Authority

- Related fixes: #184 / `4f2c41fb`, #163, #155, `fc40f879`.
- Confirm which commit implements 001A and which paths it changes.
- Confirm that the existing test exercises the merge/discard decision, not only a
  helper.

## Check

```bash
vouch test --runner jest \
  --file ________________ \
  --name "________________" \
  --min-tests ____
```

The check must fail when the 001A fix is reverted. If the test is an integration
test that covers several rules, split the test or narrow the assertion before
using it as a claim.

## Calibration

```yaml
calibration:
  cases:
    - name: name-only-is-not-evidence
      mutant:
        revert: ________________ # the 001A fix commit
        paths:
          - ________________
      expect:
        failing:
          - "________________"
```

Checklist:

- [ ] Normal run passes on current `main`.
- [ ] Revert mutant fails with the expected test(s).
- [ ] The failure is an assertion, not a load/configuration error.
- [ ] `expect.failing` uses the exact Jest names.
- [ ] No Mongo, Redis, or network required for the test.
- [ ] `--min-tests` prevents a zero-test pass.

## Backlog

### 001B — third-party pairs remain open

- Statement: a duplicate pair that also matches an unrelated third record cannot
  be auto-closed.
- Needs its own test and mutant; do not fold into 001A.

### 001C — survivor selection

- Statement: when a merge is justified, the survivor is the profile with a photo,
  not the oldest `_id`.
- Needs a deterministic fixture; ideally no production data.
- Do not add until 001A is calibrated and observed in real changes.

## Risks

- Deduplication tests often depend on database fixtures. Prefer pure decision
  functions or in-memory mocks; otherwise the check becomes an integration test
  with high maintenance cost.
- A test that asserts "no merge happened" may pass for the wrong reason (the
  operation errored). Require an explicit expected result.
- The fix may have changed multiple rules; keep `paths` and test names narrow.

## Done

- [ ] Owner approved the narrowed statement and mutant.
- [ ] Claim added to the active catalog.
- [ ] `vouch run` and `vouch gate` pass.
- [ ] Calibration is `calibrated`.
- [ ] 001B/001C remain backlog, not hidden in 001A.
