# Presencia Soberana pilot

**Status:** protocol prepared; evaluation not started.  
**Progress:** 0/7 success criteria.  
**Repository:** Presencia Soberana backend, owned by its integration owner.  
**Vouch version:** pin the version used by the integration; do not upgrade merely
to make the pilot look better.

This is a real-world pilot, not a demonstration. The goal is to learn whether
Vouch is useful in a repository with existing debt, real workflows, and changes
that were not designed around Vouch.

## Non-negotiable rules

1. **Do not adapt Presencia Soberana to Vouch.** Do not restructure modules,
   rewrite tests, weaken checks, or change workflows just to make Vouch green.
   If Vouch needs the repository to change, that is a product finding.
2. **Do not invent claims.** Select invariants the owner already cares about,
   preferably ones with existing tests or authority sources.
3. **Do not cherry-pick friendly PRs.** The sample is normal work: trivial,
   ordinary, and problematic changes.
4. **Pre-register the sample and the criteria.** Do not move the success bar
   after seeing the results.
5. **Record negative results.** A gate that blocks a valid change is data. A
   claim that is never useful is data. A pilot that should stop is a valid
   outcome.
6. **Do not mix claims adoption with mutation evidence.** They have separate
   registries and decisions.

## Phases

### Phase 1 — Claim selection

Select 3–5 invariants that already matter to the repository. Do not add claims
to fill a catalog.

For each claim record:

- statement and owner;
- existing authority (test, ADR, contract, production invariant);
- check command;
- current behavior before Vouch;
- known limitations.

The first two claims in PR #216 are examples, not the full pilot catalog:
`PRIV-CEDULA-001` and `SUPLENCIAS-001`.

### Phase 2 — Baseline

Before evaluating Vouch on new PRs, record:

- current CI checks and approximate duration;
- existing tests that already protect each claim;
- known flaky or environment-dependent checks;
- current review expectations;
- the pre-Vouch behavior on a small sample of recent changes.

The baseline is about the repository, not about Vouch. See
[`baseline.md`](../../bench/claims-adoption/presencia-soberana/2026-12-07/baseline.md).

### Phase 3 — Integration

Integrate Vouch without unnecessary workflow changes. The bootstrap of
`.vouch/**` is a separate human-approved commit; it is not evidence that the
gate works.

Record installation friction, documentation gaps, and every manual
intervention. Do not fix the repository first.

### Phase 4 — Daily use

Observe at least 30 real changes after the baseline. Include:

- trivial changes;
- ordinary feature/bugfix PRs;
- changes near the claims;
- at least one change that the team expects Vouch to block;
- changes where Vouch is wrong or noisy.

The sample must include normal work, not only PRs that look suitable for Vouch.
Record each run in
[`runs.csv`](../../bench/claims-adoption/presencia-soberana/2026-12-07/runs.csv).

### Phase 5 — Evaluation

Evaluate technical efficacy separately from practical utility:

- **Technical efficacy:** did Vouch enforce the declared policy and produce
  correct evidence?
- **Practical utility:** did those policies represent problems the team cares
  about, and did the evidence improve a decision?

A technically correct gate can still be practically useless. Both results must
be reported.

## Metrics

| Metric                    | Definition                                                          |
| ------------------------- | ------------------------------------------------------------------- |
| Relevant defects detected | Real issues caught that the existing review/CI would plausibly miss |
| False positives           | Valid changes blocked or misclassified                              |
| False negatives           | Relevant regressions that passed                                    |
| Review time               | Time to interpret the evidence and decide                           |
| Maintenance time          | Time to update claims, checks, fixtures, and scopes                 |
| Manual interventions      | Count and description of operator fixes                             |
| Reuse                     | Whether the team keeps using Vouch after the first evaluation       |
| Setup cost                | Time to reach the first reproducible run                            |
| Noise                     | Findings that do not change a decision                              |

Report medians and ranges, not only totals. Mark estimates.

## Success criteria

| #   | Criterion                 | Evidence                                                  | Status |
| --- | ------------------------- | --------------------------------------------------------- | ------ |
| 1   | Reproducible installation | Another person installs and runs the documented path      | 0/1    |
| 2   | Relevant claims           | Claims map to real invariants owned by the repository     | 0/1    |
| 3   | Independent authority     | The agent cannot unilaterally change the deciding sources | 0/1    |
| 4   | Demonstrable detection    | At least one controlled regression is blocked             | 0/1    |
| 5   | No unjustified blocks     | Valid changes are not systematically blocked              | 0/1    |
| 6   | Sustainable cost          | Claim/check maintenance does not exceed the value         | 0/1    |
| 7   | Continued use             | Vouch remains enabled after the initial evaluation        | 0/1    |

Progress: **0/7**. Do not mark a criterion complete without a linked observation
in the registry.

## Decision

At the end, choose one:

- **Keep**: continue using Vouch, with the claims that proved useful.
- **Change**: keep a narrower Core scope, remove unhelpful features, or change
  the integration.
- **Stop**: the maintenance cost or noise exceeds the value.

A negative result is a successful experiment if it is recorded honestly.

## Anti-patterns

- Adding claims after seeing a PR, then calling it detection.
- Counting claims or gate passes as utility.
- Excluding noisy or failed runs from the sample.
- Modifying the repository's tests or scope so Vouch passes.
- Treating a mutation survivor as a defect without adjudication.
- Upgrading Vouch mid-pilot to hide friction.
- Letting the author of both projects grade the pilot as independent adoption.
