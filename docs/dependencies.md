# Dependency policy

**Guarantee:** the published `vouch-gate` package has zero runtime dependencies. Consumers need Node 22.5+ and nothing else. The CLI uses `path.matchesGlob`, added in Node 22.5.0.

## Runtime dependencies

There are none. `package.json` declares no `dependencies`, and the tarball installs only `vouch-gate`.

Removed: `picocolors` (replaced by `src/core/colors.ts`), `picomatch` (replaced by `src/core/glob.ts` on Node `path.matchesGlob`), `commander` (replaced by the small parser in `src/core/args.ts`), `zod` (replaced by the internal validators in `src/schema/validate.ts`), and `yaml` (replaced by the internal subset parser and emitter in `src/core/yaml.ts`). `tsup` was removed from the development build in favor of `tsc`.

## Development dependencies

Development tooling is not shipped to consumers, but it is still kept small and maintained.

| Tool         | Use                                            | Notes                                                                      |
| ------------ | ---------------------------------------------- | -------------------------------------------------------------------------- |
| `typescript` | Type checking and build                        | Required to compile the TypeScript source; build uses `tsc`, not a bundler |
| `vitest`     | Tests                                          | Candidate for `node:test` later                                            |
| `prettier`   | Formatting                                     | Development only                                                           |
| `tsx`        | Script runner for schemas and local commands   | Candidate for compiled scripts later                                       |
| `yaml`       | Existing `.vouch` and docs check scripts       | Development only; the CLI uses the internal parser                         |
| `ajv`        | JSON Schema compilation and fixture validation | Development only; not shipped in the runtime package                       |

`tsup` was removed because it is deprecated. `tsdown` was not adopted because it would replace one wrapper with another.

## JSON Schemas

The files in `schema/` are the frozen v1 wire contracts. They are checked in and reviewed like code. `npm run schema` compiles every file with Ajv draft 2020-12, validates a valid and an invalid fixture per format, and checks the top-level `properties`/`additionalProperties: false` shape. `tests/schema-parity.test.ts` pins the fields that must match the TypeScript validators. Runtime validation lives in `src/schema/validate.ts` and the per-format validators, so the package does not need a schema library at runtime.

## YAML subset

The internal parser supports the YAML used by Vouch configuration: block mappings and sequences, flow sequences and mappings, plain and quoted scalars, comments, and literal or folded block scalars. Anchors, aliases, tags, and multiple documents are not supported. The parser is covered by repository fixtures and a differential comparison against the `yaml` package during development.

## Rules

1. Prefer a Node built-in before adding a dependency.
2. Prefer a small internal module over a dependency when the required surface is narrow.
3. Do not add a deprecated package, even as a development dependency.
4. A new runtime dependency requires an ADR explaining why a built-in or internal implementation is insufficient.
5. A dependency removal must be a separate reviewable change with tests.
6. Keep `dependencies` empty. The package may claim zero runtime dependencies only while that stays true.
7. Do not confuse runtime dependencies with development tooling.

## Verification for a removal

- `npm run ci`
- `npm run smoke`
- `npm pack` and install the tarball in a clean directory
- Confirm the installed tree contains only `vouch-gate`
- `vouch --version`
- `vouch validate`, `run`, `gate`, `review`, and `verify`

## Current build

`npm run build` runs the TypeScript compiler with `tsconfig.build.json`, cleans `dist`, and makes `dist/cli.js` executable. The published package includes the compiled ESM tree because relative imports are resolved by Node.
