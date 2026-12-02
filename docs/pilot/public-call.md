# Looking for teams to pilot Vouch on real AI-generated PRs

I'm looking for 2–3 development teams to run a small, prospective evaluation of
**Vouch**, an open-source tool for checking whether software changes satisfy
human-defined claims.

The premise is simple:

> AI agents can write the code. They shouldn't get to define what makes that code
> correct.

Vouch lets a team define verifiable claims, calibrate the checks against known-good
and known-bad cases, and evaluate changes against that evidence.

I'm not looking for testimonials or a positive case study. I want to find out
whether Vouch adds useful signal beyond existing tests, CI and human review —
including cases where it doesn't help.

## What the pilot involves

- One active repository.
- 2–3 claims defined and approved by the team before evaluating new PRs.
- Claims and the Vouch version pinned throughout the evaluation.
- Approximately 10–20 incoming PRs that involve AI coding agents.
- Gate results recorded before reviewers see them.
- A short review questionnaire to assess usefulness, false positives, review
  overhead and whether Vouch changes decisions.

The key outcome we're looking for is a real change that passes the baseline checks
but violates a previously calibrated claim.

We will also record negative results. A claim that never detects anything, a
redundant check, or an unnecessary policy block is useful evidence too.

## What we're looking for

Your team should:

- Already use AI coding agents in real PR workflows.
- Have an existing CI pipeline and human review process.
- Have enough incoming PRs to evaluate over a reasonable period.
- Be willing to define claims before seeing the changes being evaluated.
- Have someone who can own the claims and review the results.

Small teams and open-source maintainers are especially welcome.

## What you get

- Help defining and calibrating the initial claims.
- A reproducible evaluation setup.
- A structured report of results and limitations.
- Direct input into Vouch's development priorities.

The pilot can run against a private repository. You don't need to publish
proprietary source code or internal claims.

Any public results will be shared only with the team's agreement, with the option
to anonymize the repository and participants.

## Technical details

Vouch repository: <https://github.com/OctavioRodriguezPaseyro/vouch-gate>

Pilot documentation and installation instructions are included in the repository.
The recommended evaluation version is pinned to commit `35c0d43`.

The evaluation is prospective: claims are defined and calibrated before the PRs,
and the claims and Vouch commit are frozen for the batch. A retrospective audit is
not treated as detection evidence.

If you're interested, open an issue or contact me with:

1. A short description of your development workflow.
2. Which AI coding agents you use.
3. Roughly how many PRs you process per month.
4. Whether you can run a prospective evaluation over 10–20 PRs.

I'm particularly interested in teams willing to publish negative findings, not
just success stories.
