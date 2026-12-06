import assert from "node:assert/strict";
import { test } from "node:test";
import { formatLabel } from "../src/format.mjs";

test("trims surrounding whitespace", () => {
  assert.equal(formatLabel("  hello  "), "hello");
});

test("collapses internal whitespace", () => {
  assert.equal(formatLabel("hello   world"), "hello world");
});
