import assert from "node:assert/strict";
import test from "node:test";
import { totalSessions } from "../src/report.mjs";

test("sums integer sessions", () => {
  assert.equal(totalSessions([{ sessions: 10 }, { sessions: 20 }]), 30);
});
