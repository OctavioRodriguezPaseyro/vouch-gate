# Roadmap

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
- [ ] Published npm package with provenance.

## v0.2 — compiled claims and CI (current)

- [x] `vouch claims import` / `claims check`: Markdown tables, ADR blocks, test annotations.
- [x] Source hashes and `STALE_CLAIM_SOURCE` gating.
- [x] Lean example and measured compiled-pack comparison.
- [x] Red-team suite: 9/9 attacks blocked; trust-boundary document.
- [x] Multiple calibration cases; every bad case must fail.
- [ ] Expected failure reason per calibration case (`expect.code`).
- [ ] Input mutation testing, reported per defect class.
- [ ] Code mutation testing of the checks themselves.
- [ ] Dogfood 10–25 real PRs using [`dogfood-protocol.md`](dogfood-protocol.md).
- [x] GitHub Action with PR comment and artifact upload.
- [ ] Waivers with approver, reason, expiry, and audit trail.
- [ ] Sigstore signing and `vouch verify --signature`.
- [ ] in-toto statement export.
- [ ] Adapters: dbt, HTTP, SQL reconciliation (Jest/Vitest/node-test/pytest command inference is in).
- [ ] Better flaky-check handling: retries, quarantine, N-of-M.
- [ ] `vouch doctor`.
- [ ] Dogfood 10 PRs on two repositories.

## v0.3 — data and reports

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
