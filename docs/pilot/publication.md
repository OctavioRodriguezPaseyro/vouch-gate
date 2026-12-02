# Publication commitment

The pilot is only useful if the result is believable, including when it is negative.

## We will publish

- The methodology, the pinned version/commit, and the protocol.
- The Vouch version and commit used for each result.
- Aggregate metrics with numerators and denominators.
- Per-PR anonymized rows, unless the team prefers aggregate only.
- Claim, calibration, and policy results separately. A policy block is not a claim failure.
- Whether a claim failure was a pre-existing violation or a regression introduced by the PR.
- The cases where Vouch was wrong, ignored, bypassed, or added work without helping.
- The limitations: small sample, non-independence, novelty, reviewer judgment, and the counterfactual being a judgment rather than a measurement.
- The team’s decision: keep, change, or stop.

## We will not publish

- Team, repository, product, or individual names without written permission.
- Source code, production data, customer data, or secrets.
- Branch names, commit messages, unusual technology choices, exact dates, or incident descriptions that could re-identify a small team.
- Raw interview quotes attributed to a person without consent.
- A favourable subset that hides the negative cases.
- External research as evidence that Vouch works. It can motivate the question; only the pilot measures Vouch.

## What we will not claim

- That Vouch detected a regression if the claim only failed on the pre-PR tree.
- That a retrospective census is a detection rate.
- That a policy block is a claim failure.
- That Vouch improves review decisions or reviewer understanding without the reviewer data.
- That external research validates Vouch.

## Review before publication

The team gets a draft of the report and 14 days to correct factual errors or request removal of identifying details. We will not change the outcome, only the accuracy and the anonymity.

## If the result is “it did not help”

That is a valid result. We will publish it with the same care as a positive one, and we will not add features to rescue the narrative before understanding why it failed.
