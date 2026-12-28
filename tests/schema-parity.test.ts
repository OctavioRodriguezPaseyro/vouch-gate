import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

type SchemaNode = {
  additionalProperties?: unknown;
  properties?: Record<string, SchemaNode>;
  items?: SchemaNode;
  required?: string[];
};

function schema(name: string): SchemaNode {
  return JSON.parse(
    readFileSync(join(process.cwd(), "schema", name), "utf8"),
  ) as SchemaNode;
}

function node(value: SchemaNode | undefined): SchemaNode {
  if (!value) throw new Error("missing schema node");
  return value;
}

describe("JSON schema parity", () => {
  it("keeps evidence fields aligned with the TypeScript bundle", () => {
    const evidence = schema("evidence.schema.json");
    expect(evidence.additionalProperties).toBe(false);
    const props = evidence.properties ?? {};
    expect(Object.keys(props)).toEqual(
      expect.arrayContaining(["policy_hash", "vouch_version", "claim_inputs"]),
    );

    const input = node(node(props.claim_inputs).items).properties ?? {};
    expect(Object.keys(input)).toEqual(
      expect.arrayContaining(["claim_id", "path", "sha256"]),
    );
  });

  it("requires the strict claim fields and source hashes", () => {
    const claims = schema("claims.schema.json");
    expect(claims.additionalProperties).toBe(false);
    const claim = node(node(claims.properties?.claims).items);
    expect(claim.required).toEqual(
      expect.arrayContaining(["severity", "owner", "always_run"]),
    );

    const source = node(claim.properties?.source);
    expect(source.required).toEqual(expect.arrayContaining(["path", "hash"]));
    expect(source.additionalProperties).toBe(false);
    const sources = node(claim.properties?.sources);
    const sourceItem = node(sources.items);
    expect(sourceItem.required).toEqual(
      expect.arrayContaining(["path", "relation", "hash"]),
    );
  });

  it("rejects unknown keys at the root of change and policy", () => {
    expect(schema("change.schema.json").additionalProperties).toBe(false);
    expect(schema("policy.schema.json").additionalProperties).toBe(false);
  });

  it("accepts scope and budget waivers in the evidence bundle schema", async () => {
    const { Ajv2020 } = await import("ajv/dist/2020.js");
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    const validate = ajv.compile(
      JSON.parse(
        readFileSync(
          join(process.cwd(), "schema", "evidence.schema.json"),
          "utf8",
        ),
      ),
    );
    const fixture = JSON.parse(
      readFileSync(
        join(
          process.cwd(),
          "tests",
          "fixtures",
          "schema",
          "evidence.valid.json",
        ),
        "utf8",
      ),
    ) as { waivers: unknown[] };
    fixture.waivers = [
      {
        id: "W-SCOPE",
        kind: "scope",
        paths: ["src/**"],
        reason: "Approved scope exception.",
        approver: "owner",
        created_at: "2026-12-27T00:00:00Z",
        expires_at: "2027-01-03T00:00:00Z",
        status: "applied",
      },
      {
        id: "W-BUDGET",
        kind: "budget",
        commit: "0123456789abcdef",
        budget: "docs",
        max_changed_lines: 3000,
        reason: "Approved docs exception.",
        approver: "owner",
        created_at: "2026-12-27T00:00:00Z",
        expires_at: "2027-01-03T00:00:00Z",
        status: "unused",
      },
    ];
    expect(validate(fixture)).toBe(true);
  });
});
