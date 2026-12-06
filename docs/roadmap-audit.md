# Roadmap audit — 2026-12-06

The roadmap shipped v0.5.0 while v0.2, v0.3, and v0.4 still contain unchecked items. That is real debt, but not all of it is technical debt. This audit separates:

- **roadmap/release debt** — the document or version sequence is misleading;
- **contract debt** — a public schema/policy promises something the runtime does not enforce;
- **validation debt** — the mechanism exists but has not been proven in the intended population;
- **deferred scope** — known future work that is not promised for the current release.

Do not treat every unchecked box as a release blocker.

## Classification

| Item                                                                                            | Current state                                                                                                                   | Class                    | Impact                                                                               | Trigger / action                                                                             |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Version order (`v0.5` before `v0.4`)                                                            | v0.4 has no implementation; v0.5 is published                                                                                   | Roadmap/release debt     | Users and contributors cannot tell what is shipped, deferred, or next                | Fix the roadmap now; do not publish a v0.4 label without v0.4 scope                          |
| Waivers                                                                                         | Policy schema and bundle `waivers` field exist; gate/review do not enforce or record a waiver; `bundle.waivers` is always empty | Contract debt            | A documented risk-acceptance path is advertised but not usable                       | Implement approval, reason, expiry, audit, and review display before claiming waiver support |
| Flaky checks                                                                                    | Calibration detects nondeterminism; gate has no retries, quarantine, or N-of-M                                                  | Partial reliability debt | A flaky external check can block or pass unpredictably; current docs call it partial | Document the limitation now; implement after the first real flaky external check             |
| Dogfooding 10–25 PRs                                                                            | Not done                                                                                                                        | Validation debt          | v1.0 has no population evidence                                                      | Adoption measurement; not a v0.5 code blocker                                                |
| Independent adoption                                                                            | Not demonstrated                                                                                                                | Validation debt          | No evidence another operator can use the flow without the author                     | External-operator measurement; do not substitute owner/developer runs                        |
| Shadow mode                                                                                     | Documented, not active                                                                                                          | Validation gap           | No false-positive/friction metrics from real PRs                                     | Owner authorization plus a real PR stream                                                    |
| Claim graph P1/P2 (`discover`, `create`, assisted maintenance)                                  | P0 only (`claims doctor`, `claims graph`, sources)                                                                              | Deferred feature         | Maintenance remains manual                                                           | Implement when dogfooding shows source drift/renames are the dominant cost                   |
| `vouch doctor` (repo-wide health)                                                               | `claims doctor` exists; repo-wide health does not                                                                               | Deferred feature         | No current blocker                                                                   | Add when claim graph maintenance needs a single health surface                               |
| v0.4 data/reports (reconciliation, Playwright visual, report extraction, dbt, OpenLineage/ODCS) | Not started                                                                                                                     | Deferred scope           | No current user demand demonstrated                                                  | Revisit after adoption; do not carry as an implied v0.4 commitment                           |
| Sigstore signing / `vouch verify --signature`                                                   | Not implemented; hash-only limitation is documented                                                                             | Deferred security scope  | A compromised CI runner is out of scope                                              | Implement when a production/security requirement appears                                     |
| in-toto export                                                                                  | Not implemented                                                                                                                 | Deferred scope           | No current consumer                                                                  | Implement with a real attestation consumer                                                   |
| Additional adapters (dbt, HTTP, SQL)                                                            | Not implemented                                                                                                                 | Deferred scope           | No current demand                                                                    | Implement per real integration, not a compatibility matrix                                   |
| Test selection on a larger reference set                                                        | Not done                                                                                                                        | Validation debt          | Selection precision is not estimated                                                 | Measure during adoption; do not block on it                                                  |

## The only items that should block a claim of “done”

1. **Roadmap/version truth:** mark what shipped, what is deferred, and what is next. Do not call the current line v0.4 if v0.4 is not being built.
2. **Waivers:** either implement the documented contract or remove the promise from docs/policy until it exists.
3. **Flaky-check limitation:** state clearly that calibration detects flakiness but the gate does not retry/quarantine. No silent pass.
4. **Adoption evidence:** do not call the flow independently adoptable until an external operator produces evidence without the author.

Everything else is either deferred scope or post-adoption work. It is not a reason to delay the current checkpoint.

## Version recommendation

- Keep **v0.1, v0.2, v0.3, v0.5** as shipped history.
- Move **v0.4** under **Future / not scheduled** unless the data/reports scope is explicitly re-approved.
- The next release after v0.5 is **v0.6**, not v0.4, unless v0.4 is actually built.
- Do not publish a roadmap checkbox as a commitment without an owner and a trigger.

## Priority

1. Fix the roadmap and the waiver/flaky documentation now (small, honest).
2. Continue adoption measurement; it is the main product debt.
3. Implement waivers or remove the promise.
4. Implement flaky handling after the first real external flaky check.
5. Revisit v0.4/P1/P2/Sigstore/adapters only with a concrete trigger.

## Tracking issues

Opened from the Presencia Soberana PR #216 feedback and this audit:

- [#1](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/1) — per-task change scopes
- [#2](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/2) — calibration per claim/source type; test-backed claims
- [#3](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/3) — budget exclusions / code vs data
- [#4](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/4) — git-notes attest/verify without Actions
- [#5](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/5) — local/shadow mode for dirty worktrees
- [#6](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/6) — bootstrap PR documentation/guidance
- [#7](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/7) — `vouch claims rehash`
- [#8](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/8) — `VOUCH_CHANGED_FILES`
- [#9](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/9) — quickstart, workflow permissions, exit-code contract
- [#10](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/10) — waivers: implement or remove the promise
- [#11](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/11) — flaky-check documentation and handling
