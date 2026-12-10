# Release consistency

A release is a single identity across the package, tag, commit, docs, Action,
CLI, and artifacts. Vouch checks this automatically instead of relying on a
manual checklist.

## What runs

`npm run release:check` verifies that these all refer to the same version:

- `package.json` and `package-lock.json` (npm version);
- `release.json` version and tag;
- `src/version.ts`;
- `action.yml` default;
- the `vouch init` workflow template;
- README, quickstart, and pilot install snippets;
- the GitHub Action example;
- `CHANGELOG.md`.

The regular CI job runs it on every push and pull request.

On a tag push, `.github/workflows/release-identity.yml` additionally checks the
tag, commit, and recorded release manifest with
`.vouch/checks/release-identity.mjs`.

## Full release sequence

```bash
npm version <version> --no-git-tag-version
# update docs and changelog
npm run release:check
npm run ci
npm run schema
npm run smoke
npm run build
# write release.json with the CLI, dist, and tarball hashes
git add ...
git commit -m "release: v<version>"
git tag -a v<version> -m "v<version>"
git push origin main
git push origin v<version>
gh workflow run release.yml --ref v<version> -f tag=v<version>
```

The release workflow checks that `tag` equals `v<package.json version>` before it
runs `release:check`, CI, smoke, and `npm publish`. The tag-push identity workflow
also verifies the tag against the package version. All GitHub Actions used by the
repository are pinned by commit SHA and updated by Dependabot.

After npm publishes, verify the tarball, CLI hash, provenance, and GitHub
release against `release.json`. See
[`release-identity-checklist.md`](release-identity-checklist.md) and
[`self-hosting/RELEASE-0.11.1.md`](self-hosting/RELEASE-0.11.1.md) for the
manifest format.

## Self-gate release resolution

The repository self-gate installs a published release instead of building the
PR `dist` as the verifier. It resolves the latest stable tag reachable from the
PR base commit, reads `release.json` at that tag, and verifies the npm tarball,
the installed `dist/cli.js`, and the `dist/` tree SHA-256 before running the
gate. If the tag, manifest, or hashes are missing or mismatched, the job fails
closed.

A new release therefore does not require a workflow edit. The trust anchor is
the release tag plus `release.json`; protect tag creation and npm publishing.

This verifies the artifact, not the isolation of the job. The current workflow
runs `npm ci` and `npm run build` before the gate in the same runner. A PR
lifecycle script can write `BASH_ENV` to `GITHUB_ENV`; later `run:` steps then
exit 0 before executing. See
[#103](https://github.com/OctavioRodriguezPaseyro/vouch-gate/issues/103).
Until the trusted controller and isolated worker are implemented, this is a
reproducibility and maintenance improvement, not an independent trust root. The
accepted architecture decision (D3 controller + D2 worker), including the
evidence-authenticity boundary, is in
[`self-gate-evidence-authenticity.md`](self-gate-evidence-authenticity.md).

## What is not automated

- npm provenance and registry availability;
- the published tarball hash;
- the GitHub release creation;
- a clean consumer install.

Those remain explicit post-publish checks. The goal is to remove silent version
drift, not to claim that publication is complete because CI is green.
