# Presencia Soberana pilot

**Status:** protocol prepared; integration path completed (#217); 20-claim backend portfolio merged (#218); baseline recorded; observation window open; six changes recorded (6/30); evaluation in progress.

**Progress:** 0/7 success criteria.

**Integration:** PR #217 (`78c40e9`); note `refs/notes/vouch` at `d1ba1af`,
verified. [Integration record](../../bench/claims-adoption/presencia-soberana/2026-12-07/integration.md).

**Portfolio merges:** backend #218 at `a890568`; frontend #136 at `46c9634`
(separate pilot). The 20-claim backend catalog is the one at `a890568`.

**Baseline:** [`baseline.md`](../../bench/claims-adoption/presencia-soberana/2026-12-07/baseline.md)
records the catalog, CI, thresholds, and the adjudication limitation. Observation
opened on 2026-12-07. The registry contains six merges after `a890568`:
**PS-223** (`e3fd8ab`), **PS-219** (`6ee34fe`), **PS-225** (`2954cd3`),
**PS-226** (`08cc674`), **PS-227** (`372e1a3`), and **PS-230** (`2018082`).
`runs.csv` has 6/30 rows; all are `author_adjudicated`.

Vouch is not run by the GitHub Actions test job. `refs/notes/vouch` now has notes
for #223, #219, and #227, but all three were produced with `base == commit`:
they are trivial self-checks, not post-merge evidence. #225, #226, and #230 have
no note. This is an integration limitation, not independent evidence.

**PS-223** (`e3fd8ab`, partial): self-reported local Vouch pass; the note is
trivial (`base == commit`) and does not evaluate the change.
**PS-219** (`6ee34fe`, eligible, trust-base): local Vouch run reports all 20
claims pass/calibrated; the PR gate is red only by the expected
`SCOPE_VIOLATION` on `.vouch/claims.yaml` and the legacy JSON. The PR body says
`CARGO-DERIVADOS-002` found the wipe/`deleteMany` path and the legacy count fell
from 14 to 13. The note is trivial. This is a **candidate detection**,
self-reported and not independent; it does not complete success criterion 4.
**PS-225** (`2954cd3`, partial): new Junta de Montevideo feature; self-reported
local Vouch pass; no note; the frozen portfolio only partially covers it.
**PS-226** (`08cc674`, partial): tools/roleCorrection change; self-reported
local Vouch pass; no note; TOOLS-PROD is the only clearly relevant claim.
**PS-227** (`372e1a3`, eligible): merge-photo/sitemap fix; the PR body reports
40 claims pass and a combined-run `BUDGET_EXCEEDED`; the note has 20 claims,
gate pass, and `base == commit`. The discrepancy is recorded, not resolved.
**PS-230** (`2018082`, partial): tools/roleCorrection change; self-reported
local Vouch pass; no note; TOOLS-PROD is the only clearly relevant claim.

### Integration checklist for the next merge

The integration owner/Claude owns these steps; Vouch does not modify the
Presencia repository.

1. Decide whether to upgrade the pilot from `0.11.2`. `0.12.2` is published;
   `0.12.3` is tagged but its npm publication is pending. Record the upgrade as
   maintenance, not as a pilot result; the existing 20-claim `.vouch` validates
   with both. The upgrade is still an integration change.
2. Run the post-merge evidence on `main` after the merge:
   ```bash
   vouch run --post-merge
   vouch gate --post-merge
   vouch review --out .vouch/REVIEW.md
   vouch attest --post-merge
   git push origin refs/notes/vouch
   ```
   `--post-merge` uses `HEAD^1`, so it does not need `--allow-trivial-base`.
   It is correct for a merge or squash integration. If the integration is a
   fast-forward or multi-commit rebase, use the explicit pre-merge main tip:
   `vouch run --base <pre-merge-main> --expect-base <pre-merge-main>` and the
   same expected base for gate/attest.
3. If the repository keeps Vouch out of GitHub Actions, record the local
   `tools/ci.sh` result and say so in `runs.csv`. A row without a
   `refs/notes/vouch` note remains self-reported, not independent evidence.
4. Add the note hash/commit to the row and verify it with
   `vouch verify --notes-ref refs/notes/vouch --commit <merge>`.
5. Do not mark a success criterion complete until an independent reviewer and a
   verified note exist.

**Portfolio amendments:** [Amendment 1](../../bench/claims-adoption/presencia-soberana/2026-12-07/protocol-amendment-1.md)
freezes the 20 backend claims before the baseline; [Amendment 2](../../bench/claims-adoption/presencia-soberana/2026-12-07/protocol-amendment-2.md)
revises the text of `TOOLS-PROD` and `CARGO-DERIVADOS-002` during merge review.
The frontend remains a separate pilot.

**Repository:** Presencia Soberana backend, owned by its integration owner.

**Vouch version:** pin the version used by the integration; do not upgrade merely
to make the pilot look better. The claim-bootstrap runs use `0.11.2`; patch
upgrades that fix adoption blockers are recorded as maintenance, not as
evaluation results. `v0.12.2` is published; `v0.12.3` is tagged but its npm
publication is pending. The pilot remains pinned to `0.11.2` until the
integration owner explicitly upgrades and records the change as maintenance.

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
7. **Adjudicate blind.** The reference result is recorded before the reviewer
   sees Vouch's result. Do not measure Vouch against its own oracle.

## Phases

### Phase 1 — Claim selection

Select 3–5 invariants that already matter to the repository. Do not add claims
to fill a catalog.

> **Amended 2026-12-07 (before the baseline).** The operative backend portfolio
> is the 20 claims implemented in #218, not 3–5. This is a pre-window amendment:
> no pilot row existed when it was approved. The 3–5 target remains the original
> design rationale and the first four claims remain a named subgroup. The
> frontend 4-claim set is a separate pilot. Amendment 2 then revised the text of
> `TOOLS-PROD` and `CARGO-DERIVADOS-002` during merge review, still before the
> baseline. See
> [Amendment 1](../../bench/claims-adoption/presencia-soberana/2026-12-07/protocol-amendment-1.md),
> [Amendment 2](../../bench/claims-adoption/presencia-soberana/2026-12-07/protocol-amendment-2.md),
> and the [portfolio](../../bench/claims-adoption/presencia-soberana/2026-12-07/claim-portfolio.md).
> The 0/7 criteria and the blind adjudication are unchanged.

For each claim record:

- statement and owner;
- existing authority (test, ADR, contract, production invariant);
- check command;
- current behavior before Vouch;
- known limitations;
- **why this invariant was selected**;
- **which important invariants were left out, and why**.

The rationale matters because any claim portfolio can tilt the result. The pilot
must show what it chose not to measure, not only what it measured.

The first two claims in PR #216 are the oldest part of the frozen portfolio, not
the full catalog:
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
The 30 changes are normal repository work, not changes authored to fill the
sample. If fewer real changes occur, record the smaller sample and report it as
incomplete; do not fabricate rows.
Thirty changes is a project-specific evaluation sample, not a statistically
representative sample of all repositories.

Do not remove a change because it is outside the claims. Record
`eligibility: not_eligible` or `partial` and keep it in the registry. Coverage
gaps are part of the product result.

Record each run in
[`runs.csv`](../../bench/claims-adoption/presencia-soberana/2026-12-07/runs.csv).

## Three results per change

Record three independent dimensions:

| Dimension            | Question                                                              |
| -------------------- | --------------------------------------------------------------------- |
| **Eligibility**      | Was the change inside the scope of the selected claims?               |
| **Vouch result**     | What did Vouch decide, and with what evidence?                        |
| **Reference result** | What did an independent review decide, without seeing Vouch's result? |

A Vouch pass does not mean the change is correct. The reference result is how
false negatives become visible.

## Independent adjudication protocol

This protocol is frozen before the observation window and must not be changed
retroactively.

1. Select changes and record eligibility without considering Vouch's verdict.
2. A reviewer evaluates each eligible change **before seeing the Vouch result**.
3. The reviewer records whether a selected invariant is violated, the evidence,
   and a confidence level (`high`, `medium`, `low`).
4. Compare the reviewer result with Vouch's result after both are recorded.
5. Investigate every disagreement. Classify it as `false_positive`,
   `false_negative`, `both_agree`, `disputed`, or `not_applicable`.
6. Do not modify the criteria, claim definitions, or earlier rows after a
   disagreement is found. Add a note and resolve it separately.

The adjudicator must not be the author of the claim, the check, or Vouch. If no
independent reviewer is available, record the adjudication as
`author_adjudicated` and do not count it as independent evidence.

A reviewer sheet is in
[`adjudication-sheet.md`](../../bench/claims-adoption/presencia-soberana/2026-12-07/adjudication-sheet.md).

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
| Eligibility               | Eligible, partial, or not eligible for the selected claims          |
| Reference result          | Independent reviewer's violation/evidence/confidence                |
| Adjudication              | Agreement, false positive, false negative, disputed, or unavailable |
| Diagnosis time            | Time to understand a Vouch error or unexpected result               |
| Developer dependency      | Whether routine operation needs the Vouch author                    |
| Author intervention time  | Minutes the author spends interpreting, repairing, or translating   |

Report medians and ranges, not only totals. Mark estimates.

## The translator test

The pilot must show that an operator can use Vouch without the Vouch author
acting as a permanent translator between the two systems.

Record `developer_dependency` for every change:

- `none`: the operator interprets and acts without the author;
- `author_interpretation`: the author explains a result or claim;
- `author_repair`: the author fixes Vouch, a claim, or a check;
- `author_setup`: the author had to perform routine setup.

An occasional author repair during onboarding is expected. Routine dependence on
the author is an adoption failure even if the gate is technically correct. It is
also evidence for the product decision, not a reason to change the criteria
mid-pilot.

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

## Product questions

The pilot must answer four questions, not just show that the gate works:

1. **Differential detection:** did Vouch catch a relevant problem that the
   existing CI, tests, and human review did not?
2. **Adoption cost:** how many minutes of setup, claim maintenance, diagnosis,
   and false-block handling did it add?
3. **Transferability:** can a second operator use it without the Vouch author as
   a permanent translator?
4. **Retention:** does the team keep it enabled voluntarily after the sample?

A technically correct gate that answers none of these is not a product result.

## Decision

At the end, choose one:

- **Keep**: differential detection exists, the cost is within the thresholds, and
  a second operator can use it.
- **Simplify**: it detects something, but claims/maintenance cost too much; keep
  a narrower Core.
- **Specialize**: it only helps high-risk changes such as migrations,
  authentication, or data integrity; narrow the target.
- **Stop**: no differential value after a sufficient sample, or the cost/noise
  exceeds the value.

A negative result is a successful experiment if it is recorded honestly.

### Pre-registered decision table

| Result after the sample                                                | Decision                   |
| ---------------------------------------------------------------------- | -------------------------- |
| Detects relevant problems others miss, cost within thresholds          | Keep                       |
| Detects problems, but claim setup/maintenance exceeds the thresholds   | Simplify                   |
| Only helps high-risk changes, not ordinary PRs                         | Specialize                 |
| Reproduces what CI and review already provide                          | Reposition or reduce scope |
| No differential value after a sufficient sample, or cost/noise is high | Consider stopping          |

Thirty changes with no differential detection do not prove that Vouch is
worthless, but they are enough to stop the current hypothesis without new
evidence. Do not add features to rescue the sample.

### Counterfactual

The question the pilot must answer concretely:

> If Vouch disappeared tomorrow, what capability would this repository lose that
> GitHub Actions, tests, CODEOWNERS, and human review could not reasonably
> replace?

The candidate answer is not "more tests" or "a gate." It is the claim-level
binding of a guarantee to its deciding test/check/fixture/source hashes, the
claim/check diff, the gate-bound note, and the authorized approval subject. Those
are the things a custom script plus CODEOWNERS would have to rebuild and keep
consistent. If that replacement is small and reliable, Vouch has no product; if it
is costly, fragile, or unauditable, that is the product thesis to test.

## Anti-patterns

- Adding claims after seeing a PR, then calling it detection.
- Counting claims or gate passes as utility.
- Excluding noisy or failed runs from the sample.
- Modifying the repository's tests or scope so Vouch passes.
- Treating a mutation survivor as a defect without adjudication.
- Upgrading Vouch mid-pilot to hide friction.
- Letting the author of both projects grade the pilot as independent adoption.
