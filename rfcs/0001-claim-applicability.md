# RFC 0001 — Claim applicability

- **Status:** draft
- **Author:** Vouch pilot
- **Date:** 2026-12-02
- **Schema impact:** additive (future)

## Problem

A claim can be satisfied, violated, impossible to execute, or **not applicable** to
the tree being evaluated. Today the gate has no first-class way to say the last
one.

The 2026-12-02 census made the gap visible:

- 163 merged PRs were evaluated with `SECTOR-CASE` and `EVIDENCE-SHAPE`.
- 161 of them predate the PR that introduced `SECTOR-CASE`; the claim fails on
  both the pre-PR and post-PR trees because it did not exist yet.
- 60 of them predate `utils/evidenceRules.js`; the check cannot import its module.
- Neither group is evidence that the PR violated a claim.

Classifying both as `fail` makes a retrospective audit look like a detection
rate. Classifying both as `pass` would hide a real gap. They need their own
state.

## Proposal

Introduce an applicability result that is separate from claim success and check
execution:

| Result           | Meaning                                                               |
| ---------------- | --------------------------------------------------------------------- |
| `pass`           | The claim applies and the evidence satisfies it.                      |
| `fail`           | The claim applies and the evidence does not satisfy it.               |
| `not_applicable` | The claim does not apply to this tree; it is not a failure or a pass. |
| `error`          | The check could not be executed, so no result is available.           |

The gate should treat `not_applicable` as a non-blocker, but the review and the
CSV must show it explicitly. It must never be counted as `pass`.

### How applicability is decided

Start with the **base catalog**, which Vouch already loads for claim-diff
protection:

1. If the claim exists in the base catalog, it is applicable and is evaluated.
2. If the claim does not exist in the base catalog, the claim is new. The pre-PR
   tree is `not_applicable`; the post-PR tree can be evaluated as a new claim.
3. If the claim declares an explicit `applies_from` marker, that marker must be
   an ancestor of the evaluated commit. If it is not, the claim is
   `not_applicable`.
4. If the check cannot run, the result is `error`, regardless of applicability.

The explicit marker is an optional addition for claims that need more than
"present in the base catalog" — for example, a claim that is valid only after a
data migration.

A possible future shape:

```yaml
claims:
  - id: SECTOR-CASE
    applies_from:
      commit: <sha>
```

This is illustrative, not a committed syntax.

## Security

An agent must not be able to avoid a claim by marking it `not_applicable`.

- Applicability derived from the base catalog or ancestry is not editable by the
  PR author in the same change.
- A new claim introduced in a PR is `not_applicable` on the pre-PR tree only; it
  still runs on the post-PR tree.
- Removing or downgrading an existing claim remains a blocker, as it is today.
- An explicit `applies_from` marker is human-owned and protected like the rest
  of `.vouch/`.
- `not_applicable` is visible in the review; it cannot silently disappear.

## Alternatives

- **Semantic versions or tags.** Clear for releases, but does not handle
  cherry-picks or branches that do not carry the tag.
- **Dates.** Easy to author, unreliable across branches and backports.
- **Path scopes.** Useful for monorepos, but does not express time.
- **Feature flags.** Useful for runtime behavior, not for historical trees.
- **Base catalog presence only.** The simplest first step; may be enough for
  most claims, but cannot express "this claim became valid after a migration"
  when the claim file already existed.

## Migration

No schema change now. Existing claims default to "applicable wherever the claim
is present in the base catalog." The first implementation can be additive and
backward compatible; until then, retrospective audits must mark
`not_applicable` manually and must not report those rows as detection.

## Unresolved questions

- How should a cherry-picked claim behave when the commit is not an ancestor of
  the branch?
- Should a backport be `not_applicable` or evaluated against the backport's base?
- What happens when a claim is reverted and reintroduced?
- Should applicability be per-path for monorepos?
- How does this interact with generated data and data migrations?
- Does the reviewer need to see `not_applicable` as a separate count, or only as
  a per-PR status?
