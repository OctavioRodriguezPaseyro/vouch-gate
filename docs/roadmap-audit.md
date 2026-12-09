# Roadmap audit — 2026-12-07

The roadmap shipped v0.11.1 while v0.2, v0.3, and v0.4 still contain unchecked items. That is real debt, but not all of it is technical debt. This audit separates:

- **roadmap/release debt** — the document or version sequence is misleading;
- **contract debt** — a public schema/policy promises something the runtime does not enforce;
- **validation debt** — the mechanism exists but has not been proven in the intended population;
- **deferred scope** — known future work that is not promised for the current release.

Do not treat every unchecked box as a release blocker.

## Classification

| Item                                                                                            | Current state                                                                                                                                           | Class                    | Impact                                                                             | Trigger / action                                                                                      |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Version order (`v0.5`–`v0.11` before `v0.4`)                                                    | v0.4 has no implementation; v0.11.1 is published                                                                                                        | Roadmap/release debt     | Users and contributors cannot tell what is shipped, deferred, or next              | Fix the roadmap now; do not publish a v0.4 label without v0.4 scope                                   |
| Waivers                                                                                         | Implemented: `.vouch/waivers.yaml`, approver/reason/expiry validation, bundle hash, gate enforcement, review display                                    | Shipped                  | Risk acceptance is explicit, time-limited, and visible                             | Keep the file protected; do not waive errors, artifacts, scope, stale evidence, or trust-base changes |
| Flaky checks                                                                                    | Documented: calibration detects nondeterminism; gate has no retries, quarantine, or N-of-M                                                              | Partial reliability debt | A flaky external check can block or pass unpredictably; the limitation is explicit | Implement retries/quarantine/N-of-M after the first real external flaky check (issue #11)             |
| Dogfooding 10–25 PRs                                                                            | Not done                                                                                                                                                | Validation debt          | v1.0 has no population evidence                                                    | Adoption measurement; not a v0.5 code blocker                                                         |
| Independent adoption                                                                            | Not demonstrated                                                                                                                                        | Validation debt          | No evidence another operator can use the flow without the author                   | External-operator measurement; do not substitute owner/developer runs                                 |
| Shadow mode                                                                                     | Documented, not active                                                                                                                                  | Validation gap           | No false-positive/friction metrics from real PRs                                   | Owner authorization plus a real PR stream                                                             |
| Claim graph P1/P2 (`discover`, `create`, assisted maintenance)                                  | P0 only (`claims doctor`, `claims graph`, sources)                                                                                                      | Deferred feature         | Maintenance remains manual                                                         | Implement when dogfooding shows source drift/renames are the dominant cost                            |
| `vouch doctor` (repo-wide health)                                                               | `claims doctor` exists; repo-wide health does not                                                                                                       | Deferred feature         | No current blocker                                                                 | Add when claim graph maintenance needs a single health surface                                        |
| v0.4 data/reports (reconciliation, Playwright visual, report extraction, dbt, OpenLineage/ODCS) | Not started                                                                                                                                             | Deferred scope           | No current user demand demonstrated                                                | Revisit after adoption; do not carry as an implied v0.4 commitment                                    |
| Ed25519 bundle signatures / Sigstore                                                            | Detached Ed25519 (`vouch sign`, `vouch verify --signature`, `vouch gate --require-signature`) implemented; Sigstore keyless and in-toto not implemented | Partial                  | Key custody is organizational; a compromised signer still forges evidence          | Add key rotation guidance and a real CI signer before calling it audit-grade                          |
| in-toto export                                                                                  | Not implemented                                                                                                                                         | Deferred scope           | No current consumer                                                                | Implement with a real attestation consumer                                                            |
| Additional adapters (dbt, HTTP, SQL)                                                            | Not implemented                                                                                                                                         | Deferred scope           | No current demand                                                                  | Implement per real integration, not a compatibility matrix                                            |
| Test selection on a larger reference set                                                        | Not done                                                                                                                                                | Validation debt          | Selection precision is not estimated                                               | Measure during adoption; do not block on it                                                           |

## The only items that should block a claim of “done”

1. **Roadmap/version truth:** mark what shipped, what is deferred, and what is next. Do not call the current line v0.4 if v0.4 is not being built.
2. **Flaky-check limitation:** state clearly that calibration detects flakiness but the gate does not retry/quarantine. No silent pass.
3. **Adoption evidence:** do not call the flow independently adoptable until an external operator produces evidence without the author.

Everything else is either deferred scope or post-adoption work. It is not a reason to delay the current checkpoint.

## Version recommendation

- Keep **v0.1, v0.2, v0.3, v0.5, v0.6, v0.7, v0.8, v0.9, v0.10, v0.10.1, v0.11, v0.11.1** as shipped history.
- Move **v0.4** under **Future / not scheduled** unless the data/reports scope is explicitly re-approved.
- The next release after v0.11 is **v0.12**, not v0.4, unless v0.4 is actually built.
- Do not publish a roadmap checkbox as a commitment without an owner and a trigger.

## Priority

1. Roadmap and flaky documentation: done.
2. **Presencia Soberana pilot:** evaluate real changes, not prepared demos. Feature freeze until the 0/7 criteria produce evidence. See [`pilot/presencia-soberana.md`](pilot/presencia-soberana.md).
3. Explicit N-of-M retries are implemented; quarantine remains deferred until a real external case needs it.
4. Revisit v0.4/P1/P2/Sigstore/adapters only with a concrete trigger.

## Tracking issues

Opened from the Presencia Soberana PR #216 feedback and this audit:

- [#1](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/1) — fixed: per-task change scopes
- [#2](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/2) — fixed: test-backed mutant calibration
- [#3](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/3) — fixed: `limits.exclude` and excluded budget counts
- [#4](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/4) — fixed: git-notes attest/verify without Actions
- [#5](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/5) — fixed: `vouch gate --allow-dirty` local mode
- [#6](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/6) — fixed: bootstrap documentation and explicit gate message
- [#7](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/7) — fixed: `vouch claims rehash`
- [#8](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/8) — fixed: `VOUCH_CHANGED_FILES`
- [#9](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/9) — fixed: quickstart, workflow permissions, and gate exit-code contract
- [#10](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/10) — fixed: fail-closed claim waivers
- [#11](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/11) — fixed: explicit N-of-M retries; quarantine deferred
- [#12](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/12) — fixed: separate test budget
