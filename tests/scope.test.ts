import { describe, expect, it } from "vitest";
import { evaluateScope } from "../src/core/scope.js";

describe("evaluateScope", () => {
  it("allows matching files", () => {
    const result = evaluateScope(["src/a.ts", "tests/a.test.ts"], {
      allow: ["src/**", "tests/**"],
      deny: [],
    });
    expect(result.violations).toEqual([]);
  });

  it("flags files outside the allow list", () => {
    const result = evaluateScope(["README.md"], {
      allow: ["src/**"],
      deny: [],
    });
    expect(result.violations).toEqual([
      { path: "README.md", reason: "outside the allowed scope" },
    ]);
  });

  it("gives deny precedence over allow", () => {
    const result = evaluateScope(["src/billing/secret.ts"], {
      allow: ["src/**"],
      deny: ["src/billing/**"],
    });
    expect(result.violations).toEqual([
      { path: "src/billing/secret.ts", reason: "matches a denied path" },
    ]);
  });
});
