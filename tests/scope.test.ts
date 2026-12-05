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

  it("normalizes Windows separators", () => {
    const result = evaluateScope(["src\\a.ts"], {
      allow: ["src/**"],
      deny: [],
    });
    expect(result.actual).toEqual(["src/a.ts"]);
    expect(result.violations).toEqual([]);
  });

  it("allows a file when a deny list is configured but does not match", () => {
    const result = evaluateScope(["src/a.ts"], {
      allow: ["src/**"],
      deny: ["src/billing/**"],
    });
    expect(result.violations).toEqual([]);
  });

  it("sorts the actual file list", () => {
    const result = evaluateScope(["src/b.ts", "src/a.ts"], {
      allow: ["src/**"],
      deny: [],
    });
    expect(result.actual).toEqual(["src/a.ts", "src/b.ts"]);
  });
});
