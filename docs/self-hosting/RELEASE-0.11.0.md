# Release 0.11.0 — parallel tasks, git notes, and explicit retries

**Published:** 2026-12-07  
**Tag:** `v0.11.0`  
**Source commit:** `7956990579372f31b8465fd7932099e604dbf5f9`  
**Tag object:** `80005ffce6bbc2ccdd3eab16f75efc440fb35b96`

## Identity

| Element              | Value                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| `package.json`       | `0.11.0`                                                                                          |
| `src/version.ts`     | `0.11.0`                                                                                          |
| `action.yml`         | default `0.11.0`                                                                                  |
| CLI SHA-256          | `9f9054ac744762a802b27f32e0c80c81b315662929330dfdc5c4a374a4b170c1`                                |
| `dist/` tree SHA-256 | `ac4df7a9b50562b7ee1212d01d401167cd260e84ed76f610cf11153e1f2aca3a`                                |
| `action.yml` SHA     | `6a5872bb748d56e1b5d2522194160d525d3b3eca1c3b1a5a8a3bd28e904f6f1e`                                |
| npm tarball SHA-256  | `7072af9b7f0505b58e7618aa1c212de4cad2e61e2886fb19d24d7b75d6ac8b15`                                |
| npm shasum           | `0ac422532b82e923bfae43d8a55f4fcb0ad024e4`                                                        |
| npm integrity        | `sha512-YIKPo/v0MiIgbuCvvsQeE2sPFdu6Vroch52wHHcOJ1j9BW+5mNukndtTP4TPYcUhdr+rjRM0Olv9gvc/SKfmgA==` |
| GitHub release       | https://github.com/OctavioRodriguezPaseyro/vouch-gate/releases/tag/v0.11.0                        |
| Provenance           | https://registry.npmjs.org/-/npm/v1/attestations/vouch-gate@0.11.0                                |

## Verification

| Check                          | Result                                                    |
| ------------------------------ | --------------------------------------------------------- |
| `npm run format:check`         | pass                                                      |
| `npm run ci`                   | pass; 220 tests                                           |
| `npm run schema`               | pass; checked-in schemas unchanged                        |
| `npm run smoke`                | pass                                                      |
| deterministic build            | two builds produced the same `dist/` and tarball hashes   |
| published tarball hash         | matches `release.json` (`7072af9b…`)                      |
| published `dist/cli.js`        | matches `release.json` (`9f9054ac…`)                      |
| `npm view` / `npx`             | `0.11.0`, latest, zero runtime dependencies               |
| npm provenance                 | registry signature and SLSA provenance verified           |
| provenance source/ref          | `OctavioRodriguezPaseyro/vouch-gate`, `refs/tags/v0.11.0` |
| GitHub Actions release         | success, npm provenance published                         |
| published task scopes          | two task files selected independently; gate passed        |
| published task missing at base | rejected with `TASK_FILE_MISSING_AT_BASE`                 |
| published git notes            | attest and verify passed; tampered note failed            |
| published retries              | explicit 2-of-3 passed with `CHECK_FLAKY` warning         |
| `RELEASE-IDENTITY` check       | pass at the tag commit (`7956990`)                        |

## Changed

- `.vouch/changes/<task>.yaml` with `--task`, branch selection, `change_file`,
  `TASK_FILE_MISSING_AT_BASE`, and protected `.vouch/changes/**`.
- `vouch attest` and `vouch verify --notes-ref` for local CI and deploy.
- `retry: { attempts, required_passes, on }` with per-attempt evidence,
  `flaky: true`, and `CHECK_FLAKY`.

## Limitations

- Task files must be approved in a separate human commit; feature PRs cannot
  add their own scope.
- Git notes are not signatures. Protect the notes ref; note verification checks
  content and commit binding, not the author.
- Note verification does not re-hash artifact bytes unless a local bundle is
  present.
- Quarantine is not implemented; retries are explicit N-of-M only.
- Schema v1 is unchanged.
- Marketplace remains deferred.
