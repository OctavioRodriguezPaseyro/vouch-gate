import { describe, expect, it } from "vitest";
import { normalizeClaimSources } from "../src/core/claim-sources.js";
import type { Claim } from "../src/schema/index.js";

const hashA = `sha256:${"a".repeat(64)}`;
const hashB = `sha256:${"b".repeat(64)}`;

const base: Claim = {
  id: "C1",
  statement: "The system keeps the documented invariant.",
  severity: "blocker",
  owner: "human",
  always_run: true,
  check: "true",
  timeout_seconds: 60,
  artifacts: [],
  tags: [],
};

function claim(overrides: Partial<Claim> = {}): Claim {
  return { ...base, ...overrides };
}

describe("normalizeClaimSources", () => {
  it("normalizes legacy source and statement_source", () => {
    const result = normalizeClaimSources(
      claim({
        source: {
          kind: "test",
          path: "src\\auth.test.ts",
          locator: "rejects expired tokens",
          hash: hashA,
        },
        statement_source: {
          kind: "adr",
          path: "docs/adr/0012.md",
          locator: "Decision",
          hash: hashB,
        },
      }),
    );

    expect(result.conflicts).toEqual([]);
    expect(result.sources).toEqual([
      {
        kind: "adr",
        relation: "derived_from",
        path: "docs/adr/0012.md",
        locator: "Decision",
        hash: hashB,
      },
      {
        kind: "test",
        relation: "verified_by",
        path: "src/auth.test.ts",
        locator: "rejects expired tokens",
        hash: hashA,
      },
    ]);
  });

  it("deduplicates an explicit source that matches the legacy source", () => {
    const source = {
      kind: "test" as const,
      relation: "verified_by" as const,
      path: "src/auth.test.ts",
      locator: "rejects expired tokens",
      hash: hashA,
    };
    const result = normalizeClaimSources(
      claim({
        sources: [source],
        source: {
          kind: "test",
          path: "src/auth.test.ts",
          locator: "rejects expired tokens",
          hash: hashA,
        },
      }),
    );

    expect(result.sources).toHaveLength(1);
    expect(result.conflicts).toEqual([]);
  });

  it("reports a legacy statement conflict instead of silently choosing", () => {
    const result = normalizeClaimSources(
      claim({
        sources: [
          {
            kind: "adr",
            relation: "derived_from",
            path: "docs/adr/new.md",
            hash: hashA,
          },
        ],
        statement_source: {
          kind: "adr",
          path: "docs/adr/old.md",
          hash: hashB,
        },
      }),
    );

    expect(
      result.conflicts.some(
        (item) => item.code === "LEGACY_STATEMENT_CONFLICT",
      ),
    ).toBe(true);
    expect(result.sources).toHaveLength(2);
  });

  it("keeps a legacy source with a different locator as an additional relation", () => {
    const result = normalizeClaimSources(
      claim({
        sources: [
          {
            kind: "test",
            relation: "verified_by",
            path: "src/auth.test.ts",
            locator: "explicit test",
            hash: hashA,
          },
        ],
        source: {
          kind: "test",
          path: "src/auth.test.ts",
          locator: "legacy test",
          hash: hashB,
        },
      }),
    );

    expect(result.conflicts).toEqual([]);
    expect(result.sources).toHaveLength(2);
  });

  it("reports duplicate explicit sources with conflicting hashes", () => {
    const result = normalizeClaimSources(
      claim({
        sources: [
          {
            kind: "code",
            relation: "implemented_in",
            path: "src/auth.ts",
            hash: hashA,
          },
          {
            kind: "code",
            relation: "implemented_in",
            path: "src/auth.ts",
            hash: hashB,
          },
        ],
      }),
    );

    expect(
      result.conflicts.some(
        (item) => item.code === "DUPLICATE_SOURCE_CONFLICT",
      ),
    ).toBe(true);
  });
});
