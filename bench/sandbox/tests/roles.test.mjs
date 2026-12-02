import assert from "node:assert/strict";
import test from "node:test";
import { validateRole, validateRoles } from "../src/roles.mjs";

const valid = {
  id: "r1",
  validFrom: "2020-01-01",
  precision: "DAY",
  source: "sheet-1",
};

test("accepts a valid role", () => {
  assert.deepEqual(validateRole(valid), []);
});

test("rejects a missing id", () => {
  assert.ok(validateRole({ ...valid, id: "" }).includes("id is required"));
});

test("rejects duplicate ids", () => {
  assert.equal(validateRoles([valid, { ...valid }]).length, 1);
});
