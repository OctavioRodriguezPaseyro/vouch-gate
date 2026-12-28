# Roadmap

## Current status — 2026-12-09

- **v0.14.0 is published** on npm and GitHub with provenance.
- **Current focus: the external pilot.** The 0.13.x line contains security and audit maintenance; it is not pilot evidence. The pilot remains at 6/30, with 0/7 criteria complete. Protocol: see the pilot docs.
- **Product tiers:** [`product-tiers.md`](product-tiers.md) separates Core, Assurance, and Research. Core must be useful without the other two.
- **Release consistency is automated:** `npm run release:check` runs in CI, and tag pushes run the release-identity check. See [`release-consistency.md`](release-consistency.md).
- **Roadmap audit:** [`roadmap-audit.md`](roadmap-audit.md) separates shipped work, open debt, and deferred scope. Unchecked boxes are not automatically release blockers.
- **Zero runtime dependencies**: `vouch-gate` declares no `dependencies`; a clean install contains only the package itself.
- **7 active claims** in `.vouch/**`: 3 meta-claims plus `CLAIM-CHANGE-CONTROL`, `RELEASE-IDENTITY`, `CHECK-ERRORS`, and `REPRODUCIBILITY`.
- **Claim approvals are released but off by default:** `require.claim_approval` and signed `vouch-approval/*` tags are in `v0.12.0` and later.
- **Bundle signing is opt-in:** detached Ed25519 signatures (`vouch sign`, `vouch verify --signature`, `vouch gate --require-signature`) are in `0.13.0`; unsigned bundles remain hash-only. See [`signing.md`](signing.md).
- **`require_label` was retired**: the CLI rejects it explicitly. Claim approval now uses signed `vouch-approval/*` tags behind `require.claim_approval`; the `NO-SELF-APPROVAL` check is still pending activation.
- **Self-hosting evidence is archived**: 7/7 claims pass, gate and review pass, bundle verified.
- **Shadow mode is documented but not active**: `docs/shadow-mode/PROTOCOL.md`; activation requires owner authorization and a real PR stream.
- **RFC 0002 P0 is merged**: typed `sources[]`, deterministic claim graph, read-only `claims doctor`, and `claims graph`.
- **Release identity scope is fixed**: the CLI hash is checked at the release commit; feature branches after the tag are allowed. This trust-base change was owner-approved.
- **No `scope.allow` change** was made to enable this work.

## v0.1 — local MVP (done)

- [x] Claim catalog, per-PR change selection, policy.
- [x] `init`, `validate`, `run`, `gate`, `review`, `verify`.
- [x] Command checks with `VOUCH_*` protocol.
- [x] Canonical bundle, SHA-256, commit/base binding, artifact hashes.
- [x] Calibration (good/bad fixtures).
- [x] Scope, diff budget, blockers, freshness, human ownership.
- [x] Claim diff: removal, downgrade, statement change, blocker check change.
- [x] Generated `REVIEW.md`.
- [x] GitHub Action wrapper and PR comment.
- [x] Published npm package with provenance (`vouch-gate@0.14.0`).

## v0.2 — compiled claims and CI (shipped)

- [x] `vouch claims import` / `claims check`: Markdown tables, ADR blocks, test annotations.
- [x] Source hashes and `STALE_CLAIM_SOURCE` gating.
- [x] Lean example and measured compiled-pack comparison.
- [x] Red-team suite: 17/17 attacks blocked, including a rehashed signed bundle, a rewritten required high-severity check, an extensionless `node` check, a nested `sh -c` check, a dynamic shell variable, shell globbing, brace expansion, and compound shell commands that hide the check file; one documented hash-only gap closed by `--require-signature`.
- [x] Multiple calibration cases; every bad case must fail.
- [x] Expected failure reason per calibration case (`expect.code`).
- [x] Input mutation testing, reported per defect class.
- [x] Waivers with approver, reason, expiry, audit trail, bundle/review display, and fail-closed gate enforcement.
- [x] GitHub Action with PR comment and artifact upload.
      Deferred from this milestone: dogfooding, Sigstore, in-toto, adapters, and flaky handling. Waivers are now implemented and no longer deferred. See [`roadmap-audit.md`](roadmap-audit.md).

## v0.3 — claim graph P0 (shipped) and maintenance (deferred)

Accepted in RFC 0002. The P0 graph shipped; P1/P2 maintenance and shadow mode are deferred until adoption evidence shows they are the dominant cost.

- [x] P0.1 typed `sources[]` and backward-compatible normalization.
- [x] P0.2 deterministic derived claim graph.
- [x] P0.3 read-only `vouch claims doctor` for source, calibration, lifecycle, and approval.
- [x] P0.4 `vouch claims graph` inspection.
- [x] Baseline comparison via `vouch compare`: classify new, changed, fixed, and pre-existing failures across two bundles.
- [ ] P1 `vouch claims discover`: ADR/test candidates with declared, suggested, and gap status.
- [ ] P1 `vouch claim create`: drafts from discovered artifacts, never auto-approved.
- [ ] P2 assisted maintenance: source drift, renames, superseded decisions.
- [ ] `vouch doctor` for repository-wide health.
- [ ] Shadow-mode observation on real PRs, with friction and false-positive metrics.

These are deferred, not current release blockers. See [`roadmap-audit.md`](roadmap-audit.md).

## v0.5 — zero runtime dependencies (done)

- [x] Replaced the deprecated `tsup` build with `tsc`.
- [x] Removed `picocolors`, `picomatch`, `commander`, `zod`, and `yaml` from the runtime.
- [x] Clean install contains only `vouch-gate`.
- [x] npm and GitHub release with provenance.

## v0.6 — adoption and maintenance (done)

- [x] Fail-closed waivers with approver, reason, expiry, bundle hash, and review display.
- [x] Gate exit codes `3` (check error) and `4` (stale evidence).
- [x] `vouch gate --allow-dirty` for local review only.
- [x] `limits.exclude` for the diff budget without weakening scope.
- [x] `VOUCH_CHANGED_FILES` for changed-file-scoped checks.
- [x] `vouch claims rehash --claim <id>` with dry-run diff and explicit `--write`.
- [x] Trust-base bootstrap documentation and gate messages.
- [x] npm and GitHub release with provenance (`v0.6.0`).

## v0.7 — separate test budget (done)

- [x] `limits.tests.include` with its own `max_files` and `max_changed_lines`.
- [x] Test files stay in scope and visible in the review; they are not excluded.
- [x] `budget.tests` and `TEST_BUDGET_EXCEEDED` separate test pressure from code.
- [x] Release manifest records `dist_sha256` and `tarball_sha256`.
- [x] npm and GitHub release with provenance (`v0.7.0`).

## v0.8 — test-backed calibration (done)

- [x] Optional `calibration.good`: the normal run is the baseline for test-backed claims.
- [x] `calibration.cases[].mutant` with `revert`/`paths` and trusted `.vouch/mutants/*.patch`.
- [x] Mutant checks run in a temporary worktree; the main worktree is untouched.
- [x] `VOUCH_MODE=calibration_mutant`, `VOUCH_MUTANT`, and `mutant_hash` evidence.
- [x] `STALE_MUTANT` when a patch changes after `vouch run`.
- [x] npm and GitHub release with provenance (`v0.8.0`).

## v0.9 — mutant resilience and test precision (done)

- [x] Three-way mutant application with pre-fix conflict resolution.
- [x] `MUTANT_STALE` / `MUTANT_INVALID` calibration-case codes shown by the gate.
- [x] `vouch mutants refresh` proposes a current-context patch.
- [x] `expect.failing` exact matching and check-result `failing` names.
- [x] `vouch test --runner jest` with `--min-tests`; safe `claims import` Jest wrapper.
- [x] `vouch init` writes `.prettierignore` or warns.
- [x] npm and GitHub release with provenance (`v0.9.0`).

## v0.10 — calibration precision and environment (done)

- [x] Clean three-way mutant merges no longer report `MUTANT_STALE`.
- [x] `expect.allow_extra` tolerates unrelated extra failures.
- [x] Jest `fullName` spaces and `>` separators normalize for matching.
- [x] Claim-level `env` with `${NAME}` and `${NAME:-default}` expansion, plus `vouch test --env`.
- [x] npm and GitHub release with provenance (`v0.10.0`, `v0.10.1`).

## v0.11 — parallel tasks, git notes, and explicit retries (done)

- [x] Per-task change files under `.vouch/changes/` with `--task`/branch selection, `change_file`, and `TASK_FILE_MISSING_AT_BASE`.
- [x] `vouch attest` and `vouch verify --notes-ref` for local CI and deploy without GitHub Actions.
- [x] Explicit N-of-M retries with per-attempt evidence, `flaky`, and `CHECK_FLAKY`.
- [x] Gate-bound attestation: `attest` requires a passing gate, notes carry the gate, and `verify --notes-ref` works without local config.
- [x] npm and GitHub release with provenance (`v0.11.0`, `v0.11.1`, `v0.11.2`, `v0.12.2`, `v0.12.3`, `v0.13.0`, `v0.13.1`, `v0.13.2`, `v0.13.3`, `v0.13.4`, `v0.13.5`, `v0.13.6`, `v0.13.7`, `v0.14.0`).

## Open debt

These are the only items that currently block a claim of “done” for the shipped line. Details and triggers: [`roadmap-audit.md`](roadmap-audit.md).

- **Product focus:** the external pilot is the next evaluation. Do not schedule a feature release without an adoption or assurance trigger; the 0.13.x line was security and audit maintenance.
- **Independent adoption evidence:** owner/developer runs are not independent adoption. The pilot is at 0/7 criteria (6/30 observed rows) and does not yet count as independent evidence.
- **Roadmap/version truth:** v0.4 is not shipped; do not relabel it without explicit re-approval.
- **Publication checks:** version/doc consistency is automated; npm provenance, published tarball hashes, GitHub release, and a clean consumer install remain explicit post-publish checks.
- **Vitest in `vouch test`:** `vouch test` runs Jest only. The pilot frontend uses a custom `.vouch/checks/vitest-test.mjs`, and the owner confirmed it is sufficient for that pilot; `vouch test --runner vitest` is not implemented. It is not a merge blocker; revisit after the pilot rather than adding it during the freeze.

## Experiments

- [x] Mutation-testing voucher prototype on `vouch compare`: 6 survivors found, including 2 real test gaps; after fixes, 86/86 mutants killed in under two minutes. See [`mutation-testing.md`](mutation-testing.md).
- [x] Broader six-file benchmark: 615 mutants; behavioral tests lifted `canonical` to 100% and `bundle` to 97.4%. Per-test coverage reduced runtime from ~15 minutes to 147 seconds and surfaced 15 no-coverage mutants in `args`.
- [x] Diff-scoped adapter prototype: added-line ranges, per-test coverage, no-coverage/timeout categories, baseline fingerprints, and fingerprint adjudication. Validated on four real diffs.
- [x] External pilot on `unjs/ufo` PR #335: found a missing query-string test in a security fix; local test killed the survivor (4/5 → 5/5). No upstream changes.
- [x] Dogfooded the real adapter on `compare.ts` (86/86) and `importer.ts` (2/2); Vouch consumed anchored evidence and passed; repeat was semantically comparable; tamper and stale reports were rejected.
- [x] Second external pilot on `unjs/consola` PR #471: 37 mutants, 15 killed, 18 survived, 2 no coverage, 2 timeouts; A/B agreed 17/18; Vouch rejected the incomplete run; 5/5 integrity attacks rejected; adapter fingerprint ambiguity found.
- [x] Mutation fingerprint v2 with full range and subject identity, a separate line-shift match key, fail-closed duplicate detection, and a per-survivor Markdown review.
- [x] Third external pilot on `antfu/utils` PR #57 (different organization): 18 mutants, 13 killed, 1 equivalent survivor, 4 timeouts; `mutation_policy_result` pass while `execution_completeness` incomplete and the gate failed; 5/5 integrity attacks rejected. The four timeouts were analyzed as mutation-induced non-termination.
- [x] Five-case cross-pilot human calibration packet prepared with hidden AI labels and hash-before-unblinding comparison.
- [x] Owner review recorded (retrospective, unblinded, based on summaries, not independent): 4/5 descriptive agreement; Consola `id 7` remains unresolved. Independent human review was not performed; external review remains optional and must not block adoption.
- [x] First measured subsequent-use run: `antfu/utils#56`, 8/8 killed, 23s adapter, gate pass, observed machine path about 0.5 minutes, estimated total about 2 minutes including review. Marked `developer_baseline`, operator `author`, `self_served`; the 8/8 happy path did not exercise difficult review.
- [ ] Independent adoption measurement on a different Vitest repository with an external operator; keep the runner unchanged and record `operator_relationship`, `assistance_level`, the pre-registered `adoption_verdict`, and `developer_intervention_minutes` in `bench/code-mutation/adoption/2026-12-06/runs.csv`. Only `external_user` can count as independent; `developer_assisted` is external use, not independent onboarding.
- [x] Claims-adoption protocol prepared separately from mutation evidence: claim selection, baseline classification, bootstrap stages, and adoption verdicts.
- [ ] First claims adoption in a foreign repository, owned by its integration owner; do not mix the claims registry with mutation-evidence runs.
- [x] Automatic test selection with Vitest per-test coverage, compared with a manual reference on `compare`, `bundle`, and `args`.
- [ ] Evaluate test selection on a larger reference set with coverage-derived expectations.
- [x] Frozen holdout set at `f2a0c85` on untuned files: 504 mutants, 122 unresolved survivors, 52 no coverage, 1 timeout. No test or adapter tuning after the freeze.
- [x] Adjudicated a 24-case stratified holdout sample: 2 equivalent, 21 non-equivalent, 0 out-of-scope, 1 indeterminate. Not extrapolated.
- [x] Blind human-review packet, immutable runner outcome, optional detection relevance, and hash-before-unblinding protocol prepared.
- [x] Separate no-coverage/timeout analysis prepared.
- [x] Two blind AI reviewers (contract-first and reproduction-first) completed: 23/24 agreement; one diagnostic-ordering disagreement.
- [x] Five-case human audit packet prepared (the disagreement plus four deterministic agreements).
- [ ] Collect independent human audit responses and resolve disagreements without erasing prior classifications.
- [ ] Review the `verified_by` / `exercised_by` / mutation-evidence boundary before any claim-graph or trust-base change.
- [ ] Attach mutation evidence to a claim and its backing tests in the claim graph.

## Future / not scheduled — data and reports

Formerly called v0.4. It is not part of the shipped version sequence and is not a commitment. Revisit only with a concrete integration or user demand.

- [ ] Reconciliation adapter with tolerances and expected-delta declarations.
- [ ] Playwright screenshot evidence and visual diff.
- [ ] Report claim extraction: sentence/claim → evidence assertion.
- [ ] dbt manifest integration.
- [ ] OpenLineage/ODCS export notes.

## v1.0 — stable schema

Criteria:

- Two repositories, 25 dogfooded PRs.
- At least three external users or contributors.
- Schema v1 frozen; migration policy documented.
- No open P0 security issues.
- Reviewer time reduced by at least 30% with no increase in escaped defects.
- Claim maintenance cost measured and acceptable.

## Explicit non-goals

- A general theorem prover.
- An LLM judge in the merge path.
- A hosted SaaS dashboard.
- Compliance certification.
- Replacing tests, code review, or human judgment.
- Sandboxing untrusted code in the core (container adapters may come later).

## How to help

- Dogfood Vouch on a real repository and publish the numbers.
- Write an adapter for a check engine you use.
- Improve the claim-writing guide with a domain example.
- Attack the gate: find a way an agent can weaken or bypass a claim. Open an issue with a reproduction.
- Contribute to the claim graph and maintenance work described in [RFC 0002](../rfcs/0002-claim-graph-and-maintenance.md).
