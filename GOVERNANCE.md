# Governance

Vouch is intended to be neutral infrastructure. No single company, model provider, or hosting platform should control the protocol.

## Maintainers

Maintainers are the people with merge access to the repository. The current list is recorded in the release notes for each version. Until the first public release, the project is in a bootstrap phase.

Maintainer responsibilities:

- review and merge pull requests,
- keep the schemas and releases compatible,
- respond to security reports,
- publish releases with provenance,
- enforce the code of conduct.

## Decision making

- Routine changes: lazy consensus in an issue or pull request.
- Schema or protocol changes: an RFC in `rfcs/` (or an ADR in `adr/` for architectural decisions), followed by a 2/3 vote of active maintainers.
- Security fixes: the maintainer on duty may act first and document afterward.
- A change that weakens the gate’s default security posture requires an explicit ADR and a migration note.

## RFC process

1. Open an issue with the problem, not just the solution.
2. Write a short RFC using the template in `rfcs/0000-template.md`.
3. Discuss for at least 7 days for substantive changes.
4. Record the decision and the alternatives considered.
5. Implement with tests and docs.

## Releases

- Semantic versioning for the tool; separate `schema_version` for the wire format.
- Signed git tags and npm provenance.
- A changelog entry for every user-visible change.
- Deprecate one minor version before removal.
- No release without passing `npm run ci`.

## Neutrality

- The project does not require a specific LLM vendor, CI provider, or hosting service.
- The core is local-first and has no server.
- Integrations are adapters, not privileged dependencies.
- Sponsorship, if it ever exists, does not grant control over the protocol.

## Code of conduct

Participation is governed by [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
