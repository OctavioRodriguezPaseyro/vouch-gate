# Claim discovery bench

Read-only first-run proxy for `vouch claims discover`.

```bash
npm run build
node bench/claims-discover/run.mjs          # print the table
node bench/claims-discover/run.mjs --write  # refresh results.md
```

The script runs the built CLI with `--json` and no `--out` on three targets: the
lean example, a temporary fresh repository, and this repository. It records
scan time, candidate strengths, and how many drafted claims are placeholders or
have a suggested mutant. It never edits a claim lock.

`results.md` is an author-run measurement of the command. It is **not** evidence
that a second operator adopted Vouch. The human time-to-first-green comparison
is described there and must be run by an external operator before it counts for
the pilot.
