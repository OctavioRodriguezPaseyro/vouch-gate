# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Verifiable claim approvals: signed `vouch-approval/*` tags bind a claim, the approval-relevant policy, a stable repository identity, and check/fixture/source bytes to an approver and commit. `require.claim_approval` supports `off`, `blockers`, or `all`; the gate reports `CLAIM_NOT_APPROVED` and `CLAIM_APPROVAL_STALE`. `owner` remains responsibility, not authority. The default git verifier requires the signer fingerprint in `approvals.allowed_signers`; local signing requires an interactive confirmation. A custom `approvals.verify_command` can delegate authentication to a protected workflow or attestation service.
- `approvals.subject_paths` pins lockfiles or configuration that affect a check. An opaque check without declared sources is an incomplete subject and cannot be approved.
- `vouch claims approve --claim <id>` creates the approval tag for the clean HEAD subject.

### Fixed

- A check result file containing `{}` or an object without `status` is `CHECK_RESULT_INVALID`; JSON on `stdout` without a status is also an error instead of falling back to the exit code.
- Renames no longer evade scope or the line budget: diffs use `--no-renames`, so both the old and new paths count.
- A check result JSON printed after log output is now parsed; malformed JSON or an invalid status is an error instead of falling back to the exit code.
- `vouch run` checks the worktree again after the checks, so a check that writes into the repository produces `worktree_dirty: true` and the gate fails.
- The gate rejects invalid, reversed, or future bundle timestamps with `INVALID_TIMESTAMP` instead of skipping the age limit.
- A directory used as a claim source reports `CLAIM_SOURCE_NOT_FILE` instead of an `EISDIR` stack trace.
- `vouch gate` can require the expected PR base with `--expect-base`; a bundle whose base equals its commit is `TRIVIAL_BASE` unless `--allow-trivial-base` is used for local self-validation. `vouch attest` refuses a trivial base.
- The gate requires a result for every claim selected by the task file (`MISSING_SELECTED_CLAIM`), rejects bundle claims that do not match the current catalog, and blocks failing `always_run` claims regardless of required severities (`REGRESSION_FAILED`).
- The gate compares the bundle budget against the current `policy.limits` and reports `POLICY_MISMATCH` instead of trusting the bundle's recorded maxima.
- `policy.claim_changes.require_label` is rejected by every command that loads the policy, not only `vouch validate`.
- Approval subject hashing no longer crashes when a declared source or `subject_paths` entry is a directory; the subject is marked incomplete instead.
- A missing or incomplete approval now includes the reason in the gate's `CLAIM_NOT_APPROVED` message.
- `vouch init` now suggests `vouch gate --allow-trivial-base` for the first single-commit self-check, and the generated workflow passes the PR base to both `run` and `gate`.
- `vouch verify` accepts `--expect-base` for local bundles and git-notes attestations, so a bundle from the wrong ancestor no longer verifies silently.
- The GitHub Action passes its `base` input to `vouch gate --expect-base`; the trust-base approval and bootstrap docs use the expected-base flag.

### Changed

- `vouch init` now tells the user to commit the scaffold before `vouch run`, points to `vouch gate --allow-dirty --allow-trivial-base` for local review, and reminds them to protect `.vouch/**` with CODEOWNERS.

## [0.11.2] - 2026-12-07

### Fixed

- `vouch claims rehash --write` now updates only the matching source `hash:` lines, preserving comments, quoting, and formatting.
- The internal YAML parser accepts flow sequences and mappings on the line after a key, including Prettier's trailing commas.
- `vouch test --help` advertises only Jest, matching the implemented runner.
- Mutant calibration copies the working-tree `.vouch/` trust base into the temporary worktree, so an uncommitted new check no longer fails with a misleading module error.
- The trust base (`.vouch/**` or the configured Vouch directory) is excluded from the diff budget; it still counts for scope, so bootstrap PRs fail `SCOPE_VIOLATION` without also failing `BUDGET_EXCEEDED`.

### Documentation

- Recorded the Presencia Soberana integration merge `78c40e9` (PR #217): two calibrated claims, gate pass, real note `d1ba1af`, and successful `verify --notes-ref`. It remains integration context, not pilot detection evidence; the scorecard is still 0/7.
- Added the backend claim-candidate assessment and draft first-wave designs. The pilot freezes only the existing two plus `GENERO-001` and `DUP-EVIDENCIA-001A`; the rest remain backlog, and static scanners require separate fixture calibration.

## [0.11.1] - 2026-12-07

### Fixed

- `vouch attest` now requires `.vouch/gate.json` to be a pass for the same `bundle_id`, and records both the bundle and gate in the note.
- `vouch verify --notes-ref` validates the attested gate result and no longer loads `.vouch/claims.yaml` or `policy.yaml`, so deploy hosts can verify before pulling config.
- Legacy 0.11.0 notes without a gate result are rejected; reattest with 0.11.1 or later.

### Documentation

- Added the Core / Assurance / Research product tiers and a Core-only adoption path.
- Pre-registered the Presencia Soberana pilot protocol, baseline, run registry, and 0/7 scorecard.
- Added blind independent adjudication, eligibility/reference-result dimensions, claim-selection rationale, excluded invariants, diagnosis time, and developer-dependency measurement; non-eligible changes remain in the sample.
- Added `npm run release:check` and a tag-push release-identity workflow; README, changelog, version, Action, CLI, and install docs now have an automated consistency check.
- Declared a feature freeze until the Presencia pilot produces evidence; only adoption blockers are in scope.

## [0.11.0] - 2026-12-07

### Added

- Per-task change files under `.vouch/changes/<task>.yaml`, selected by `--task`, branch name, or a single file. The bundle records `change_file`; the gate rejects `TASK_FILE_MISSING_AT_BASE` and ambiguous selection. See `docs/tasks.md`.
- `vouch attest` records a passing bundle in git notes; `vouch verify --notes-ref` verifies note integrity, commit binding, and the local bundle when present. This path needs no GitHub Actions.
- Explicit N-of-M check retries: `retry: { attempts, required_passes, on }`. Every attempt is recorded; mixed results that meet the policy pass with `flaky: true` and a `CHECK_FLAKY` warning, while mixed results that do not are `CHECK_FLAKY` errors.

## [0.10.1] - 2026-12-07

### Added

- Claim-level `env` supports `${NAME:-default}` for a fallback when the parent variable is missing or empty.

## [0.10.0] - 2026-12-07

### Added

- `expect.allow_extra`: require the listed failing tests while tolerating unrelated extra failures. The default remains exact.
- Claim-level `env` with `${NAME}` expansion from the parent process, and repeatable `vouch test --env KEY=VALUE`.
- `expect.failing` accepts Jest `fullName` spaces and `>` separators interchangeably.

### Fixed

- A clean three-way mutant merge no longer reports `MUTANT_STALE` when there are no conflict markers.

## [0.9.0] - 2026-12-07

### Added

- `expect.failing` and the check-result `failing` array: test-backed calibration can require the exact set of failing test names.
- `vouch test --runner jest`: runs Jest with a JSON report, enforces `--min-tests`, and emits `failing` names. `claims import --runner jest` now generates this wrapper instead of a bare `npx jest` command.
- `vouch mutants refresh`: prints a current-context patch for a `revert` mutant and can write it under `.vouch/mutants/` for review.

### Fixed

- Mutant calibration uses a three-way merge when the fix context moved, resolving conflicts to the pre-fix side. An unappliable mutant is `error` with `MUTANT_STALE` and the gate names the case and code.
- `vouch init` writes `.prettierignore` for runtime artifacts when absent, and warns instead of overwriting an existing file that does not ignore `.vouch/artifacts/`.

## [0.8.0] - 2026-12-07

### Added

- Test-backed calibration with code mutants: `calibration.good` is optional when a mutant case provides the baseline, and `calibration.cases[].mutant` can `revert` a fix commit on selected paths or apply a trusted `.vouch/mutants/*.patch` in a temporary worktree. The check must fail on the mutant; patch edits after `vouch run` fail with `STALE_MUTANT`.

## [0.7.0] - 2026-12-06

### Added

- Added `limits.tests` for a separate test budget: files matching `tests.include` count toward their own `max_files`/`max_changed_lines` instead of being excluded. Test files stay in scope and visible in the review; `budget.tests` and `TEST_BUDGET_EXCEEDED` keep the distinction explicit.

## [0.6.0] - 2026-12-06

### Added

- `vouch compare`: compare two evidence bundles and classify new, changed, fixed, and pre-existing failures. Report-only; the gate is unchanged.
- `bench:code-mutation`: an experimental StrykerJS benchmark that mutates core files, measures survivors, and found real test gaps in bundle and comparison logic. Per-test coverage is the default runner.
- Diff-scoped mutation prototype: added-line ranges, per-test coverage, explicit no-coverage and timeout categories, baseline fingerprints, survivor adjudication, and immutable evidence manifests.
- External pilot on `unjs/ufo` PR #335 found a missing query-string test in a security fix; a local test killed the survivor.
- Automatic mutation test selection via Vitest per-test coverage, with executed/covering test files and unnecessary-test counts.
- Frozen mutation holdout on untuned files: 504 mutants, 122 survivors, 52 no coverage, and 1 timeout. A 24-case stratified sample was adjudicated: 2 equivalent, 21 non-equivalent, 0 out-of-scope, 1 indeterminate.
- Fixed the mutation adapter to use Stryker's 1-based schema locations; corrected evidence and fingerprints without changing mutation status counts.
- Preserved pre-fix and corrected holdout evidence separately; added a blind 24-case review packet with immutable runner outcome and response hashing, plus a separate 52 no-coverage + 1 timeout analysis.
- Two independent AI reviewers completed the 24-case sample with 23/24 agreement; the sole disagreement is diagnostic ordering. A five-case human audit packet with contract checklist, hash-before-unblinding, and a comparison tool is prepared.
- Added normalized mutation evidence and an external check example: GOOD passes, BAD fails the gate, stale/corrupt/no-coverage/timeout/indeterminate cases are distinguished, `provisional_ai` provenance is preserved, and an external anchor rejects reports with recomputed internal hashes.
- Dogfooded the real Stryker adapter on `compare.ts` (86/86) and `importer.ts` (2/2); Vouch consumed normalized, anchored evidence and passed. Repeat run was comparable; tamper and stale reports were rejected.
- Mutation evidence schema `0.2`: separated producer adapter identity from subject repository/base/head identity, added automatic multi-test identities, pinned execution environment files, and added `artifact_sha256`, `execution_id`, and `semantic_digest`. Two runs with different artifact bytes now compare through the semantic digest; the full result summary always includes no-coverage, timeout, error, unresolved, excluded, and advisory counts.
- Second external mutation pilot on `unjs/consola#471`: 37 mutants, 15 killed, 18 survived, 2 no coverage, 2 timeouts. Two independent AI reviews agreed on 17/18 classifications; the disputed case remained unresolved. Vouch rejected the incomplete evidence with `MUTATION_TIMEOUT` and the gate failed; tamper, stale source, changed environment, source replay, and foreign anchor were all rejected. The pilot found an adapter fingerprint ambiguity for mutants sharing a line but not a range.
- Mutation fingerprint v2: strict identity now includes repository, source SHA-256, head commit, mutator, replacement, full start/end range, and original span. `match_key` remains line-shift-tolerant for baselines but is never used for adjudication. Duplicate fingerprints in one execution fail closed with `MUTATION_FINGERPRINT_COLLISION`.
- Mutation check now reports `mutation_policy_result` and `execution_completeness` separately, so timeout/no-coverage incompleteness cannot hide survivor policy findings.
- Added `bench/code-mutation/review.mjs` and generated `mutation-review.md`: per-survivor ID, fingerprint, range, original/replacement, covering tests, execution result, provisional adjudication, rationale, and human calibration status.
- Third external mutation pilot on `antfu/utils#57` (different organization): 18 mutants, 13 killed, 1 equivalent survivor, 4 timeouts. `mutation_policy_result` passed while `execution_completeness` was incomplete, so the overall check stayed `error` and the gate failed. Tamper, stale source, changed environment, source replay, and foreign anchor were all rejected. The four timeouts were analyzed as mutation-induced non-termination.
- Added a five-case cross-pilot human calibration packet with blind cases, hidden AI labels, response hashing, and a comparator that refuses to unblind before the response hash is recorded. The packet is optional and owner-driven; it does not require an external reviewer or block adoption. A retrospective, unblinded owner review based on summaries is recorded with 4/5 descriptive agreement; the Consola `id 7` disagreement remains unresolved. Independent human review was not performed. The historical evidence keeps `human_calibration: pending`; the owner review is a separate artifact.
- Started recurrent adoption measurement: define marginal cost per PR, manual interventions, review time, and first-use versus subsequent-use cost on new PRs without changing the check or evidence format.
- First measured subsequent-use run on `antfu/utils#56`: 8/8 mutants killed, 23s adapter, 0.4s normalize, 355ms check, gate pass, six manual interventions, observed machine path about 0.5 minutes, estimated total about 2 minutes including review. Marked `developer_baseline`, operator `author`, `self_served`, adoption verdict `not_independent`; the happy path did not exercise difficult review. Not independent adoption.
- Pre-registered adoption verdicts: only `external_user` can produce `independent_self_served` or `independent_documentation_assisted`; `external_user + developer_assisted` is external use but not independent onboarding. Runs record `developer_interventions` and `developer_intervention_minutes`, including small fixes.
- Added a separate claims-adoption protocol and registry: one important deterministic claim, explicit bootstrap stages, baseline classification, and no mixing with mutation-evidence runs. Foreign integrations remain owned by their integration owner.
- Added a roadmap audit that separates shipped work, open debt, and deferred scope. Flaky gate handling is documented as partial and v0.4 as future/not scheduled; the next release after v0.5 is v0.6 unless v0.4 is explicitly re-approved.
- Implemented waivers: protected `.vouch/waivers.yaml`, claim-specific reason/approver/expiry, `max_days` and approver policy, bundle hash, gate enforcement, `CLAIM_WAIVED`/`WAIVER_UNUSED` visibility, and review display. Waivers only apply to failed claims; errors, artifacts, scope, stale evidence, and trust-base changes remain blocking.
- Documented the flaky-check limitation: calibration detects nondeterminism, but the gate has no retries/quarantine/N-of-M. Flaky results are check defects, never implicit passes; implementation is tracked in issue #11.
- Documented trust-base bootstrap: the first `.vouch/**` PR is expected to fail its own gate, must not widen scope, and requires explicit human approval. Gate messages now mark `.vouch/**` scope violations as `trust-base bootstrap`; added `docs/bootstrap.md`.
- Added `VOUCH_CHANGED_FILES`: a newline-delimited file of repo-relative paths from the current diff, written under the run artifact directory and exposed to checks for changed-file-scoped data checks.
- Added `vouch claims rehash --claim <id>`: dry-run by default, shows old/new hashes and the source diff, and writes only with `--write`. It updates source hashes without changing statement, severity, check, calibration, or ownership.
- Added `vouch gate --allow-dirty` for local review: downgrades `DIRTY_WORKTREE` to a warning, never valid for merge or deploy. The default remains strict and the warning is visible in review.
- Added `limits.exclude` globs for the diff budget: lockfiles, generated data, and fixtures can be excluded from `max_files`/`max_changed_lines` while remaining in scope. Bundles and reviews record excluded file/line counts.

### Fixed

- Aligned the CLI adoption contract: `vouch gate` now returns 3 for check errors and 4 for stale evidence, the scaffold no longer requests unused `pull-requests: write`, and the quickstart/exit-code docs match actual behavior. `vouch run` remains exit 0 after writing a bundle; use `vouch gate` for the policy result.

## [0.5.0] - 2026-12-05

### Changed

- Removed all runtime dependencies: `picocolors`, `picomatch`, `commander`, `zod`, and `yaml` now have internal replacements. A clean install contains only `vouch-gate`.
- Replaced the deprecated `tsup` build with `tsc`.
- `npm run schema` validates the checked-in JSON Schemas instead of regenerating them from `zod`.

### Notes

- The internal YAML parser covers Vouch's configuration subset: block and flow collections, plain and quoted scalars, comments, and literal or folded block scalars. Anchors, aliases, tags, and multiple documents are not supported.

## [0.3.0] - 2026-12-04

### Added

- Release identity manifest: `release.json` records the version, tag, CLI SHA-256, and Node version.
- Actionable check-failure summaries: when a check fails without a JSON result, the summary includes the most useful stderr/stdout line.
- `calibration.runs` repeats a calibration case and reports `CALIBRATION_FLAKY` when runs disagree.
- The smoke test verifies that `vouch run --json` emits JSON-only stdout.
- A clearer error when Vouch runs outside a git repository or in a repository without commits.

### Changed

- Evidence and review artifacts are excluded from Prettier so byte-stable hashes do not drift.
- `action.yml`, `src/version.ts`, `package.json`, `package-lock.json`, and the install docs now agree on `0.3.0`.

### Fixed

- Release identity drift between the npm package, tag, CLI, and Action default.

## [0.4.0] - 2026-12-05

### Added

- Typed `sources[]` relations: `derived_from`, `verified_by`, and `implemented_in`, with backward-compatible normalization of `source` and `statement_source`.
- Deterministic derived claim graph with declared and derived edges, including `executed_by`, `calibrated_by`, and `supersedes`.
- `vouch claims doctor`: read-only diagnostics for source, calibration, lifecycle, and approval, with `--json` and `--strict`.
- `vouch claims graph`: JSON, DOT, and Markdown inspection of claim relations.
- Release-identity fixtures for feature branches and release-commit CLI hash mismatches.

### Changed

- `RELEASE-IDENTITY` checks the CLI hash at the release commit; commits after the release tag are allowed. Version and tag in `release.json` are validated.
- `vouch validate` checks explicit sources and reports legacy/duplicate relation conflicts.

### Fixed

- Feature branches no longer fail `RELEASE-IDENTITY` merely because the CLI changed after the release tag.

## [0.3.1] - 2026-12-04

### Changed

- `claim_changes.require_label` is no longer a silent no-op. The field is optional, `vouch validate` rejects it explicitly, and the scaffold/docs no longer advertise it until approver metadata is implemented.

### Fixed

- `vouch validate` reports calibration as configured, not executed. A claim with a calibration block was being called "calibrated" before any check ran; only `vouch run` knows the result.

### Added

- Stable `code` in check results and `expect.code` in calibration cases.
- `unverified` calibration status when a bad case fails for the wrong reason.
- Input mutation harness with reproducible metadata (Node, platform, lockfile hash, check/fixture hashes) and per-class results.
- Two real escapes found and fixed: whitespace-only ids and impossible calendar dates.

## [0.2.3] - 2026-12-02

### Added

- Multiple calibration cases. A claim can declare `cases: [{name, bad}]`; every bad case must fail. The legacy `bad: path` and `bad: [paths]` forms still work.
- The generated review includes a calibration table with each case and its result.
- The reconciliation example now has two bad cases.

## [0.2.2] - 2026-12-02

### Security

- A dirty worktree is now a blocker (`DIRTY_WORKTREE`). Evidence must describe the committed tree.
- Added the red-team suite: 9/9 attacks blocked.
- Added the trust-boundary document and clarified calibration limits.
- Documented the attacks Vouch cannot stop alone: workflow tampering, malicious checks, compromised CI, and rubber-stamping.

## [0.2.1] - 2026-12-02

### Changed

- Reduced the production dependency tree to five direct packages with no transitive dependencies; removed `execa` in favor of a small internal process runner.
- Anonymized the private-backend case study; removed project-specific examples and identifiers from the public documentation.
- Requires Node 22+.
- Fixed package `bin` and repository metadata for npm publishing.

## [0.2.0] - 2026-12-02

### Added

- `vouch claims import` and `vouch claims check`: compile a claim lock from Markdown check tables, ADR blocks, and `@vouch` test annotations.
- Source hashes for claim statements and checks; the gate fails with `STALE_CLAIM_SOURCE` when a test, catalog, or ADR changes after the lock.
- ADR claim blocks (`<!-- vouch:claim ... -->`).
- `vouch claims` command group and `--runner` inference for Jest, Vitest, node:test, and pytest.
- Lean example at `examples/lean`: one catalog row, one annotated test, no standalone check script.
- Composite GitHub Action with PR comment, job summary, and artifact upload.
- `claims import` preserves manual claims that have no source hashes.
- `claims check --selected` checks only the claims selected by `change.yaml`; the GitHub Action uses it.
- `bench/private-backend-case-study.md`: measured comparison of a compiled pack vs a hand-written pack, with identifiers omitted.

### Added

- Initial `vouch` CLI: `init`, `validate`, `run`, `gate`, `review`, `verify`.
- Claim catalog and per-PR change selection.
- Language-agnostic check protocol with `VOUCH_*` environment variables.
- Canonical evidence bundle with SHA-256, commit/base binding, and artifact hashes.
- Calibration with good/bad fixtures.
- Gate rules: blockers, always-run claims, scope, budget, freshness, human ownership, calibration, claim diff.
- Generated `REVIEW.md`.
- JSON Schemas for claims, change, policy, evidence, and gate results.
- GitHub Actions workflow scaffold and composite action.
- Documentation, ADRs, threat model, and examples.

## [0.1.0] - TBD

First public pre-release.
