# ADR 0012 — Build with tsc and zero runtime dependencies

**Status:** accepted; zero runtime dependencies achieved
**Date:** 2026-12-05

## Context

`tsup` is deprecated. Depending on it adds a build tool that upstream no longer maintains. The project already requires TypeScript for type checking, so using the TypeScript compiler for the build removes one deprecated dependency without adding `tsdown` or another wrapper.

Separately, the runtime dependency set was larger than the project wants: `commander`, `picocolors`, `picomatch`, `yaml`, and `zod` were shipped to every consumer. The target is **zero mandatory runtime dependencies**. Development tooling is a separate concern: TypeScript, Vitest, Prettier, `tsx`, and the legacy check-script use of `yaml` are not part of the published runtime, but they should still be minimized and kept maintained.

## Decision

1. Build `src/**` with `tsc -p tsconfig.build.json`; do not use `tsup` or `tsdown`.
2. Keep the published artifact as ESM with a Node 22+ engine. `dist/cli.js` carries a shebang and is executable.
3. Keep the published package at zero runtime dependencies. Do not add a runtime dependency without a new ADR that explains why a Node built-in or a small internal module is insufficient.
4. Runtime dependencies were removed as separately reviewable changes: `picocolors`, `commander`, `picomatch`, `zod`, and `yaml`. The CLI now uses internal ANSI, argument-parsing, glob, schema-validation, and YAML-subset modules.
5. Keep the JSON Schemas in `schema/` as checked-in wire contracts. `npm run schema` validates them; it does not regenerate them from a schema library.
6. Keep development-only tooling out of the runtime package. Prefer Node built-ins for tests and scripts where they are sufficient.

## Consequences

- The build no longer depends on a deprecated package.
- The published tarball contains multiple ESM files instead of one bundled file; this is acceptable because the package includes `dist/**` and Node resolves the relative imports.
- `picocolors` has been removed and replaced with an internal ANSI helper. `picomatch` has been removed and replaced with Node `path.matchesGlob` plus a dotfile fallback. `commander` has been removed and replaced with the small internal parser in `src/core/args.ts`. `zod` has been removed and replaced with internal validators in `src/schema/validate.ts`. `yaml` has been removed from the runtime and replaced with the internal subset parser and emitter in `src/core/yaml.ts`.
- The published package declares no `dependencies`; a clean install contains only `vouch-gate`.
- `yaml` remains a development dependency only for existing `.vouch` and docs check scripts that have not been migrated. It is not loaded by the CLI.
- The next release identity must record the new `dist/cli.js` hash and package contents.

## Verification

- `npm run ci`
- `npm run smoke`
- `npm pack` and install the tarball in a clean directory; `vouch --version` must work.
- `vouch validate`, `run`, `gate`, `review`, and `verify` on the Vouch repository.

## Unresolved

- Whether to ship a single-file binary later with Node SEA/Bun.
- Whether the test runner should move from Vitest to `node:test`.
