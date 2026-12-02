import assert from "node:assert/strict";
import test from "node:test";
import { formatLabel } from "../src/format.mjs";

// @vouch claim=EXAMPLE-001 severity=blocker statement="formatLabel trims leading and trailing whitespace." test="trims whitespace"
test("trims whitespace", () => {
  assert.equal(formatLabel("  Hola  "), "Hola");
});
