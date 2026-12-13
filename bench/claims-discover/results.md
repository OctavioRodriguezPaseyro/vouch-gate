# Claim discovery: first-run proxy

Author-run on 2026-12-13 with vouch-gate 0.13.7. Not independent adoption evidence.
Read-only `vouch claims discover --json` runs; `placeholders` need a human rewrite and `calibrated` mutants still need `vouch run`.

| Case              | ms  | tests | ADRs | candidates | declared | suggested | candidate | coverage-gap | gap | draft | calibrated | placeholders |
| ----------------- | --- | ----- | ---- | ---------- | -------- | --------- | --------- | ------------ | --- | ----- | ---------- | ------------ |
| lean example      | 282 | 1     | 0    | 1          | 1        | 0         | 0         | 0            | 0   | 1     | 1          | 0            |
| fresh repo        | 161 | 2     | 1    | 2          | 1        | 0         | 0         | 0            | 1   | 1     | 0          | 0            |
| vouch-gate itself | 261 | 51    | 12   | 63         | 0        | 0         | 12        | 0            | 51  | 1     | 0          | 0            |

Measure human time-to-first-green twice (hand-written vs reviewed draft) with an external operator; see README.md.
