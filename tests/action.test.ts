import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseYamlDocument } from "../src/core/yaml.js";

describe("action.yml", () => {
  it("parses and contains the expected steps", () => {
    const raw = readFileSync(join(process.cwd(), "action.yml"), "utf8");
    const action = parseYamlDocument(raw) as {
      runs?: {
        using?: string;
        steps?: Array<{ name?: string; run?: string }>;
      };
    };

    expect(action.runs?.using).toBe("composite");
    const steps = action.runs?.steps ?? [];
    const names = steps.map((step) => step.name);
    expect(names).toContain("Resolve base");
    expect(names).toContain("Run claims");
    expect(names).toContain("Validate signing inputs");
    expect(names).toContain("Sign evidence");
    expect(names).toContain("Gate evidence");
    expect(names).toContain("Comment on pull request");
    const resolve = steps.find((step) => step.name === "Resolve base");
    expect(resolve?.run).toContain("git merge-base");
    const gate = steps.find((step) => step.name === "Gate evidence");
    expect(gate?.run).toContain("--expect-base");
    expect(gate?.run).toContain("--signature");
    expect(gate?.run).toContain("--require-signature");
    const sign = steps.find((step) => step.name === "Sign evidence");
    expect(sign?.run).toContain("vouch sign");
    expect(sign?.run).toContain("vouch-signing.pem");
    expect(raw).toContain("steps.base.outputs.sha");
    expect(raw).toContain("BASE_SHA=");
    expect(raw).toContain("cannot resolve merge-base");
    expect(raw).toContain("task:");
    expect(raw).toContain(".vouch/evidence.json");
    expect(raw).toContain(".vouch/evidence.sig.json");
    expect(raw).toContain("sign-key:");
    expect(raw).toContain("trust-key:");
    expect(raw).toContain("require-signature:");
    expect(raw).toContain(".vouch/gate.json");
    expect(raw).toContain(".vouch/REVIEW.md");
    expect(raw).toContain("always()");
  });
});
