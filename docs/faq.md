# FAQ

## Is this formal verification?

No. Vouch does not prove theorems about your code. It binds a change to falsifiable claims and machine-checkable evidence, and it makes the trusted base explicit. That is weaker than Lean and much stronger than “someone looked at the dashboard.”

## Does it use an LLM to review PRs?

No, not in the merge path. LLMs are useful for proposing claims, generating fixtures, and explaining failures. They are nondeterministic, correlated with the author, and vulnerable to prompt injection. A green LLM review is not evidence.

## How is this different from tests?

Tests are one kind of check. Vouch adds:

- a human-owned claim catalog,
- a per-PR scope and budget,
- calibration (the check must fail on a bad fixture),
- an evidence bundle bound to a commit,
- a gate that detects claim removal and weakening,
- a generated review for humans.

You can point a claim at an existing test command. Vouch does not replace your test runner.

## How is this different from Danger, reviewdog, or PR-Agent?

Those tools comment on a diff. Vouch enforces a claim-to-evidence mapping, a scope fence, a diff budget, calibration, and claim diffing. It is complementary: a comment bot can explain a failure, but it does not decide mergeability.

## How is this different from dbt tests or Great Expectations?

Those are excellent check engines. Vouch can call them as checks. The difference is the claim catalog, the per-PR evidence bundle, the gate, and the review. Use the engine you already have.

## Does it work outside GitHub?

The core CLI is forge-agnostic. The v0.1 scaffold generates a GitHub Actions workflow; GitLab and Bitbucket adapters are planned. The gate is just an exit code, so any CI can run it.

## Does it work for non-code work?

Yes. Checks are subprocesses. A report reconciliation, a data audit, a spreadsheet export, a PDF generation check, or an infrastructure policy can be a check. The claim model is domain-independent; the adapters are not.

## Why YAML?

It is readable, diffable, and familiar to the data and infrastructure communities. The schema is available as JSON Schema for editors and other languages.

## Why TypeScript?

The core is an orchestrator: YAML, JSON, git, subprocesses, hashing, Markdown. TypeScript matches the existing team stack, distributes via npm, and runs on GitHub runners without a runtime install. The check protocol is language-agnostic, so Python, SQL, and shell checks are unaffected. A single binary can come later with Bun or Node SEA if distribution demands it.

## Why Apache-2.0?

It is permissive, includes a patent grant, and is compatible with commercial and public-interest use. The project uses the DCO, not a CLA, so contributors keep their copyright.

## Why “Vouch”?

To vouch for a change is to stake your name on it. The tool makes the basis of that trust explicit. The npm package is `vouch-gate` because `vouch` and `vouch-cli` were already taken.

## Can an agent write the claims?

It can propose them. A human must approve the catalog. If the agent writes both the code and the acceptance criteria, you have a proof of the wrong theorem.

## What stops an agent from deleting a failing claim?

The claim catalog is human-owned and protected by CODEOWNERS. The gate also compares the base catalog to the head catalog and blocks removals, downgrades, statement changes, and blocker check changes.

## What stops an agent from writing a test that always passes?

Calibration. A blocker check must pass a good fixture and fail a bad fixture. A check that cannot fail is uncalibrated.

## Is the evidence bundle signed?

Optional. `vouch sign --key <ed25519-private.pem>` writes a detached signature, and `vouch verify --signature <sig> --trust-key <public.pem>` binds it to the bundle id, commit, and key id. In CI, use `vouch gate --require-signature` to fail closed. Without a signature the bundle remains hash-only: it detects accidental tampering and stale replay, but not an actor who rewrites the bundle and recomputes the hash. Sigstore keyless signing and in-toto export are not implemented.

## Can I use it on a private repository?

Yes. The core is local and has no server. Bundle artifacts stay in your CI.

## What if Vouch blocks a safe change?

Two common cases:

- **Out-of-scope docs or changelog.** Split them into a separate PR, or have the human add `docs/**` / `CHANGELOG.md` to the task scope before the agent starts. Do not widen the scope after seeing the diff.
- **A refactor that breaks a check import.** The check is part of the interface. Keep checks on stable public APIs or CLIs, or update the check in a separate human-owned claim PR. The gate is telling you that the proof no longer applies to the new interface.

Do not disable the gate to get a green check. Either change the claim/scope deliberately, or fix the change. The friction is the point.

## Can I reuse my ADRs and tests instead of writing a catalog?

Yes. `vouch claims import` reads a Markdown check table, structured ADR blocks, and `@vouch` annotations on existing tests. It writes a lock with source hashes. You review the lock once; you do not maintain a second spec.

The catch is semantic: a test often proves less than the ADR sentence. Narrow the statement with `statement=` in the annotation and review the `derived` claim. A compiled claim must never be broader than its check.

## Doesn’t this add work and tokens?

It can, if you hand-write every claim and check. That is why the compiled path exists. The gate itself is deterministic and uses no LLM tokens; the agent only sees failed claims.

The honest tradeoff:

- Compiling from existing tests is cheap, but only covers code invariants.
- Data-level claims need a data query or snapshot plus a bad fixture. That work is irreducible.
- If the claims are one-off and the diff is small, a human review may be cheaper. Vouch is for stable, high-stakes invariants that recur across PRs.

Measure it: ten PRs, review time, false positives, escaped defects. If it does not move those numbers, stop.

## What is the smallest useful adoption?

Three claims:

1. Scope and diff budget.
2. One behavior your users care about.
3. One data or report invariant.

Run them for ten PRs. Measure review time and escaped defects. If the gate does not move those numbers, it is ceremony.
