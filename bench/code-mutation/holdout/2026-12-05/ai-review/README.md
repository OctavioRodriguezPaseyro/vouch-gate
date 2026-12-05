# Independent AI review

This directory records an independent AI review of the 24-case mutation holdout sample, followed by a pending human audit.

## Roles

| Role                 | Artifact                                                          | Status                           |
| -------------------- | ----------------------------------------------------------------- | -------------------------------- |
| Reviewer A           | `responses/A.json` (outside the repository), `responses/A.sha256` | Running / pending                |
| Reviewer B           | `responses/B.json` (outside the repository), `responses/B.sha256` | Running / pending                |
| Prior AI reference C | `../adjudication/review-summary-v2.json`                          | Closed; used for comparison only |
| Human audit          | `human-audit/`                                                    | Pending                          |

Reviewer A and B work from the sanitized [`packet/`](packet/) only. They do not access the surrounding repository, git history, or prior adjudication. They use different prompts:

- A: contract-first, conservative.
- B: reproduction-first, adversarial.

Both are the same model/provider in this run; independent sessions reduce shared context but do not eliminate correlated model errors. Cross-provider review remains a future check. Prompt hashes refer to the exact `prompts/reviewer-*-sent.md` bytes; `reviewer-*.md` is formatted documentation.

## Invariants

- `runner_outcome` is frozen; reviewers cannot change it.
- `behavior_change` and `contract_scope` are human/AI adjudication, separate from execution.
- `detection_relevance` is optional and applies only to killed mutants.
- `equivalent` means no relevant difference within the analyzed domain, not a mathematical proof.
- Responses are hashed before comparison with prior labels.
- Disagreements are preserved; no forced consensus.
- Counts are exploratory on 24 of 122 survivors and are not extrapolated.

## Result

| Collapsed result |   A |   B | Prior C |
| ---------------- | --: | --: | ------: |
| equivalent       |   2 |   2 |       2 |
| non_equivalent   |  21 |  22 |      21 |
| out_of_scope     |   1 |   0 |       0 |
| indeterminate    |   0 |   0 |       1 |

A vs B: 23/24 collapsed, 24/24 on `behavior_change`, 23/24 on `contract_scope`. The only disagreement is the diagnostic-ordering mutant `be5a1a4056ede0bd@314`: A says out-of-scope, B says in-scope/non-equivalent, prior C says indeterminate. The human audit packet contains that case plus four deterministic agreements.

Prompt hashes: A `1b41758a…`, B `cc9e90ff…` (exact sent prompt bytes). Counts are exploratory and not extrapolated.

## Protocol

1. Freeze prompts and packet.
2. Reviewer A and B each write a complete response from the blind packet.
3. Validate each response and record its SHA-256.
4. Compare A/B and the prior AI reference C.
5. Select all A/B disagreements plus a deterministic sample of agreements for human audit. The human sees cases, not labels.
6. After the human responds, record the final disagreements and limits.

No `.vouch/**`, trust-base, policy, or gate change is part of this experiment.
