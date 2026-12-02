# Background: oversight, not just correctness

Vouch is about software integrity: does the change satisfy verifiable
requirements, and what evidence supports that? It is not a theory of how
developers learn or supervise.

A 2026 randomized study by Shen and Tamkin motivates a related but separate
question: whether AI assistance preserves the human ability to evaluate the work.
The study is **not** a validation of Vouch, and this pilot does not claim to
resolve the oversight problem.

## What the study found

The study recruited 52 mostly junior developers who did not know Trio, a Python
asynchronous library. Participants learned it with or without an AI assistant,
then took a quiz on debugging, code reading, code writing, and concepts.

- The AI group averaged **50%** on the quiz; the hand-coding group averaged
  **67%** (p = 0.01, Cohen's d = 0.738).
- The AI group finished about **two minutes faster**, but the difference was not
  statistically significant (p = 0.391).
- The largest gap was in **debugging**.
- Interaction mode mattered: delegation, progressive reliance, and iterative AI
  debugging were associated with lower scores; generation-then-comprehension,
  hybrid code-explanation, and conceptual inquiry were associated with higher
  scores.

The authors are explicit about the limits: this was a learning task with a new
library, not agentic coding in real repositories. They expect the effects of
agentic tools to be more pronounced, not less.

## Two problems, not one

| Problem            | Question                                                        | What Vouch addresses              |
| ------------------ | --------------------------------------------------------------- | --------------------------------- |
| Software integrity | Does the change satisfy verifiable requirements, with evidence? | Claims, checks, calibration, gate |
| Human oversight    | Can the developer understand and evaluate the agent's work?     | Not yet demonstrated              |

Vouch can structure the evidence a reviewer sees. It cannot guarantee that the
reviewer understands the system, notices the relevant defect, or makes a better
decision. Those are separate outcomes and need separate measurement.

## Hypothesis for the pilot

> As AI agents take on more implementation work, independent evidence may help
> preserve meaningful human oversight—not merely verify that code passes tests.

This is a hypothesis, not a result. The pilot observes it with three questions in
the reviewer interview:

1. Can you explain what this claim guarantees?
2. Can you point to the evidence that shows it is satisfied?
3. Can you explain what defect it would catch and what it would not?

Do not score the answers yet. Record hesitation, missing information, and
disagreement. A reviewer who can explain the claim and its limits is evidence of
understanding; a green check mark is not.

## References

- Shen, J. H., & Tamkin, A. (2026). _How AI Impacts Skill Formation_
  (arXiv:2601.20245v3, revised 23 November 2026).
  <https://arxiv.org/abs/2601.20245>
- Anthropic (2026, January 29). _How AI assistance impacts the formation of
  coding skills_.
  <https://www.anthropic.com/research/AI-assistance-coding-skills>

The paper's v3 corrects numerical issues from earlier versions; cite v3.
