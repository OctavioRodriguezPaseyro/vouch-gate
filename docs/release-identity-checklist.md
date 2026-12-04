# Release identity checklist — vouch-gate / Marketplace

**Status:** deferred. Do not publish to Marketplace and do not edit `action.yml`, tags, npm metadata, or installation docs until the human review is complete and a release is explicitly authorized.

## Current state

| Element                  | Current state                     |
| ------------------------ | --------------------------------- |
| `action.yml` default     | `0.3.1`                           |
| Documentation references | `0.3.1` / tag `v0.3.1`            |
| npm `latest`             | `0.2.3`; `0.3.1` is not published |
| Frozen pilot build       | `35c0d43`, CLI `ddc6a404…`        |
| Local `main`             | `3118d49`, version `0.3.1`        |
| Tag `v0.3.0`             | `7ace507`, CLI `f2551540…`        |
| Tag `v0.3.1`             | `23368e8`, CLI `8667691f…`        |

The local `0.3.1` release identity is aligned and recorded in `release.json`, but it is not pushed or published. A user installing the Action from npm today would still run a different CLI. Publishing now would preserve the ambiguity; the release must stay deferred until the owner explicitly authorizes it.

## Required release identity

1. One unambiguous source commit.
2. A semantic tag pointing to that commit.
3. An npm package generated from that same commit.
4. `action.yml` selecting the correct version.
5. README, installation guide, and examples consistent with that version.
6. End-to-end test from a clean consumer repository.
7. Package and CLI hashes published in a provenance manifest.

## Required end-to-end checks

The consumer-repo test must verify behavior, not just exit code zero:

- `expect.code` is honored and a mismatch fails the gate.
- Calibration is reported as **configured** before `run` and **executed/calibrated** after it.
- Scanner errors and claim failures remain distinct.
- Advisories and inventory do not become claim failures.
- The PR comment path works with the workflow token and does not duplicate comments.
- Evidence artifacts upload correctly.
- The action works from a pinned tag and from a pinned commit.
- The CLI version printed by the action matches the release manifest.

## Provenance manifest

For the release, publish SHA-256 values for at least:

- npm tarball;
- `dist/cli.js`;
- `action.yml`;
- the exact source commit;
- the tag object.

## Gate

Do not start the release until:

- the independent human review of the OpenCode sample is complete;
- the pilot report has been written with its limitations;
- a release is explicitly authorized;
- the npm publication freeze is lifted for that release.

Until then, the frozen pilot remains on `35c0d43` / `ddc6a404…`; the local `0.3.1` identity stays local; the tracker remains operational separately; Marketplace remains deferred.
