# Vouch pilot

We are looking for a small number of teams that already use coding agents on real pull requests, with CI and human review in place.

We are **not** trying to prove that Vouch is necessary. We are trying to find out whether it helps, and where it does not.

## What the pilot tests

Three questions:

1. Does Vouch catch something relevant that tests and CI do not?
2. How much extra work does it add for the developer?
3. Does the reviewer make better or faster decisions because of the evidence?

The third question is the one that can justify the product.

## What it involves

- **One repository, one team, three claims.**
- **Five matched control PRs** before enabling Vouch.
- **Ten representative PRs** with Vouch.
- 20–30 minutes of setup, a few minutes of data entry per PR, and one reviewer interview.
- Two to four weeks, depending on your PR flow.

The full protocol is [`docs/dogfood-protocol.md`](../dogfood-protocol.md). The data template is [`bench/dogfood-template.csv`](../../bench/dogfood-template.csv).

Accepting the pilot is not validation. The signal is whether the team keeps using it after the ten PRs.

## What we ask from the team

- A human owner for the claims and checks, separate from the agent author.
- A reviewer who will record active review time and the counterfactual.
- Running the pilot from a pinned commit; we provide the install guide.
- Permission to publish an anonymized report, including negative cases.
- A short interview at the end.

## What the team gets

- Help designing the first three claims and checks.
- The raw CSV and an anonymized report.
- A clear recommendation: keep it, change it, or stop.
- No cost and no obligation to continue.

## Who we are looking for

- Teams already opening agent-authored PRs.
- A stable CI and human review process.
- Ten PRs that are not all identical.
- Willingness to report when the gate is wrong, ignored, or bypassed.

## The commitment

We will publish the result even if Vouch does not help. A “this did not help, and here is why” result is more valuable than another favourable benchmark.

See [`publication.md`](publication.md) for the exact commitment.
