import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseYamlDocument, stringifyYaml } from "../src/core/yaml.js";

const root = process.cwd();

describe("internal YAML subset", () => {
  it("parses the repository claim, change, and policy files", () => {
    const claims = parseYamlDocument(
      readFileSync(join(root, ".vouch", "claims.yaml"), "utf8"),
    ) as {
      version: number;
      claims: Array<{ id: string; tags: string[]; calibration: unknown }>;
    };
    expect(claims.version).toBe(1);
    expect(claims.claims.length).toBe(7);
    expect(claims.claims[0]?.id).toBe("GATE-FAIL-CLOSED");
    expect(claims.claims[0]?.tags).toEqual(["meta", "gate"]);

    const change = parseYamlDocument(
      readFileSync(join(root, ".vouch", "change.yaml"), "utf8"),
    ) as { scope: { allow: string[] }; claims: string[] };
    expect(change.scope.allow).toContain("src/**");
    expect(change.claims).toContain("RELEASE-IDENTITY");

    const policy = parseYamlDocument(
      readFileSync(join(root, ".vouch", "policy.yaml"), "utf8"),
    ) as { limits: { max_files: number }; require: { severities: string[] } };
    expect(policy.limits.max_files).toBe(40);
    expect(policy.require.severities).toEqual(["blocker"]);
  });

  it("parses action.yml including block scalars and expressions", () => {
    const action = parseYamlDocument(
      readFileSync(join(root, "action.yml"), "utf8"),
    ) as {
      inputs: { version: { default: string } };
      runs: { steps: Array<{ name: string; run?: string }> };
    };
    expect(action.inputs.version.default).toBe(
      JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version,
    );
    const run = action.runs.steps.find((step) => step.name === "Run claims");
    expect(run?.run).toContain("vouch run");
    expect(run?.run).toContain("args+=(--base");
  });

  it("supports comments, quoted hashes, flow arrays, and nested maps", () => {
    const parsed = parseYamlDocument(`
# leading comment
version: 1
tags: [meta, "a # b"]
statement: "value # not a comment"
nested:
  - name: first
    values: [1, 2, 3]
  - name: second
    empty: ""
plain: value # trailing comment
`);
    expect(parsed).toEqual({
      version: 1,
      tags: ["meta", "a # b"],
      statement: "value # not a comment",
      nested: [
        { name: "first", values: [1, 2, 3] },
        { name: "second", empty: "" },
      ],
      plain: "value",
    });
  });

  it("parses flow collections on the following line with trailing commas", () => {
    const parsed = parseYamlDocument(`
failing:
  ["suite test a", "suite test b",]
mapping:
  {a: 1, b: 2,}
`);
    expect(parsed).toEqual({
      failing: ["suite test a", "suite test b"],
      mapping: { a: 1, b: 2 },
    });
  });

  it("round-trips the emitted claim structure", () => {
    const value = {
      version: 1,
      claims: [
        {
          id: "DEMO-001",
          statement: 'A statement with "quotes" and a # hash.',
          severity: "blocker",
          always_run: true,
          timeout_seconds: 120,
          artifacts: [],
          tags: ["meta", "demo"],
          calibration: {
            good: ".vouch/fixtures/demo/good.json",
            cases: [{ name: "bad", bad: ".vouch/fixtures/demo/bad.json" }],
          },
        },
      ],
    };
    expect(parseYamlDocument(stringifyYaml(value))).toEqual(value);
  });

  it("rejects tabs and inconsistent indentation", () => {
    expect(() => parseYamlDocument("a:\n\tb: 1\n")).toThrow(/tabs/);
    expect(() => parseYamlDocument("a:\n    b: 1\n  c: 2\n")).toThrow(
      /indentation/,
    );
  });
});
