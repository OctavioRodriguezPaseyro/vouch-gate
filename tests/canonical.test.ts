import { describe, expect, it } from "vitest";
import { canonicalJson } from "../src/core/canonical.js";
import { hashObject } from "../src/core/hash.js";

describe("canonicalJson", () => {
  it("sorts object keys deterministically", () => {
    expect(canonicalJson({ b: 2, a: 1 })).toBe('{"a":1,"b":2}');
    expect(canonicalJson({ a: 1, b: 2 })).toBe('{"a":1,"b":2}');
  });

  it("preserves array order", () => {
    expect(canonicalJson([3, 1, 2])).toBe("[3,1,2]");
  });

  it("drops undefined object values", () => {
    expect(canonicalJson({ a: 1, b: undefined })).toBe('{"a":1}');
  });

  it("produces stable hashes", () => {
    expect(hashObject({ b: 2, a: 1 })).toBe(hashObject({ a: 1, b: 2 }));
  });

  it("handles primitive values", () => {
    expect(canonicalJson(null)).toBe("null");
    expect(canonicalJson(true)).toBe("true");
    expect(canonicalJson(false)).toBe("false");
    expect(canonicalJson(42)).toBe("42");
    expect(canonicalJson('a"b')).toBe('"a\\"b"');
  });

  it("sorts nested objects and arrays of objects", () => {
    expect(canonicalJson({ b: { d: 4, c: 3 }, a: [2, { f: 6, e: 5 }] })).toBe(
      '{"a":[2,{"e":5,"f":6}],"b":{"c":3,"d":4}}',
    );
  });

  it("handles empty objects and arrays", () => {
    expect(canonicalJson({})).toBe("{}");
    expect(canonicalJson([])).toBe("[]");
  });

  it("rejects undefined and non-finite numbers", () => {
    expect(() => canonicalJson(undefined)).toThrow(/type undefined/);
    expect(() => canonicalJson(Number.NaN)).toThrow(/non-finite/);
    expect(() => canonicalJson(Number.POSITIVE_INFINITY)).toThrow(/non-finite/);
  });
});
