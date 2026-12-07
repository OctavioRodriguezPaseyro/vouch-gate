# Protocol amendment 1 — backend claim portfolio

**Date:** 2026-12-07

**Status:** approved by the integration owner before the baseline and before any
pilot row was recorded.

**Revision:** [Amendment 2](protocol-amendment-2.md) revised the text of
`TOOLS-PROD` and `CARGO-DERIVADOS-002` during merge review, still before the
baseline. The portfolio count and criteria are unchanged.

**Affects:** Phase 1 claim selection only. The seven success criteria, the
30-change window, the blind adjudication, and the negative-result rules are
unchanged.

## Original protocol

[`docs/pilot/presencia-soberana.md`](../../../../docs/pilot/presencia-soberana.md)
asked for 3–5 invariants before the observation window. The limit was a
cost-control hypothesis: a small portfolio makes attribution, review time, and
maintenance cost interpretable. The candidate assessment recommended four
first-wave claims and deferred the rest.

## What changed

Before the baseline, the integration owner implemented a broader backend
catalog in PR #218: 18 new claims plus the two existing claims from PR #216, for
20 backend claims total. The 13 behavioral claims are calibrated with mutants;
the 5 static claims are calibrated with fixtures or frozen legacy ratchets. The
frontend has 4 claims in a separate repository and a separate pilot (PR #136).

The operative backend portfolio is therefore the 20-claim catalog in #218, not
the original 3–5. This was approved on 2026-12-07, before any observation row
existed. No result was seen before the decision.

## Why amend instead of pruning

- The gate that will actually run in `npm run ci` evaluates all 20 claims.
  Evaluating a 3–5 subset while the full gate decides pass/fail would misstate
  false positives and maintenance cost.
- The claims are already calibrated against real fixes; discarding them would
  remove the evidence the pilot is meant to test.
- The original concern—catalog bloat hiding attribution—is addressed by
  recording `claim_ids` and per-claim outcomes for every change, not by
  pretending the gate runs fewer claims.

## Frozen portfolio

The authoritative list is the merged catalog from #218, with the two static
claim texts revised by [Amendment 2](protocol-amendment-2.md). The portfolio file
[`claim-portfolio.md`](claim-portfolio.md) records the intended 20 claims and
their type; the exact IDs, statements, checks, and source hashes must be
transcribed from the #218 merge commit into the baseline before the first row.

No claim may be added, removed, weakened, or re-scoped after the baseline
without a new dated amendment. Fixing a broken check or hash is maintenance,
not a portfolio change, and must be recorded as such.

The 4 frontend claims are **not** part of this 30-change backend sample. They
belong to the separate frontend pilot and its own baseline and scorecard.

## Analysis rules

For every observed change, record:

- which claims were applicable (`claim_ids`);
- which claims actually ran and what they returned;
- which claim, if any, caused a block or a warning;
- whether the reference result found a violation the claim was meant to catch;
- diagnosis time and maintenance time attributable to the claim.

Report, at minimum:

- the four original first-wave claims (`PRIV-CEDULA-001`, `SUPLENCIAS-001`,
  `GENERO`, and the narrowed duplicate-evidence rule) as a named subgroup;
- the full 20-claim catalog in aggregate;
- per-claim fire counts, false positives, noise, and maintenance cost;
- whether the extra claims earned their maintenance cost or should be pruned in
  the final decision.

A claim that never fires is not automatically useless: it may be a cheap
invariant that prevents a rare catastrophic change. The report must say which
interpretation the evidence supports.

## Risks

- **Catalog bloat:** 20 claims can increase review and maintenance cost. This is
  measured, not assumed away; criterion 6 may fail.
- **Static ratchets:** `TOOLS-PROD` and `CARGO-DERIVADOS-002` freeze legacy
  exceptions. The pilot must record whether the ratchet catches new violations
  or merely documents the old ones.
- **Hand-written mutants:** six claims use a hand-written mutant because the
  original fix revert no longer applies. Each mutant must reintroduce the
  behavior, not merely make the test fail for an unrelated reason.
- **Runtime:** roughly 45 seconds for 20 claims in the backend. The baseline
  records the actual duration and whether it changes review behavior.
- **Author involvement:** the Vouch author is not an independent operator. The
  adjudication remains `author_adjudicated` unless a separate reviewer records
  the reference result.

## Freeze conditions

The 30-change window does not start until all of these are true:

1. #218 is merged and its merge commit is recorded.
2. The 20 claims, checks, and source hashes are transcribed into the baseline.
3. The reviewer and the pre-registered thresholds are recorded.
4. `npm run ci` passes and `--record` writes a note on `main` with vouch-gate
   0.11.2 or later.
5. No pilot row exists before these conditions are met.

The scorecard remains **0/7** until an observation in `runs.csv` supports a
criterion.
