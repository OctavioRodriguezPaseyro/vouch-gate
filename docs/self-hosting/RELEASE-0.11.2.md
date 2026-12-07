# Release 0.11.2 — claim-authoring friction

**Published:** 2026-12-07  
**Tag:** `v0.11.2`  
**Source commit:** `79a8a2a2eeaa2fe992a23c8125fa6458cadbe873`  
**Tag object:** `3a967cdbc02d83469bf0942886bc0f63ef830576`

## Identity

| Element              | Value                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`       | `0.11.2`                                                                                          |
| `src/version.ts`     | `0.11.2`                                                                                          |
| `action.yml`         | default `0.11.2`                                                                                  |
| CLI SHA-256          | `6f8119ca5155c23721eea7823857b95d94ced743f9367a85b3c9890eeefbe4a6`                                |
| `dist/` tree SHA-256 | `00a8066dc51b990f5e1d343b72ef0b676ba32d60c564dbfbef46a1c1ae2cce01`                                |
| `action.yml` SHA     | `3b265d7ae100d08f903ef22c1e926a6f0444322b9d37b19462cd281b79da4e0e`                                |
| npm tarball SHA-256  | `3b9590f6c7934a034b0593a0b00fdc1dc2c5cf8a6dddbc2411357b4d03b81a79`                                |
| npm shasum           | `4936b963769677d98d24046c92e9dbeadb196f64`                                                        |
| npm integrity        | `sha512-VFqA+A4X4OKlt5hOqbBNYexPidWzo6ckr/jf2aGEMZsQzzzNY0eqch/HEOnOH4yEvaOFwi0MuBdHQFOadqdYbQ==` |
| GitHub release       | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.11.2                        |
| Provenance           | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.11.2                                |

## Verification

| Check                     | Result                                                    |
| ------------------------- | --------------------------------------------------------- |
| `npm run format:check`    | pass                                                      |
| `npm run typecheck`       | pass                                                      |
| `npm run ci`              | pass; 229 tests                                           |
| `npm run schema`          | pass; checked-in schemas unchanged                        |
| `npm run smoke`           | pass                                                      |
| deterministic build       | two builds produced the same `dist/` and tarball hashes   |
| `npm run release:check`   | pass                                                      |
| published tarball hash    | matches `release.json` (`3b9590f6…`)                      |
| published `dist/cli.js`   | matches `release.json` (`6f8119ca…`)                      |
| published `vouch test -h` | advertises Jest only                                      |
| npm provenance            | registry signature and SLSA provenance verified           |
| provenance source/ref     | `OctavioRodriguezPaseyro/vouch-gate`, `refs/tags/v0.11.2` |
| GitHub Actions release    | success, npm provenance published                         |
| `RELEASE-IDENTITY` check  | pass at the tag commit (`79a8a2a`)                        |

## Fixed

- `vouch claims rehash --write` updates only the matching source `hash:` lines;
  comments, quoting, and unrelated formatting are preserved.
- The internal YAML parser accepts a flow sequence or mapping on the line after
  its key, including Prettier's trailing commas.
- `vouch test --help` advertises Jest only, matching the implemented runner.
- Mutant calibration copies the working-tree `.vouch/` trust base into the
  temporary worktree; an uncommitted new check no longer fails with a
  misleading “Cannot find module”.
- The trust base (`.vouch/**` or the configured Vouch directory) is excluded
  from the diff budget. It still counts for scope, so a bootstrap PR still
  fails `SCOPE_VIOLATION` without also failing `BUDGET_EXCEEDED`.

## Compatibility

- No claim schema change.
- The budget exclusion is automatic; existing policies do not need a new
  `limits.exclude` entry.
- Existing bundles and notes remain valid.
- The Presencia pilot remains at 0/7; this patch does not change the criteria.
- Marketplace remains deferred.
