# Private-backend case study

A private backend team used Vouch to compile three invariants from an existing check table and its test suite:

- canonical catalog keys are unique and sourced,
- date-bearing records declare a precision,
- terminal run states are internally consistent.

One check ran live against the code-level catalogs; the other two ran against declared snapshots because the target schema fields did not exist yet. All three were calibrated, and a duplicate-key negative control failed the gate as expected.

## Measured

|                |     Hand-written pack |                          Compiled lean pack |
| -------------- | --------------------: | ------------------------------------------: |
| Files          |                    17 |                                           8 |
| Lines          |                   524 |                                         199 |
| New check code |             211 lines | 0; existing tests with `@vouch` annotations |
| New fixtures   |             159 lines |                    0; tests use inline data |
| Coverage       | Code + data snapshots |                                   Code only |
| Runtime        |                ~2.5 s |                                      ~3.6 s |

The lean pack compiled statements and severities from the existing Markdown check table, used three test annotations, and generated a lock with source hashes. It was **62% smaller**, but it only covered code invariants; the data-level checks remained irreducible.

## Ten open PRs

The team overlaid the pack on ten open PRs with a broad evaluation scope:

- 9/10 passed.
- 1/10 failed because an old branch predated a constant used by one check. That was an applicability error, not a data violation; the gate failed closed because the check could not run.
- Runtime was 2.1–3.1 s per `run` + `gate`, including calibration.

The sample did **not** contain a real violation of the three invariants. It measured noise and latency, not detection. The negative controls in the sandbox and agent-loop experiments cover detection.

## What the case study changed

- A compiled claim must be narrowed to what its check actually proves; otherwise it is claim-washing.
- Source hashes are a hard gate: a test or ADR edit makes the claim stale until the lock is regenerated and reviewed.
- Data-level claims still need a query/snapshot and a bad fixture. Existing tests are not a substitute.

All project identifiers and data are omitted.
