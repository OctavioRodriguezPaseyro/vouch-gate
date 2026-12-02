import { readFileSync } from "node:fs";
import { join } from "node:path";
import YAML from "yaml";
import { describe, expect, it } from "vitest";

describe("action.yml", () => {
  it("parses and contains the expected steps", () => {
    const action = YAML.parse(
      readFileSync(join(process.cwd(), "action.yml"), "utf8"),
    ) as {
      runs?: { using?: string; steps?: Array<{ name?: string }> };
    };

    expect(action.runs?.using).toBe("composite");
    const names = (action.runs?.steps ?? []).map((step) => step.name);
    expect(names).toContain("Run claims");
    expect(names).toContain("Gate evidence");
    expect(names).toContain("Comment on pull request");
  });
});
