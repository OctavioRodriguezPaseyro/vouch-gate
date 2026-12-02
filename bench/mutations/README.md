# Input mutation harness

This harness generates defective fixtures from a known-good one and records whether the check rejects them **for the expected reason**. It is reproducible: every record includes the harness version, check hash, original fixture hash, mutated fixture, expected result, observed result, and reason method.

```bash
npm run mutations
npm run mutations -- --strict   # fail on an escape or an unverified reason
```

Results are written to [`mutation-results.md`](../mutation-results.md) and [`mutation-results.json`](../mutation-results.json).

## What it found

The first run against the sandbox `role-integrity` check found two real escapes and one unverified rejection.

| Mutation                   | Before               | Why                                                                                                    |
| -------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------ |
| `blank-id`                 | **escaped**          | The check only rejected falsy/`undefined` ids; `"   "` passed.                                         |
| `impossible-calendar-date` | **escaped**          | The check used the ISO shape regex, so `2020-13-99` passed.                                            |
| `missing-dashboard-total`  | **fail, unverified** | The check failed because `Number(undefined)` produced `NaN`, not because it validated the input shape. |

The pre-fix role check hash was `sha256:7cb0cd1c8059eeca875926647441cd2e018f65cbc69e188e1dd0a0cae4abb2bb`; the pre-fix reconciliation check hash was `sha256:93630f397cbd11e67a94385150f388c4be3877578606802965920d04f38da5a8`. Both are reachable in the repository history.

## The fix

- `role-integrity` now trims ids, rejects whitespace-only ids, validates real calendar dates (year/month/day round-trip), and rejects whitespace-only sources.
- `reconcile` now validates `dashboard.total`, `source`, and each `source[].amount` before comparing totals. A missing field produces a named `INVALID_INPUT` reason instead of `NaN`.
- The sandbox calibration now has three bad cases: duplicate id, blank id, impossible date.

After the fix:

| Target / class            | Generated | Executed | Rejected | Rejected for expected reason | Escaped | Error | Unverified |
| ------------------------- | --------: | -------: | -------: | ---------------------------: | ------: | ----: | ---------: |
| reconciliation:business   |         2 |        2 |        2 |                            2 |       0 |     0 |          0 |
| reconciliation:structural |         2 |        2 |        2 |                            2 |       0 |     0 |          0 |
| reconciliation:syntactic  |         1 |        0 |        0 |                            0 |       0 |     1 |          0 |
| role-integrity:business   |         7 |        7 |        7 |                            7 |       0 |     0 |          0 |
| role-integrity:syntactic  |         1 |        0 |        0 |                            0 |       0 |     1 |          0 |

Syntactic errors are reported separately and are **not** counted as detection.

## Reproducibility

Each JSON record contains:

- `harness_version`
- `protocol_version`
- `node_version`, `platform`, `arch`
- `lockfile_sha256`
- `check_sha256`
- `fixture_sha256`
- `mutated_sha256`, `mutated_hash_verified`
- `fixture_hash_verified`
- `mutated_fixture`
- `expected`, `expected_reason`, `expected_code`
- `observed_status`, `observed_code`, `observed_summary`, `observed_details`
- `reason_verified`, `reason_method`, `outcome`

`--keep` writes the generated fixtures to `bench/mutation-fixtures/<timestamp>/`.

## Limitation

The sandbox and reconciliation checks emit stable codes, and calibration cases can require `expect.code`. Other checks may still emit only `status`/`summary`; those fall back to status-only calibration or `summary_contains`, which is weaker than a code contract.
