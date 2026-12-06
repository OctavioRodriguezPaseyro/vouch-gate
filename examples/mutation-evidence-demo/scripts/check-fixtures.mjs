import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const check = join(root, "scripts", "mutation-check.mjs");
const fixtures = join(root, "mutation", "fixtures");
const policy = join(root, "mutation", "policy.json");
const advisory = join(root, "mutation", "policy-advisory.json");

function run(fixture, policyPath = policy) {
  const result = spawnSync(process.execPath, [check], {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      VOUCH_FIXTURE: join(fixtures, fixture),
      VOUCH_MUTATION_POLICY: policyPath,
    },
  });
  return {
    exit: result.status,
    result: JSON.parse(result.stdout),
  };
}

const cases = [
  ["good.json", "pass", "OK", policy, 0],
  ["bad-survivor.json", "fail", "MUTATION_SURVIVOR", policy, 1],
  ["no-coverage.json", "fail", "MUTATION_NO_COVERAGE", policy, 1],
  ["timeout.json", "error", "MUTATION_TIMEOUT", policy, 2],
  ["indeterminate.json", "fail", "MUTATION_INDETERMINATE", policy, 1],
  ["indeterminate.json", "pass", "OK", advisory, 0],
  ["out-of-scope.json", "pass", "OK", policy, 0],
  ["tampered-survivor.json", "error", "MUTATION_ANCHOR_MISMATCH", policy, 2],
  ["corrupt.json", "error", "MUTATION_ANCHOR_MISMATCH", policy, 2],
];

for (const [fixture, status, code, policyPath, exit] of cases) {
  const actual = run(fixture, policyPath);
  assert.equal(actual.exit, exit, `${fixture} exit`);
  assert.equal(actual.result.status, status, `${fixture} status`);
  assert.equal(actual.result.code, code, `${fixture} code`);
  assert.equal(
    actual.result.details.adjudication_source,
    fixture === "corrupt.json" || fixture === "tampered-survivor.json"
      ? "unknown"
      : "provisional_ai",
    `${fixture} provenance`,
  );
  console.log(`ok ${fixture} -> ${status}/${code}`);
}

const good = JSON.parse(readFileSync(join(fixtures, "good.json"), "utf8"));
assert.equal(good.adjudication.human_calibration, "pending");
assert.equal(good.adjudication.status, "provisional");
console.log("check fixtures: ok");
