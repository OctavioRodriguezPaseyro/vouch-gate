# Pilot installation

Use a pinned commit, not `latest`. The pilot needs the `code`/`expect.code` protocol that is currently on `main`; `vouch-gate@0.2.3` on npm does not include it.

## Requirements

- Node 22+
- git and npm
- A repository with a clean `main` and the ability to create a feature branch

## Install from source

```bash
git clone https://github.com/OctavioRodriguezPaseyro/vouch-gate.git
cd vouch-gate
git checkout <pinned-sha>
npm ci
npm run build
npm link

vouch --version
vouch claims --help
```

Record the pinned SHA in the pilot report. At the time of writing, the recommended
pin is `35c0d43`: 0.2.3 plus the self-check, the calibration-honesty fix, and the
CI fix. If `npm link` is not appropriate for the environment, use a tarball:

```bash
npm pack
npm install -g ./vouch-gate-*.tgz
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

Commit the change before `vouch run`; a dirty worktree is a blocker. The evidence must describe the committed tree.

## Limits

- Vouch is a gate, not a sandbox. It does not protect against a modified workflow, a malicious check, or a compromised CI runner. See [`docs/trust-boundary.md`](../trust-boundary.md).
- The pilot uses the source tree because the stable npm release is behind the protocol. Do not mix versions across the pilot.
