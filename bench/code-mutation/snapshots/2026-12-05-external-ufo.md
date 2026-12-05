# External pilot — `unjs/ufo` PR #335

**Status:** local pilot. No upstream branch, PR, or policy was modified or pushed.

| Field             | Value                                               |
| ----------------- | --------------------------------------------------- |
| Repository        | `unjs/ufo`                                          |
| PR                | #335 — `fix(withoutBase): collapse leading slashes` |
| Base              | `a7b94e6`                                           |
| PR head           | `5ec83b2`                                           |
| Local test commit | `f179940` (temp clone only)                         |
| Adapter           | `be89219`                                           |
| Source            | `src/utils.ts`                                      |
| Tests             | `test/base.test.ts`                                 |

## Result

| Run              | Mutants | Killed | Survived | No coverage | Timeouts | Verdict                    | Time |
| ---------------- | ------: | -----: | -------: | ----------: | -------: | -------------------------- | ---: |
| PR head          |       5 |      4 |        1 |           0 |        0 | fail (`MUTATION_SURVIVED`) |   6s |
| Local test added |       5 |      5 |        0 |           0 |        0 | pass (`OK`)                |   6s |

The survivor was the anchored regex on the security fix:

```text
src/utils.ts:333  replace(/^\/+/, "")
  -> replace(/\/+/, "")  survived
```

## Why it matters

The existing tests cover leading slashes in paths, but not a query string containing a protocol-relative sequence. With the changed code:

```text
withoutBase("/legacy?next=//evil.com", "/legacy")
  expected: "/?next=//evil.com"
  mutant:   "/?next=evil.com"
```

The unanchored regex removes the double slash inside the query, silently changing the URL. The PR tests did not distinguish the two implementations.

The local test addition:

```ts
{ base: "/legacy", input: "/legacy?next=//evil.com", out: "/?next=//evil.com" }
```

was added only to the temporary clone (`f179940`). It raised the test count from 36 to 37 and killed the survivor. The patch is preserved in [`2026-12-05-external-ufo/test-change.patch`](2026-12-05-external-ufo/test-change.patch).

## Evidence

- [`before/`](2026-12-05-external-ufo/before/) — raw Stryker report, config, evidence, manifest
- [`after/`](2026-12-05-external-ufo/after/) — same after the local test
- `test-change.patch` — the only local test change

Both manifests record the adapter commit, external base/head, Node/Stryker/Vitest versions, and SHA-256 hashes for the diff, config, raw report, evidence, and adjudications. This snapshot was regenerated after the 1-based location fix; the earlier line was one too high.

## Reproduce

```bash
git clone https://github.com/unjs/ufo.git /tmp/ufo-pilot
cd /tmp/ufo-pilot
git fetch origin pull/335/head:pr335
git checkout pr335
corepack pnpm install --frozen-lockfile
corepack pnpm exec vitest run test/base.test.ts

# Install Stryker/Vitest runner/TypeScript 5 in the temporary clone only.
corepack pnpm add -D @stryker-mutator/core@10.1.1 \
  @stryker-mutator/vitest-runner@10.1.1 typescript@5.9.3
git checkout -- package.json pnpm-lock.yaml

node /path/to/vouch-gate/bench/code-mutation/diff-scoped.mjs \
  --root /tmp/ufo-pilot --base a7b94e6 \
  --source src/utils.ts --tests test/base.test.ts
```

## Limits

- One PR, one file, five mutants. This is a pilot, not a benchmark.
- The local test addition was not proposed upstream; that is a separate decision.
- The survivor is a missing test, not a production defect in the PR.
