# Pilot installation

Use a pinned published version, not `latest`. This guide uses `vouch-gate@0.13.7`.

## Requirements

- Node 22.5+
- git and npm
- A repository with a clean `main` and the ability to create a feature branch

## Install

```bash
npm install -g vouch-gate@0.13.7

vouch --version
vouch claims --help
```

Record the version and npm provenance in the pilot report. To test a source
checkout instead, pin a commit and build it:

```bash
git clone https://github.com/OctavioRodriguezPaseyro/vouch-gate.git
cd vouch-gate
git checkout <pinned-sha>
npm ci
npm run build
npm link
```

If `npm link` is not appropriate for the environment, use a tarball from the
pinned release:

```bash
npm pack vouch-gate@0.13.7
npm install -g ./vouch-gate-0.13.7.tgz
```

## Add Vouch to the pilot repository

```bash
cd /path/to/pilot-repo
vouch init
```

Then replace the scaffold with three real claims. See [`three-claims.md`](three-claims.md).

## First run

```bash
vouch validate
vouch run --base origin/main
vouch gate
vouch review
```

Commit the change before `vouch run`; a dirty worktree is a blocker. The evidence must describe the committed tree. `vouch gate --allow-dirty` is for local review only and is not pilot evidence.

## Limits

- Vouch is a gate, not a sandbox. It does not protect against a modified workflow, a malicious check, or a compromised CI runner. See [`docs/trust-boundary.md`](../trust-boundary.md).
- Pin one published version across the pilot. Do not mix versions between runs.
