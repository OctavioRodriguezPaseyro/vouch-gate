# Vouch pilot

**Active real-world pilot:** [Presencia Soberana](presencia-soberana.md). The
protocol and scorecard are pre-registered; the integration is not yet pilot
evidence.

We are looking for a small number of teams that already use coding agents on real pull requests, with CI and human review in place.

We are **not** trying to prove that Vouch is necessary. We are trying to find out whether it helps, and where it does not.

## What the pilot tests

Three questions:

1. Does Vouch catch something relevant that tests and CI do not?
2. How much extra work does it add for the developer?
3. Does the reviewer make better or faster decisions because of the evidence?

The third question is the one that can justify the product.

The pilot is **prospective**: the claims and the Vouch commit are frozen before the
PRs. A claim introduced in the same PR is not a regression claim. Retrospective
audits are not detection evidence.

We also observe, without scoring, whether the reviewer can explain the claim, the
evidence, and its limits. That is a separate question from whether the gate passes;
see [`background.md`](background.md).

The generic protocol below uses three claims and ten PRs. The active Presencia
Soberana backend pilot amended that before its baseline to a frozen 20-claim
portfolio and 30 changes; see
[`presencia-soberana.md`](presencia-soberana.md). Do not treat the generic
numbers as the protocol for every pilot.

## What it involves

- **One repository, one team, a small claim portfolio** (three in the generic
  protocol), defined and calibrated before the pilot PRs.
- **Five matched control PRs** before enabling Vouch.
- **Ten representative PRs** with Vouch, evaluated prospectively (30 changes in
  Presencia).
- 20–30 minutes of setup, a few minutes of data entry per PR, and one reviewer interview.
- One short [reviewer sheet](reviewer-sheet.md) per PR.
- Two to four weeks, depending on your PR flow.

The full protocol is [`docs/dogfood-protocol.md`](../dogfood-protocol.md). The data template is [`bench/dogfood-template.csv`](../../bench/dogfood-template.csv). The one-page sheet is [`reviewer-sheet.md`](reviewer-sheet.md); the background is [`background.md`](background.md). The public call is [`public-call.md`](public-call.md).

Accepting the pilot is not validation. The signal is whether the team keeps using it after the observation window (ten PRs in the generic protocol; 30 changes in Presencia).

## What we ask from the team

- A human owner for the claims and checks, separate from the agent author.
- A reviewer who will fill one short sheet per PR: review time, counterfactual, confidence, and what Vouch did not explain.
- Running the pilot from a pinned commit; we provide the install guide.
- Permission to publish an anonymized report, including negative cases.
- A short interview at the end.

## What the team gets

- Help designing the first 3–5 claims and checks.
- The raw CSV and an anonymized report.
- A clear recommendation: keep it, change it, or stop.
- No cost and no obligation to continue.

## Who we are looking for

- Teams already opening agent-authored PRs.
- A stable CI and human review process.
- Ten changes that are not all identical for the generic pilot (30 in Presencia).
- Willingness to report when the gate is wrong, ignored, or bypassed.

## The commitment

We will publish the result even if Vouch does not help. A “this did not help, and here is why” result is more valuable than another favourable benchmark.

See [`publication.md`](publication.md) for the exact commitment.
