# Vouch self-check

This is Vouch dogfooding on its own repository. It is not external validation.

Three meta-claims protect the properties that would make the rest of the evidence
meaningless if they broke:

- `GATE-FAIL-CLOSED`: a blocker cannot produce a pass verdict.
- `VALIDATE-HONESTY`: `vouch validate` reports calibration as configured, not executed.
- `BUNDLE-INTEGRITY`: `vouch verify` rejects a tampered bundle.

Four first-wave claims cover the release and runner behavior:

- `CLAIM-CHANGE-CONTROL`: a feature PR cannot silently change the trust base.
- `RELEASE-IDENTITY`: version, tag, Action default, and CLI hash agree.
- `CHECK-ERRORS`: timeout, launch error, result mismatch, and unknown exit are errors.
- `REPRODUCIBILITY`: two runs on a deterministic claim produce the same substantive evidence.

The checks are black-box: they create a temporary repository, run the built CLI,
and inspect the JSON output. They do not import the functions they verify.

## Trust boundary

The gate can detect claim changes, check edits, scope widening, and stale evidence.
It cannot protect its own implementation or the CI workflow from someone who can
edit them. Branch protection and `CODEOWNERS` must cover:

- `.vouch/**`
- `src/core/**`
- `.github/workflows/**`

Without those, this is a useful regression check, not a security boundary.

The first commit that adds this directory must be reviewed manually. After that,
the workflow in `.github/workflows/vouch.yml` runs the gate on pull requests.
