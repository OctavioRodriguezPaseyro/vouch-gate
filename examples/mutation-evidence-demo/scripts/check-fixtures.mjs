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
  ["good.json", "pass", "OK", policy, 0, "provisional_ai"],
  [
    "bad-survivor.json",
    "fail",
    "MUTATION_SURVIVOR",
    policy,
    1,
    "provisional_ai",
  ],
  [
    "no-coverage.json",
    "fail",
    "MUTATION_NO_COVERAGE",
    policy,
    1,
    "provisional_ai",
  ],
  ["timeout.json", "error", "MUTATION_TIMEOUT", policy, 2, "provisional_ai"],
  [
    "indeterminate.json",
    "fail",
    "MUTATION_INDETERMINATE",
    policy,
    1,
    "provisional_ai",
  ],
  ["indeterminate.json", "pass", "OK", advisory, 0, "provisional_ai"],
  ["out-of-scope.json", "pass", "OK", policy, 0, "provisional_ai"],
  [
    "tampered-survivor.json",
    "error",
    "MUTATION_ANCHOR_MISMATCH",
    policy,
    2,
    "unknown",
  ],
  [
    "environment-mismatch.json",
    "error",
    "MUTATION_ENVIRONMENT_MISMATCH",
    policy,
    2,
    "unknown",
  ],
  [
    "semantic-digest-mismatch.json",
    "error",
    "MUTATION_SEMANTIC_DIGEST_MISMATCH",
    policy,
    2,
    "unknown",
  ],
  [
    "fingerprint-collision.json",
    "error",
    "MUTATION_FINGERPRINT_COLLISION",
    policy,
    2,
    "unknown",
  ],
  ["corrupt.json", "error", "MUTATION_ANCHOR_MISMATCH", policy, 2, "unknown"],
];

for (const [fixture, status, code, policyPath, exit, source] of cases) {
  const actual = run(fixture, policyPath);
  assert.equal(actual.exit, exit, `${fixture} exit`);
  assert.equal(actual.result.status, status, `${fixture} status`);
  assert.equal(actual.result.code, code, `${fixture} code`);
  assert.equal(
    actual.result.details.adjudication_source,
    source,
    `${fixture} provenance`,
  );
  console.log(`ok ${fixture} -> ${status}/${code}`);
}

const good = JSON.parse(readFileSync(join(fixtures, "good.json"), "utf8"));
assert.equal(good.schema_version, "0.2");
assert.equal(good.adjudication.human_calibration, "pending");
assert.equal(good.adjudication.status, "provisional");
assert.equal(typeof good.execution.execution_id, "string");
assert.equal(typeof good.integrity.semantic_digest, "string");
assert.equal(good.producer.adapter_dirty, false);
assert.ok(good.subject.tests.length > 0);

const timeout = run("timeout.json");
assert.equal(timeout.result.details.mutation_policy_result.status, "pass");
assert.equal(
  timeout.result.details.execution_completeness.status,
  "incomplete",
);
const bad = run("bad-survivor.json");
assert.equal(bad.result.details.mutation_policy_result.status, "fail");
assert.equal(bad.result.details.execution_completeness.status, "complete");
const noCoverage = run("no-coverage.json");
assert.equal(noCoverage.result.details.mutation_policy_result.status, "fail");
assert.equal(
  noCoverage.result.details.execution_completeness.status,
  "incomplete",
);
console.log("check fixtures: ok");
