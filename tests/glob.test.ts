import { describe, expect, it } from "vitest";
import { isMatch, matchesAny } from "../src/core/glob.js";

describe("scope globs", () => {
  it("matches recursive and single-segment patterns", () => {
    expect(isMatch("src/a.ts", "src/**")).toBe(true);
    expect(isMatch("src/a/b.ts", "src/**")).toBe(true);
    expect(isMatch("src/a.ts", "*.ts")).toBe(false);
    expect(isMatch("a/b/c", "a/*/c")).toBe(true);
  });

  it("matches hidden paths with dot:true semantics", () => {
    expect(isMatch(".vouch/claims.yaml", ".vouch/**")).toBe(true);
    expect(isMatch("src/.hidden", "src/**")).toBe(true);
    expect(isMatch(".github/workflows/x.yml", ".github/workflows/**")).toBe(
      true,
    );
    expect(isMatch(".env", "*")).toBe(true);
  });

  it("supports deny matching and brace alternatives", () => {
    expect(matchesAny("src/billing/a.ts", ["src/billing/**"])).toBe(true);
    expect(isMatch("a/b", "a/{b,c}")).toBe(true);
  });
});
