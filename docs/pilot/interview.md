# Reviewer interview

Run this after the observation window (ten PRs in the generic protocol; 30
changes in Presencia). Keep it short; the CSV is the quantitative data, this is
the interpretation.

## Context

- Role and team:
- Number of PRs reviewed in the pilot:
- Prior experience with agents and with formal/verification tools:

## Questions

1. In your own words, what did Vouch add to the review?
2. Did the evidence change a decision or your confidence? Give one example.
3. Which claim was useful? Which was noise?
4. Did you trust the checks? Why or why not?
5. Did you feel tempted to bypass, disable, or route around the gate? What triggered it?
6. How much time did the gate add per PR? How much review time did it save, if any?
7. For the blocked PRs: would tests, a human, both, or neither have caught the issue? How confident are you?
8. For the passed PRs: did the post-merge audit find anything Vouch missed?
9. Would you keep it for another observation window (ten PRs in the generic protocol; 30 changes in Presencia)? Under what conditions?
10. What would make you turn it off?

## Comprehension (observation, not a score)

Record whether the reviewer can explain the claim, its evidence, and its limits.
Do not grade the answers; note hesitation and missing information. These questions
are informed by the skill-formation study in [`background.md`](background.md). The
study motivates the question; it does not validate Vouch.

1. Can you explain what this claim guarantees?
2. Can you point to the evidence that shows it is satisfied?
3. Can you explain what defect it would catch and what it would not?

## Counterfactual discipline

Do not force certainty. `unknown` is a valid answer. Record confidence (`low`, `medium`, `high`) and the reasoning, not just the label.

## Consent

Ask explicitly whether the interview can be quoted anonymously. Do not publish names, repositories, code, or data without written permission.
