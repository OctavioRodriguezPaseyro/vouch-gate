import { describe, expect, it } from "vitest";
import { isMatch, matchesAny, validatePattern } from "../src/core/glob.js";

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

  it("returns false when there are no patterns", () => {
    expect(matchesAny("src/a.ts", [])).toBe(false);
  });

  it("matches any of several patterns", () => {
    expect(matchesAny("src/a.ts", ["tests/**", "src/**"])).toBe(true);
  });

  it("normalizes Windows separators", () => {
    expect(isMatch("src\\a.ts", "src/**")).toBe(true);
  });

  it("treats an empty pattern as non-matching", () => {
    expect(isMatch("a", "")).toBe(false);
  });

  it("accepts valid patterns during validation", () => {
    expect(() => validatePattern("src/**")).not.toThrow();
  });
});
