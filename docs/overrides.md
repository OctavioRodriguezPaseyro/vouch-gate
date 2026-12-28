# Human overrides for a red gate

Sometimes a human owner approves a merge that the gate legitimately marks red —
for example a trust-base bootstrap (#218), a policy-configuration PR, or a
large refactor that exceeds the diff budget. Before overrides, that merge
broke the evidence chain: `vouch gate --post-merge` was red, `vouch attest`
refused, and the merged commit could not be verified before deploy until a
later clean commit.

A **human override** records that explicit decision in the attested git note
without pretending the gate passed.

## What an override is

`vouch override` creates a signed JSON record bound to:

- the exact `commit` and `base`,
- the exact `bundle_id`,
- the exact `gate_sha256` (the whole gate result, including every red reason),
- the exact set of blocker `codes` that the human accepts,
- an `approver`, `reason`, `created_at`, and `expires_at` (at most 7 days),
- an Ed25519 signature (`key_id`, `signed_at`, `signature`).

The gate result itself stays `FAIL`. An attestation carrying an override has
`decision: "human_override"` plus the override record; `vouch verify
--notes-ref` never reports `gate: pass` for it.

## Overridable codes only

Only policy-shape blockers can be overridden:

- `SCOPE_VIOLATION`
- `BUDGET_EXCEEDED`, `TEST_BUDGET_EXCEEDED`, `DOCS_BUDGET_EXCEEDED`
- `CHANGE_FILE_CHANGED`, `TASK_FILE_MISSING_AT_BASE`

Everything else is **not** overridable: stale evidence, dirty worktree,
`PROTECTED_SCOPE`, `CLAIM_INPUT_CHANGED_AT_BASE`, `CHECK_INPUT_CHANGED`,
`CLAIM_REMOVED`, `CLAIM_DOWNGRADED`, `CLAIM_CHANGED`, `CHECK_CHANGED`,
`CALIBRATION_REMOVED`, `POLICY_MISMATCH`, `REGRESSION_FAILED`,
`BLOCKER_FAILED`, `UNCALIBRATED_CHECK`, `HUMAN_OWNED_BLOCKER`, check errors,
and verification failures. If a gate has any of these, a human must fix the
underlying issue instead of overriding it.

## Workflow

```sh
# 1. After the human-approved merge, produce the real (red) post-merge evidence.
git switch main && git pull
vouch run --post-merge
vouch gate --post-merge   # exit 1, red reasons recorded in gate.json

# 2. Human owner signs an override for that exact bundle and gate.
vouch override \
  --kind trust_base_approval \
  --reason "Owner-approved bootstrap of the 20-claim portfolio (#218)." \
  --approver "Owner <owner@example.com>" \
  --key /secure/vouch-signing.pem \
  --out .vouch/override.json

# 3. Certify the commit with the override instead of blocking deploy forever.
vouch attest --post-merge \
  --override .vouch/override.json \
  --trust-key /secure/vouch-signing.pub
```

The override is bound to one exact `commit` and `bundle_id`. Any new commit
invalidates it; the human must review and sign a new override.

## Deploy verification

The deploy verifier must explicitly opt in to accepting a human override, and
must supply the trusted public key:

```sh
vouch verify --notes-ref refs/notes/vouch \
  --trust-key /secure/vouch-signing.pub \
  --allow-override
```

Without `--allow-override`, verification fails closed (exit 5) with the
override id, approver, and covered codes. With it, verification prints
`WARN HUMAN_OVERRIDE` and `gate: fail (human override)` — never a green gate.

## Difference from waivers

|              | Waiver (`.vouch/waivers.yaml`)                        | Override (`vouch override`)                |
| ------------ | ----------------------------------------------------- | ------------------------------------------ |
| Decided      | Before the gate, in protected config                  | After a red gate, per commit               |
| Covers       | Failed claims, named scope paths, commit-bound budget | Exact red gate codes for one commit/bundle |
| Gate verdict | `pass` with `*_WAIVED` warning                        | `fail`, preserved in the note              |
| Signature    | Hash-bound to bundle (`waivers_hash`)                 | Ed25519 signed by the approver             |
| Deploy flag  | none                                                  | `--trust-key --allow-override`             |

Both are human-owned, auditable, and time-limited. Neither is a silent skip.
