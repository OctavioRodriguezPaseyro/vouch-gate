# Contributing to Vouch

Vouch is Apache-2.0 and uses the Developer Certificate of Origin (DCO). Contributions are welcome from anyone.

## Development

Requirements: Node 22.5+ and git.

```bash
git clone https://github.com/OctavioRodriguezPaseyro/vouch-gate.git
cd vouch
npm install
npm run typecheck
npm test
npm run build
```

Useful commands:

| Command                 | Purpose                          |
| ----------------------- | -------------------------------- |
| `npm run dev -- <args>` | Run the CLI from source          |
| `npm run build`         | Build `dist/cli.js`              |
| `npm run typecheck`     | TypeScript strict check          |
| `npm test`              | Unit and integration tests       |
| `npm run schema`        | Validate checked-in JSON Schemas |

## DCO

Every commit must be signed off:

```bash
git commit -s -m "feat: add dbt adapter"
```

The sign-off certifies that you wrote the contribution or have the right to submit it under Apache-2.0. There is no CLA. The CI checks the commits on the PR branch, including manual merge commits; see [`docs/dco.md`](docs/dco.md).

## What to work on

- **Adapters** for check engines: dbt, pytest, Jest/Vitest, Playwright, SQL reconciliation, Great Expectations.
- **Claim examples** in a real domain: data, reports, APIs, infrastructure, finance, law.
- **Attacks** on the gate: find a way an agent can weaken or bypass a claim. Open an issue with a reproduction.
- **Docs** that make the claim-writing discipline clearer.
- **Tests** for edge cases: stale bundles, path traversal, malformed YAML, artifact hash drift.

## Design rules

1. **No LLM in the merge path.** Advisory tools are fine; blocking decisions must be deterministic.
2. **Checks stay language-agnostic.** Do not add a privileged plugin API without an ADR.
3. **Fail closed.** A missing result is not a pass.
4. **Claims are human-owned.** Do not add a feature that lets an agent rewrite the catalog in the same PR.
5. **Small core.** Prefer an adapter or a script over a new dependency.
6. **No silent skips.** Every waiver is recorded and visible.

## Schema changes

The wire format is versioned with `schema_version`. Before changing it:

1. Open an issue describing the change and the migration path.
2. Add or update an ADR if the change is architectural.
3. Update the validator in `src/schema`, the checked-in JSON Schema, and the tests.
4. Keep backward compatibility within a major schema version.

## Pull requests

- Keep the change focused. One concern per PR.
- Add tests for behavior changes.
- Update docs and `CHANGELOG.md`.
- Run `npm run ci` before opening the PR.
- Sign off your commits.
- Describe what you verified, not just what you changed.

## Releasing

See [`RELEASING.md`](RELEASING.md). Releases use npm provenance, signed tags, and a changelog entry.

## Security

Do not open a public issue for a vulnerability. See [`SECURITY.md`](SECURITY.md).

## Code of conduct

See [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
