# Releasing Vouch

## Preconditions

- You have publish rights to the `vouch-gate` npm package.
- The working tree is clean.
- The `version` in `package.json`, `package-lock.json`, and `src/version.ts` match.
- `CHANGELOG.md` has an entry for the version.
- The repository URL and action references point to the real `vouch-gate` repository.

## Check

```bash
npm ci
npm run format:check
npm run ci
npm run schema
git diff --exit-code schema
npm run smoke
npm pack --dry-run
```

`npm run smoke` builds, packs the tarball, installs it in an isolated prefix, and runs the lean example end to end.

## Publish

The repository has a `release` workflow that publishes manually via `workflow_dispatch`. It requires the release tag, checks it against `package.json`, runs `release:check`, and only then runs CI, smoke, and publishes with npm provenance (`id-token: write`). For the first publish, create a granular npm token and add it as a repository secret:

```bash
gh secret set NPM_TOKEN
```

Then run the workflow with the tag, and create/publish the GitHub release after the npm version is live. You can also publish locally after `npm login`:

```bash
npm publish --provenance
git tag -a v0.13.5 -m "v0.13.5"
git push origin main --tags
```

Create a GitHub release from the tag. Attach the `vouch-gate-0.13.5.tgz` tarball if you want a non-npm mirror.

## After publish

- Update the default `version` in `action.yml` and in the `vouch init` workflow template.
- Open a PR to update the docs’ install snippets.
- Verify `npx vouch-gate@0.13.5 --version` and `npx vouch-gate@0.13.5 claims --help`.
- Announce the release with the changelog and any breaking schema notes.

## Versioning

- The CLI uses semver.
- The wire format uses `schema_version`; v1 is frozen at v1.0.
- Additive schema fields are a minor release.
- Breaking schema changes require a new `schema_version` and a migration note.
