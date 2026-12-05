# Dependency policy

**Goal:** zero mandatory runtime dependencies. Consumers should need Node 22+ and nothing else.

## Runtime dependencies

These are shipped with `vouch-gate`. The target is to remove all of them.

| Dependency  | Current use                       | Removal path                                                     | Status         |
| ----------- | --------------------------------- | ---------------------------------------------------------------- | -------------- |
| `commander` | CLI parsing                       | Node `util.parseArgs` or a small internal parser                 | Planned        |
| `picomatch` | Scope globs                       | Node `path.matchesGlob` plus a dotfile fallback                  | Planned        |
| `zod`       | Schema validation                 | Hand-written validators for claims, change, policy, and evidence | Planned        |
| `yaml`      | Config and evidence serialization | Internal subset parser or JSON-first migration                   | Hardest; later |

Until the table is empty, do not claim “zero dependencies.” Claim “zero-runtime-dependency target.”

Removed: `picocolors` (replaced by `src/core/colors.ts`) and `picomatch` (replaced by `src/core/glob.ts` on Node `path.matchesGlob`). `tsup` was removed from the development build in favor of `tsc`.

## Development dependencies

Development tooling is not shipped to consumers, but it is still kept small and maintained.

| Tool         | Use                                                    | Notes                                                                      |
| ------------ | ------------------------------------------------------ | -------------------------------------------------------------------------- |
| `typescript` | Type checking and build                                | Required to compile the TypeScript source; build uses `tsc`, not a bundler |
| `vitest`     | Tests                                                  | Candidate for `node:test` later                                            |
| `prettier`   | Formatting                                             | Development only                                                           |
| `tsx`        | Script runner for schema generation and local commands | Candidate for compiled scripts later                                       |

`tsup` was removed because it is deprecated. `tsdown` was not adopted because it would replace one wrapper with another.

## Rules

1. Prefer a Node built-in before adding a dependency.
2. Prefer a small internal module over a dependency when the required surface is narrow.
3. Do not add a deprecated package, even as a development dependency.
4. A new runtime dependency requires an ADR explaining why a built-in or internal implementation is insufficient.
5. A dependency removal must be a separate reviewable change with tests.
6. Do not claim zero dependencies until the runtime table is empty.
7. Do not confuse runtime dependencies with development tooling.

## Verification for a removal

- `npm run ci`
- `npm run smoke`
- `npm pack` and install the tarball in a clean directory
- `vouch --version`
- `vouch validate`, `run`, `gate`, `review`, and `verify`

## Current build

`npm run build` runs the TypeScript compiler with `tsconfig.build.json`, cleans `dist`, and makes `dist/cli.js` executable. The published package includes the compiled ESM tree because relative imports are resolved by Node.
