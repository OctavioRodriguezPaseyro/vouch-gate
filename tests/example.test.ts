import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkClaimSources } from "../src/core/sources.js";
import { ClaimsFileSchema } from "../src/schema/index.js";
import { parseYamlText } from "../src/core/yaml.js";

describe("lean example", () => {
  it("keeps its claim lock in sync with its sources", () => {
    const root = join(process.cwd(), "examples", "lean");
    const claims = parseYamlText(
      readFileSync(join(root, ".vouch", "claims.yaml"), "utf8"),
      ClaimsFileSchema,
      "examples/lean/.vouch/claims.yaml",
    );
    expect(checkClaimSources(claims.claims, root)).toEqual([]);
  });
});
