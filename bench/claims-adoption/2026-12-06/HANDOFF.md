# Handoff for integrations owned elsewhere

Some repositories are integrated by another agent or person. This directory only defines the Vouch-side measurement protocol; it does not own the foreign repository's trust base.

## Rules

- The integration owner chooses the claim and approves the bootstrap.
- Do not run Vouch against a dirty foreign worktree.
- Do not modify the foreign repository's `.vouch/**`, policy, or scope from this repository.
- Do not mix a claims-adoption row with a mutation-evidence row.
- If the integration owner runs the experiment, record `operator_relationship` and `assistance_level` honestly. An author/maintainer run is `not_independent`.
- If the integration is still in progress, leave the `runs.csv` row empty rather than recording a planned run as observed.

The Vouch repository's own `.vouch/**` and trust base are not part of this handoff.
