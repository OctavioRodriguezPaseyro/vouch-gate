import { describe, expect, it } from "vitest";
import { buildClaimGraph } from "../src/core/claim-graph.js";
import type { Claim } from "../src/schema/index.js";

const hashA = `sha256:${"a".repeat(64)}`;

const base: Claim = {
  id: "A",
  statement: "The system keeps the documented invariant.",
  severity: "blocker",
  owner: "human",
  always_run: true,
  check: "node check.mjs",
  timeout_seconds: 60,
  artifacts: [],
  tags: [],
};

function claim(overrides: Partial<Claim> = {}): Claim {
  return { ...base, ...overrides };
}

const claimA = claim({
  id: "A",
  sources: [
    {
      kind: "adr",
      relation: "derived_from",
      path: "docs/adr/0012.md",
      locator: "Decision",
      hash: hashA,
    },
    {
      kind: "test",
      relation: "verified_by",
      path: "src/auth.test.ts",
      locator: "rejects expired tokens",
      hash: hashA,
    },
    {
      kind: "code",
      relation: "implemented_in",
      path: "src/auth.ts",
      hash: hashA,
    },
  ],
  calibration: {
    good: "fixtures/good.json",
    cases: [{ name: "bad", bad: "fixtures/bad.json" }],
    runs: 1,
  },
  supersedes: ["B"],
});

const claimB = claim({ id: "B", check: "node other.mjs" });

describe("buildClaimGraph", () => {
  it("builds declared and derived relations", () => {
    const graph = buildClaimGraph([claimA, claimB]);
    const edges = graph.edges.map(
      (edge) => `${edge.from}--${edge.relation}-->${edge.to}:${edge.declared}`,
    );

    expect(edges).toContain(
      "claim:A--derived_from-->source:adr:docs/adr/0012.md#Decision:true",
    );
    expect(edges).toContain(
      "claim:A--verified_by-->source:test:src/auth.test.ts#rejects expired tokens:true",
    );
    expect(edges).toContain(
      "claim:A--implemented_in-->source:code:src/auth.ts:true",
    );
    expect(edges).toContain("claim:A--executed_by-->check:A:false");
    expect(edges).toContain(
      "claim:A--calibrated_by-->fixture:fixtures/good.json:false",
    );
    expect(edges).toContain(
      "claim:A--calibrated_by-->fixture:fixtures/bad.json:false",
    );
    expect(edges).toContain("claim:A--supersedes-->claim:B:true");
    expect(edges).toContain("claim:B--executed_by-->check:B:false");
  });

  it("normalizes legacy sources into graph edges", () => {
    const legacy = claim({
      source: {
        kind: "test",
        path: "src/legacy.test.ts",
        hash: hashA,
      },
      statement_source: {
        kind: "adr",
        path: "docs/adr/legacy.md",
        hash: hashA,
      },
    });
    const graph = buildClaimGraph([legacy]);
    const relations = graph.edges.map((edge) => edge.relation);

    expect(relations).toContain("derived_from");
    expect(relations).toContain("verified_by");
  });

  it("marks a missing supersedes target as a node", () => {
    const missing = claim({ id: "A", supersedes: ["MISSING"] });
    const graph = buildClaimGraph([missing]);
    const node = graph.nodes.find((item) => item.id === "claim:MISSING");

    expect(node).toMatchObject({ type: "claim", missing: true });
  });

  it("is deterministic and sorted", () => {
    const first = buildClaimGraph([claimB, claimA]);
    const second = buildClaimGraph([claimA, claimB]);

    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
    expect([...first.nodes].map((node) => node.id)).toEqual(
      first.nodes.map((node) => node.id).sort(),
    );
    expect(first.edges).toEqual(
      [...first.edges].sort((a, b) =>
        `${a.from}\u0000${a.to}\u0000${a.relation}`.localeCompare(
          `${b.from}\u0000${b.to}\u0000${b.relation}`,
        ),
      ),
    );
  });
});
