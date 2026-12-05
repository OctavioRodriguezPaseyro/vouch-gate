# ADR 0012 — Build with tsc and target zero runtime dependencies

**Status:** accepted for the build-system change; zero-runtime-dependency target is in progress
**Date:** 2026-12-05

## Context

`tsup` is deprecated. Depending on it adds a build tool that upstream no longer maintains. The project already requires TypeScript for type checking, so using the TypeScript compiler for the build removes one deprecated dependency without adding `tsdown` or another wrapper.

Separately, the runtime dependency set is larger than the project wants:

- `commander` for CLI parsing;
- `picocolors` for terminal color;
- `picomatch` for scope globs;
- `yaml` for configuration and evidence serialization;
- `zod` for schema validation.

These are shipped to every consumer. The target is **zero mandatory runtime dependencies**. Development tooling is a separate concern: TypeScript, Vitest, Prettier, and `tsx` are not part of the published runtime, but they should still be minimized and kept maintained.

## Decision

1. Build `src/**` with `tsc -p tsconfig.build.json`; do not use `tsup` or `tsdown`.
2. Keep the published artifact as ESM with a Node 22+ engine. `dist/cli.js` carries a shebang and is executable.
3. Treat zero runtime dependencies as the target. Do not add a runtime dependency without an ADR that explains why a Node built-in or a small internal module is insufficient.
4. Remove runtime dependencies in this order, each as a separately reviewable change:
   - `picocolors`: internal ANSI color helper.
   - `commander`: Node `util.parseArgs` or a small internal command parser.
   - `picomatch`: Node `path.matchesGlob` plus a small dotfile fallback if needed.
   - `zod`: hand-written validators for the Vouch schemas.
   - `yaml`: the hardest; either a tested internal subset parser or a deliberate JSON-first configuration migration.
5. Keep development-only tooling out of the runtime package. Prefer Node built-ins for tests and scripts where they are sufficient.

## Consequences

- The build no longer depends on a deprecated package.
- The published tarball contains multiple ESM files instead of one bundled file; this is acceptable because the package includes `dist/**` and Node resolves the relative imports.
- Removing `commander`, `picocolors`, and `picomatch` is low-to-medium risk. Removing `zod` and `yaml` requires a larger, separately reviewed change.
- Until the removal is complete, the project must not claim “zero dependencies”; it can claim “no deprecated build tool and a zero-runtime-dependency target.”
- The next release identity must record the new `dist/cli.js` hash and package contents.

## Verification

- `npm run ci`
- `npm run smoke`
- `npm pack` and install the tarball in a clean directory; `vouch --version` must work.
- `vouch validate`, `run`, `gate`, `review`, and `verify` on the Vouch repository.

## Unresolved

- Whether to ship a single-file binary later with Node SEA/Bun.
- Whether `yaml` can be replaced without a configuration-format migration.
- Whether `zod` can be replaced with hand-written validators without losing error quality.
- Whether the test runner should move from Vitest to `node:test`.
