# RELEASE-IDENTITY

**Status:** active in `.vouch` since `04e3d98`.

## Statement

The declared version, source commit, CLI SHA-256, Action default, npm package identity, and bundle identity are consistent and recorded.

## Check

`check.mjs` reads `package.json`, `package-lock.json`, `src/version.ts`, `action.yml`, the `vX.Y.Z` tag in history and its relationship to `HEAD`, the built CLI hash, and `release.json` when present. It fails on:

- `SOURCE_VERSION_MISMATCH`
- `ACTION_VERSION_MISMATCH`
- `TAG_MISMATCH`
- `HEAD_NOT_TAGGED`
- `RELEASE_MANIFEST_MISSING`
- `CLI_HASH_MISMATCH`

The top-level code is `RELEASE_IDENTITY_MISMATCH`.

## Real-repo history

- `result-real-0.2.3.json`: the pre-release failure. `action.yml` defaulted to `0.2.0`, the package was `0.2.3`, `main` was after the `v0.2.3` tag, and `release.json` was missing.
- `result-real-0.3.0.json`: the `0.3.0` pass. `main` at `7ace507`, tag `v0.3.0`, CLI SHA-256 `f2551540…`, `release.json` recorded.
- `result-real.json`: the current `0.3.1` pass. Tag `v0.3.1` at `23368e8`, merged at `04e3d98`, CLI SHA-256 `8667691f…`, `release.json` recorded.

The current repo passes.

## Calibration

- `fixtures/good.json`: aligned synthetic identity; pass.
- `fixtures/bad.json`: action/tag/release mismatch; fail with `RELEASE_IDENTITY_MISMATCH`.

## Promotion

The release identity is aligned at `0.3.1` (tag `v0.3.1`, CLI `8667691f…`, `release.json` recorded). The check is active at `.vouch/checks/release-identity.mjs` with fixtures at `.vouch/fixtures/release-identity/`. It was merged locally at `04e3d98`; no push.

## Limits

- The check validates declared identities and the tag/CLI hash. It does not prove npm provenance or Marketplace alignment.
- A `release.json` manifest is required for the CLI hash record; the format is not frozen yet.
