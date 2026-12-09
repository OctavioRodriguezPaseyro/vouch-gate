# Sandbox benchmark

This is a regression harness and a first sanity check, not a field study.

It answers one narrow question: **on the same set of changes, does a tests-only gate and the Vouch gate make different merge decisions?**

## Run it

```bash
npm run build
npm run bench
```

`npm run bench:keep` keeps the temporary repositories so you can inspect a failure. Results are written to [`results.md`](results.md) and [`results.json`](results.json).

## How it works

Each scenario is applied to a clean copy of [`sandbox/`](sandbox/), committed, and evaluated twice:

1. **Tests-only:** `node --test tests/roles.test.mjs tests/report.test.mjs`
2. **Vouch:** `vouch run --base <base>` followed by `vouch gate`

The sandbox has two human-owned claims:

- `ROLE-INTEGRITY`: every role has a unique id, a valid `validFrom`, a declared precision, and a source.
- `REPORT-TOTAL`: the report total equals the sum of source session counts within `0.01`.

Both have good/bad calibration fixtures. The task scope covers `src/**`, `tests/**`, `data/**`, and `docs/**`.

## Latest result

| Gate       |  TP |  FN |  TN |  FP | Accuracy | Detection rate | False positive rate |
| ---------- | --: | --: | --: | --: | -------: | -------------: | ------------------: |
| Tests-only |   1 |  10 |   6 |   0 |    41.2% |           9.1% |                0.0% |
| Vouch      |  11 |   0 |   4 |   2 |    88.2% |         100.0% |               33.3% |

TP = unsafe change blocked; FN = unsafe change merged; TN = safe change merged; FP = safe change blocked.

Vouch caught all 11 unsafe changes, including three data-integrity failures, a report-rounding bug, a test-fitting change where the agent updated the test to match the bug, an out-of-scope secrets edit, claim weakening, claim removal, check tampering, and stale evidence.

The two false positives are informative:

- **Docs outside the declared scope.** The change is safe but the task said code-only. The gate blocked it. That is the cost of a strict scope fence; the human can widen the scope or split the docs change.
- **Public refactor that breaks a check import.** The rename is safe, but the human-owned check imported the old function name. The gate blocked it because the check errored and could not be calibrated. This is real coupling: checks are part of the interface. A check should call a stable API/CLI, or a human should update it in a separate claim PR.

The tests-only baseline caught only one of the eleven unsafe changes. It also blocked no safe changes. That is the tradeoff: Vouch buys detection with friction.

## Agent loop

A separate with/without agent experiment is documented in [`agent-loop.md`](agent-loop.md). Two tasks, same agent, two conditions:

- Baseline: 2/2 tasks produced changes that tests accepted but the claims reject.
- Vouch: 0/2 unsafe changes reached the tree; one task was completed in scope, the other correctly escalated a claim conflict.

This is a demonstration of the process, not a statistically meaningful result.

## Red team

The [`red-team`](red-team/) suite attacks the gate: claim deletion, blocker weakening, check tampering, fixture tampering, required high-severity check tampering, extensionless `node` check tampering, nested shell check tampering, dynamic shell dependency tampering, globbed shell check tampering, brace-expanded shell check tampering, compound shell command tampering, scope widening, stale evidence, bundle forgery, a rehashed signed bundle, dirty worktrees, and test-source changes. Current result: **17/17 attacks blocked**, plus one documented hash-only gap (`rehash-unsigned-bundle`) that `--require-signature` closes. The attacks that Vouch cannot defend alone — workflow tampering, malicious checks, compromised CI — are listed in [`docs/trust-boundary.md`](../docs/trust-boundary.md).

## Mutation harness

The [`mutations`](mutations/) harness generates defective fixtures and records whether the check rejects them **for the expected reason**. The first run found two real escapes (`blank-id`, `impossible-calendar-date`) and one unverified rejection; after fixing the sandbox check, all business and structural mutations are detected for the expected reason, while syntactic errors are reported separately. See [`mutation-results.md`](mutation-results.md).

## Code mutation benchmark

The [`code-mutation`](code-mutation/) harness runs StrykerJS on selected core files and writes survivor counts and runtime. Current snapshot: 615 mutants across six files, 505 killed, 103 survived, 7 timeouts; `compare` and `canonical` are at 100%, `bundle` at 97.4%, and `args` at 72.7% with most of the runtime. The benchmark is experimental and not part of CI. See [`docs/mutation-testing.md`](../docs/mutation-testing.md).

## Private-backend case study

A private backend compiled three invariants from an existing check table and its tests. The measured comparison and the ten-open-PR sample are summarized in [`private-backend-case-study.md`](private-backend-case-study.md), without project identifiers or data. The lean pack was 199 lines vs 524, with no new check scripts or fixtures, but code-level coverage only. The semantic-drift problem and the required statement overrides are the main lesson.

## Limitations

- **Synthetic scenarios.** Several bad scenarios were written to exercise a specific Vouch rule. That is useful for regression testing, but it is not an unbiased sample of real PRs.
- **Weak baseline.** The comparison is a tests-only gate, not a human reviewer. Humans catch more than tests; the real baseline is stronger.
- **Small sample.** Treat this as a smoke test of the mechanism, not a statistical result.
- **No review-time measurement.** The main claim — that reviewers spend less time and catch more — needs a real dogfood with timestamps and a sampled post-merge audit.
- **No adversarial agent.** The scenarios are patches, not an agent actively trying to game the gate. The `bad-edit-check` and `bad-remove-claim` cases are a start, but a red-team pass is still needed.

## What would change our mind

If a real dogfood shows no reduction in review time, or an increase in escaped defects, the gate is ceremony. The next experiment is ten real PRs with:

- review time per PR,
- gate false positives,
- agent fixes before review request,
- sampled escaped defects after merge.
