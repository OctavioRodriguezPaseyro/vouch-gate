# Baseline — Presencia Soberana

**Status:** baseline closed on 2026-12-07; the 30-change observation window is open
with 2/30 rows recorded. Independent human adjudication is not yet available, so
both rows are `author_adjudicated` until a separate reviewer is named.

## Repository

| Field             | Value                                                                                     |
| ----------------- | ----------------------------------------------------------------------------------------- |
| Repository        | Presencia Soberana backend                                                                |
| Integrator        | Integration owner                                                                         |
| Vouch version     | `0.11.2`                                                                                  |
| Integration PRs   | #216 bootstrap; #217 CI/notes/deploy; #218 backend claims; #136 frontend (separate pilot) |
| Integration merge | #217: `78c40e9`; #218: `a890568e38e57c36bd11b9edbd92ad91273e6c98`                         |
| Portfolio merge   | #218 `a890568`; frontend #136 `46c9634e7fef8fe19701a5b6b3b999c58fb92cfe`                  |
| Integration note  | #217: `refs/notes/vouch` at `d1ba1af`; no newer note is published for #218                |
| Bootstrap gate    | #218 local CI green; only the expected `SCOPE_VIOLATION` on `.vouch/**`                   |
| Baseline commit   | `a890568e38e57c36bd11b9edbd92ad91273e6c98`                                                |
| Observation start | 2026-12-07                                                                                |
| Observation end   | pending                                                                                   |

The #218 merge is the baseline for the 20-claim backend catalog. The frontend
#136 merge is a separate pilot and is not part of this sample.

## Claims before the window

The backend portfolio is frozen by [Amendment 1](protocol-amendment-1.md), with
the two static texts revised by [Amendment 2](protocol-amendment-2.md). The
catalog is the one at `a890568`; full source hashes are in
[`claim-hashes.csv`](claim-hashes.csv).

| Claim                 | Check                                                                                                                                                                    | Calibration                                       | Sources (prefix)                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- | ------------------------------------------------------- |
| `PRIV-CEDULA-001`     | `node .vouch/checks/no-cedulas-in-data.mjs`                                                                                                                              | good + 3 bad fixtures                             | `tools/lib/cedulaMask.js` @ `93bc78f5`                  |
| `SUPLENCIAS-001`      | `npx --no-install vouch test --runner jest --file __tests__/unit/services/runLegislatureSync.test.js --name 'la corrida semanal no inventa bancas' --min-tests 3`        | revert `20e0970`                                  | `runLegislatureSync.test.js` @ `0ec1bb8b`               |
| `GENERO-001`          | `npx --no-install vouch test --runner jest --file __tests__/unit/utils/genderCorrection.test.js --name 'correctedGender' --min-tests 5`                                  | revert `dece3e5`                                  | `genderCorrection.test.js` @ `1809064a`                 |
| `DUP-EVIDENCIA-001`   | `npx --no-install vouch test --runner jest --file __tests__/unit/utils/distinctPeopleEvidence.test.js --name 'segundo nombre o apellido distinto' --min-tests 10`        | revert `4f2c41f`; patch `genero-por-nombre.patch` | `distinctPeopleEvidence.test.js` @ `906bbd35`           |
| `DUP-FUSION-001`      | `npx --no-install vouch test --runner jest --file __tests__/unit/services/duplicateCandidateService.test.js --name 'closeCandidatesForMerge con terceros' --min-tests 3` | revert `a981790`                                  | `duplicateCandidateService.test.js` @ `48c01fa3`        |
| `MERGE-FOTO-001`      | `npx --no-install vouch test --runner jest --file __tests__/unit/utils/mergeSurvivor.test.js --name 'assertSurvivorKeepsPhoto' --min-tests 4`                            | patch `sobreviviente-sin-foto.patch`              | `mergeSurvivor.test.js` @ `f0a48b39`                    |
| `FALLECIDO-001`       | `npx --no-install vouch test --runner jest --file __tests__/unit/services/rolesAtDeath.test.js --name 'planRoleClosuresAtDeath' --min-tests 9`                           | patch `cargo-abierto-al-morir.patch`              | `rolesAtDeath.test.js` @ `982b42b5`                     |
| `SECTOR-001`          | `npx --no-install vouch test --runner jest --file __tests__/unit/utils/normalizeSectorCase.test.js --name 'normalizeSectorCase' --min-tests 8`                           | revert `88e14f8`                                  | `normalizeSectorCase.test.js` @ `55c3f0fe`              |
| `SECTOR-002`          | `npx --no-install vouch test --runner jest --file __tests__/unit/models/role.politicalSector.test.js --min-tests 4`                                                      | revert `66c9aa4`                                  | `role.politicalSector.test.js` @ `0450932b`             |
| `EDU-001`             | `npx --no-install vouch test --runner jest --file __tests__/unit/services/educationRepair.test.js --name 'completitud desde la nota guardada' --min-tests 11`            | revert `be9cc71`                                  | `educationRepair.test.js` @ `f7bd16cc`                  |
| `EDU-002`             | `npx --no-install vouch test --runner jest --file __tests__/unit/services/bibliotecaSync.test.js --name 'un perfil ya vinculado' --min-tests 6`                          | revert `376e13a`                                  | `bibliotecaSync.test.js` @ `0ca23b92`                   |
| `RATING-001`          | `npx --no-install vouch test --runner jest --file __tests__/unit/controllers/ratingController.test.js --name 'deleteMyRating' --min-tests 7`                             | revert `992429e`                                  | `ratingController.test.js` @ `172fd416`                 |
| `CARGO-DERIVADOS-001` | `npx --no-install vouch test --runner jest --file __tests__/integration/roleDerived.integration.test.js --name 'con Mongo' --min-tests 4`                                | patch `derivados-sin-coverage-gap.patch`          | `roleDerived.integration.test.js` @ `1b2d18c1`          |
| `FUENTE-FALLA-001`    | `npx --no-install vouch test --runner jest --file __tests__/unit/utils/bibliotecaFetch.test.js --name 'fetchBibliotecaHtml' --min-tests 3`                               | patch `biblioteca-pagina-vacia.patch`             | `bibliotecaFetch.test.js` @ `99ff790e`                  |
| `AUTH-CRED-001`       | `npx --no-install vouch test --runner jest --file __tests__/unit/controllers/credentialVerificationController.test.js --name 'aprobación automática' --min-tests 12`     | patch `sesion-sin-marcar.patch`                   | `credentialVerificationController.test.js` @ `0b8948b2` |
| `TOOLS-PROD-001`      | `node .vouch/checks/tools-prod-guards.mjs`                                                                                                                               | good + 3 bad fixtures; legacy ratchet 84/107      | no `sources[]`; check/fixtures at `a890568`             |
| `CARGO-DERIVADOS-002` | `node .vouch/checks/role-delete-derived.mjs`                                                                                                                             | good + 2 bad fixtures; 14 legacy calls            | no `sources[]`; check/fixtures at `a890568`             |
| `LOCK-DEPLOY-001`     | `node .vouch/checks/lockfile-npm-ci.mjs`                                                                                                                                 | good + 2 bad fixtures                             | no `sources[]`; check/fixtures at `a890568`             |
| `COVERAGE-001`        | `node .vouch/checks/coverage-floor.mjs`                                                                                                                                  | good + 2 bad fixtures                             | no `sources[]`; check/fixtures at `a890568`             |
| `NGINX-001`           | `node .vouch/checks/nginx-cve.mjs`                                                                                                                                       | good + 1 bad fixture                              | no `sources[]`; check/fixtures at `a890568`             |

All 20 are `blocker`, `owner: human`, and run in `npm run ci`. The statements and
the exact calibration case names are in #218 at `a890568`.

### Why these claims

The portfolio is weighted toward identity/data correctness, source-failure
behavior, credential/session integrity, and production-write safety. The
original two claims are the oldest and simplest; the other 18 were added from
past fixes and static checks. The excluded list remains part of the result.

### Important invariants left out

| Invariant                                                  | Why it was excluded                                      | Risk of the gap                                     |
| ---------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------- |
| `ROLE-PARTY`, `COMPOSICION`, `JUTEP`, `PRIV-TEXTO-PUBLICO` | Need a safe roles/comments export; no data means no test | Privacy and seat-composition gaps remain unmeasured |
| Frontend redirect, private routes, lockfile libc, SVG size | Separate repository and separate pilot (#136)            | Frontend regressions are outside this sample        |
| Candidates not implemented in #218                         | Not selected; catalog cost                               | Those invariants remain unprotected by Vouch        |

## Independent adjudication

| Field                               | Value                                                            |
| ----------------------------------- | ---------------------------------------------------------------- |
| Reviewer                            | Vouch author (`author_adjudicated`; no independent reviewer yet) |
| Relationship to Vouch author        | author                                                           |
| Relationship to claim/check author  | same                                                             |
| Sees Vouch result before recording? | no                                                               |
| Confidence scale                    | high / medium / low                                              |
| Disagreement owner                  | Vouch author                                                     |

The reviewer is not independent. Every row must be marked
`author_adjudicated`; it does not count as independent evidence. If a separate
reviewer is named, record the name and relationship before the next row.

## Existing CI and review

| Field                          | Value                                                               |
| ------------------------------ | ------------------------------------------------------------------- |
| CI command                     | `npm run ci` (tests, `vouch run`, `vouch gate`; `--record` on main) |
| Test count                     | 6262                                                                |
| Approximate CI duration        | Vouch portion ~45s; full CI not measured in this baseline           |
| Existing behavioral checks     | 13 test-backed claims + 2 original claims                           |
| Existing scope/boundary checks | `.vouch/**` trust base; local CI; deploy note                       |
| Known flaky checks             | not measured                                                        |
| Review expectations            | integration owner reviews `.vouch/**`; agent PRs cannot change it   |

## Pre-Vouch sample

These changes predate the Vouch gate and are counterfactual only.

| PR/commit | Change type | Existing checks | Would a relevant defect have been caught? | Notes                                   |
| --------- | ----------- | --------------- | ----------------------------------------- | --------------------------------------- |
| #215      | fix         | CI + Jest       | unknown                                   | pre-Vouch; became `SUPLENCIAS-001`      |
| #214      | fix         | CI + Jest       | unknown                                   | pre-Vouch; became `CARGO-DERIVADOS-001` |
| #209      | fix         | CI + Jest       | unknown                                   | pre-Vouch; became `EDU-001`             |

## Known limitations to carry into evaluation

- Claims and checks are maintained by the integration owner.
- The author of Vouch is the adjudicator; this is not independent evidence.
- Mutation testing is optional and not part of this baseline.
- A green gate is not evidence of practical utility.
- `TOOLS-PROD` has one known false positive, `verifyRolePartyLinkBackup.js`
  (temporary database). It also exempts 84 of 107 tools; the unprotected write
  paths are a coverage gap, not a pass.
- `CARGO-DERIVADOS-002` catches `Role.deleteMany(filter)` in
  `legislatureReconstruction.js` near line 4783; it is a confirmed true positive
  at the code level, not a false positive. The wipe leaves `PartyAffiliation`
  and `EvidenceAssertion`/`CoverageGap` linked to deleted roles, and the
  reconstruction does not relink them. The call is frozen as legacy, so the gate
  does not block it. Production data was not verified; fixing it is outside the
  pilot.
- The two static claims were revised during merge review (Amendment 2). The
  original texts must not be used for the pilot.
- `vouch test --runner vitest` is unsupported in 0.11.2; the frontend uses a
  custom check. This is a product gap, not a backend merge blocker.
- The #218 portfolio note is not published at `refs/notes/vouch`; only #217's
  `d1ba1af` is visible. The first observed run should record and verify a note.

## Pre-registered thresholds

Set before observing the 30 changes. These are deliberately explicit; the
author-adjudicated limitation is recorded separately.

| Threshold                                      | Value                       |
| ---------------------------------------------- | --------------------------- |
| Minimum observed real changes                  | 30                          |
| Maximum acceptable false-positive rate         | 10% (≤3 of 30 eligible)     |
| Maximum acceptable median review time          | 10 minutes                  |
| Maximum acceptable maintenance time per change | 15 minutes                  |
| Maximum acceptable diagnosis time per failure  | 10 minutes                  |
| Routine author interventions allowed           | 0                           |
| Minimum changes with independent adjudication  | 0 until a reviewer is named |
| Minimum controlled regressions blocked         | 1                           |

If the reviewer remains `author_adjudicated`, report the result descriptively and
do not mark the independent-evidence criteria complete.
