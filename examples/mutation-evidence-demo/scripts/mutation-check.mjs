import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const reportPath =
  process.env.VOUCH_FIXTURE ?? join(root, "mutation", "evidence.json");
const policyPath =
  process.env.VOUCH_MUTATION_POLICY ?? join(root, "mutation", "policy.json");
const anchorPath =
  process.env.VOUCH_MUTATION_ANCHOR ??
  (process.env.VOUCH_FIXTURE
    ? process.env.VOUCH_FIXTURE.replace(/\.json$/, ".anchor.json")
    : join(root, ".vouch", "mutation-anchor.json"));

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const sha256File = (path) => sha256(readFileSync(join(root, path)));
const resultFile = process.env.VOUCH_RESULT_FILE;

function emit(result, exitCode) {
  const text = `${JSON.stringify(result, null, 2)}\n`;
  if (resultFile) writeFileSync(resultFile, text);
  else process.stdout.write(text);
  process.exit(exitCode);
}

function invalid(code, summary, details = {}) {
  emit(
    {
      status: "error",
      code,
      summary,
      details: { adjudication_source: "unknown", ...details },
    },
    2,
  );
}

function readJson(path, label) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    invalid(
      "MUTATION_REPORT_INVALID",
      `${label} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

if (!existsSync(reportPath)) {
  invalid(
    "MUTATION_REPORT_INVALID",
    `Mutation report not found: ${reportPath}`,
  );
}
const report = readJson(reportPath, "Mutation report");
const policy = readJson(policyPath, "Mutation policy");
const anchor = policy.require_anchor
  ? readJson(anchorPath, "Mutation anchor")
  : null;

if (report.schema_version !== "0.1") {
  invalid(
    "MUTATION_REPORT_INVALID",
    `Unsupported mutation evidence schema: ${report.schema_version}`,
  );
}
if (policy.schema_version !== "0.1") {
  invalid(
    "MUTATION_CONFIG_INVALID",
    `Unsupported mutation policy schema: ${policy.schema_version}`,
  );
}

if (policy.require_anchor) {
  if (anchor.schema_version !== "0.1") {
    invalid("MUTATION_ANCHOR_MISMATCH", "Mutation anchor schema is invalid.");
  }
  for (const [field, value] of [
    ["report_sha256", report.integrity?.report_sha256],
    ["adjudication_sha256", report.integrity?.adjudication_sha256],
    ["source_sha256", report.identity?.source_sha256],
    ["tests_sha256", report.identity?.tests_sha256],
    ["diff_sha256", report.identity?.diff_sha256],
  ]) {
    if (anchor[field] !== value) {
      invalid(
        "MUTATION_ANCHOR_MISMATCH",
        `Mutation anchor mismatch at ${field}.`,
      );
    }
  }
}

const adapter = report.adapter ?? {};
if (
  typeof adapter.name !== "string" ||
  typeof adapter.version !== "string" ||
  !adapter.config ||
  adapter.config_sha256 !== sha256(JSON.stringify(adapter.config))
) {
  invalid(
    "MUTATION_CONFIG_INVALID",
    "Adapter identity or config hash is invalid.",
  );
}

const identity = report.identity ?? {};
for (const [label, pathKey, hashKey] of [
  ["source", "source", "source_sha256"],
  ["tests", "tests", "tests_sha256"],
]) {
  if (
    typeof identity[pathKey] !== "string" ||
    typeof identity[hashKey] !== "string"
  ) {
    invalid("MUTATION_REPORT_INVALID", `Missing ${label} identity.`);
  }
  let actual;
  try {
    actual = sha256File(identity[pathKey]);
  } catch {
    invalid(
      "MUTATION_REPORT_INVALID",
      `${label} file is missing: ${identity[pathKey]}`,
    );
  }
  if (actual !== identity[hashKey]) {
    invalid(
      "MUTATION_HASH_MISMATCH",
      `${label} hash does not match the report.`,
    );
  }
}

if (policy.require_diff) {
  if (
    typeof identity.diff !== "string" ||
    typeof identity.diff_sha256 !== "string"
  ) {
    invalid("MUTATION_REPORT_INVALID", "Missing diff identity.");
  }
  let actual;
  try {
    actual = sha256File(identity.diff);
  } catch {
    invalid(
      "MUTATION_REPORT_INVALID",
      `Diff file is missing: ${identity.diff}`,
    );
  }
  if (actual !== identity.diff_sha256) {
    invalid("MUTATION_HASH_MISMATCH", "Diff hash does not match the report.");
  }
}

if (policy.require_commit) {
  if (typeof identity.commit !== "string" || identity.commit === "") {
    invalid(
      "MUTATION_REPORT_INVALID",
      "Commit identity is required by policy.",
    );
  }
  const head = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  });
  if (head.status !== 0 || head.stdout.trim() !== identity.commit) {
    invalid("MUTATION_COMMIT_MISMATCH", "Report commit does not match HEAD.");
  }
}

const adjudication = report.adjudication ?? {};
if (
  typeof adjudication.source !== "string" ||
  adjudication.source !== policy.require_adjudication_source
) {
  invalid(
    "MUTATION_CONFIG_INVALID",
    `Adjudication source must be ${policy.require_adjudication_source}.`,
  );
}
if (adjudication.status !== "provisional") {
  invalid(
    "MUTATION_CONFIG_INVALID",
    "Adjudication status must be provisional.",
  );
}
if (
  !Array.isArray(adjudication.reviewers) ||
  adjudication.reviewers.length === 0
) {
  invalid("MUTATION_CONFIG_INVALID", "Adjudication reviewers are required.");
}
if (
  typeof adjudication.agreement !== "object" ||
  adjudication.agreement === null ||
  typeof adjudication.agreement.behavior_change !== "object" ||
  typeof adjudication.agreement.contract_scope !== "object"
) {
  invalid("MUTATION_CONFIG_INVALID", "Adjudication agreement is incomplete.");
}
if (typeof adjudication.human_calibration !== "string") {
  invalid("MUTATION_CONFIG_INVALID", "Human calibration status is required.");
}
if (
  !adjudication.decisions ||
  typeof adjudication.decisions !== "object" ||
  Array.isArray(adjudication.decisions)
) {
  invalid("MUTATION_CONFIG_INVALID", "Adjudication decisions are missing.");
}

const mutants = report.execution?.mutants;
if (!Array.isArray(mutants) || mutants.length === 0) {
  invalid("MUTATION_REPORT_INVALID", "Mutation execution has no mutants.");
}
const ids = new Set();
for (const mutant of mutants) {
  if (typeof mutant.id !== "string" || ids.has(mutant.id)) {
    invalid("MUTATION_REPORT_INVALID", "Mutant ids must be unique strings.");
  }
  ids.add(mutant.id);
  if (
    typeof mutant.line !== "number" ||
    typeof mutant.mutator !== "string" ||
    typeof mutant.replacement !== "string" ||
    typeof mutant.status !== "string"
  ) {
    invalid("MUTATION_REPORT_INVALID", `Mutant ${mutant.id} is incomplete.`);
  }
}
for (const [id, decision] of Object.entries(adjudication.decisions)) {
  if (!ids.has(id)) {
    invalid(
      "MUTATION_CONFIG_INVALID",
      `Decision references unknown mutant ${id}.`,
    );
  }
  if (
    !["equivalent", "non_equivalent", "indeterminate"].includes(
      decision.behavior_change,
    ) ||
    !["in_scope", "out_of_scope", "indeterminate"].includes(
      decision.contract_scope,
    )
  ) {
    invalid("MUTATION_CONFIG_INVALID", `Decision ${id} is invalid.`);
  }
  if (
    decision.source !== "provisional_ai" ||
    !decision.reviewer_agreement ||
    typeof decision.reviewer_agreement.behavior_change !== "string" ||
    typeof decision.reviewer_agreement.contract_scope !== "string"
  ) {
    invalid("MUTATION_CONFIG_INVALID", `Decision ${id} lacks provenance.`);
  }
}

const adjudicationHash = sha256(JSON.stringify(adjudication));
if (report.integrity?.adjudication_sha256 !== adjudicationHash) {
  invalid(
    "MUTATION_HASH_MISMATCH",
    "Adjudication hash does not match the report.",
  );
}
const clone = structuredClone(report);
if (clone.integrity) delete clone.integrity.report_sha256;
if (report.integrity?.report_sha256 !== sha256(JSON.stringify(clone))) {
  invalid("MUTATION_HASH_MISMATCH", "Report hash does not match its contents.");
}

const recomputed = {
  mutants: mutants.length,
  killed: 0,
  survived: 0,
  no_coverage: 0,
  timeout: 0,
  error: 0,
};
for (const mutant of mutants) {
  switch (mutant.status) {
    case "Killed":
      recomputed.killed += 1;
      break;
    case "Survived":
      recomputed.survived += 1;
      break;
    case "NoCoverage":
      recomputed.no_coverage += 1;
      break;
    case "Timeout":
      recomputed.timeout += 1;
      break;
    default:
      recomputed.error += 1;
      break;
  }
}
for (const key of Object.keys(recomputed)) {
  if (report.execution.totals?.[key] !== recomputed[key]) {
    invalid("MUTATION_REPORT_INVALID", `Execution totals mismatch at ${key}.`);
  }
}
for (const key of ["behavior_change", "contract_scope"]) {
  if (
    adjudication.agreement[key].total !==
    Object.keys(adjudication.decisions).length
  ) {
    invalid("MUTATION_CONFIG_INVALID", `Agreement total mismatch at ${key}.`);
  }
}

const decisions = adjudication.decisions;
const errors = [];
const failures = [];
const unresolved = [];
const excluded = [];
const advisory = [];
for (const mutant of mutants) {
  const decision = decisions[mutant.id];
  if (mutant.status === "Killed" || mutant.status === "Ignored") continue;
  if (mutant.status === "NoCoverage") {
    if (policy.no_coverage === "error")
      errors.push(`MUTATION_NO_COVERAGE:${mutant.id}`);
    else failures.push(`MUTATION_NO_COVERAGE:${mutant.id}`);
    continue;
  }
  if (mutant.status === "Timeout") {
    errors.push(`MUTATION_TIMEOUT:${mutant.id}`);
    continue;
  }
  if (mutant.status !== "Survived") {
    errors.push(`MUTATION_REPORT_INVALID:${mutant.id}`);
    continue;
  }
  if (!decision) {
    unresolved.push(mutant.id);
    continue;
  }
  const agreed =
    decision.reviewer_agreement.behavior_change === "agreed" &&
    decision.reviewer_agreement.contract_scope === "agreed";
  if (decision.behavior_change === "equivalent") {
    if (!agreed) unresolved.push(mutant.id);
    else if (!policy.allow_equivalent)
      failures.push(`MUTATION_EQUIVALENT_NOT_ALLOWED:${mutant.id}`);
    continue;
  }
  if (decision.behavior_change === "non_equivalent") {
    if (!agreed) {
      unresolved.push(mutant.id);
      continue;
    }
    if (decision.contract_scope === "in_scope") {
      failures.push(`MUTATION_SURVIVOR:${mutant.id}`);
    } else if (decision.contract_scope === "out_of_scope") {
      if (policy.allow_out_of_scope) excluded.push(mutant.id);
      else failures.push(`MUTATION_OUT_OF_SCOPE_NOT_ALLOWED:${mutant.id}`);
    } else {
      unresolved.push(mutant.id);
    }
    continue;
  }
  unresolved.push(mutant.id);
}

for (const id of unresolved) {
  if (policy.indeterminate === "advisory") advisory.push(id);
  else failures.push(`MUTATION_INDETERMINATE:${id}`);
}

const counts = {
  ...recomputed,
  excluded: excluded.length,
  advisory: advisory.length,
  unresolved: unresolved.length,
};
const commonDetails = {
  adjudication_source: adjudication.source,
  adjudication_status: adjudication.status,
  human_calibration: adjudication.human_calibration,
  reviewers: adjudication.reviewers,
  agreement: adjudication.agreement,
  counts,
  excluded,
  advisory,
  unresolved,
  policy,
};

if (errors.length > 0) {
  emit(
    {
      status: "error",
      code: errors[0].split(":")[0],
      summary: `provisional_ai evidence is invalid: ${errors[0]}`,
      details: commonDetails,
    },
    2,
  );
}
if (failures.length > 0) {
  emit(
    {
      status: "fail",
      code: failures[0].split(":")[0],
      summary: `provisional_ai policy not met: ${failures.length} blocking finding(s); ${recomputed.killed} killed, ${recomputed.survived} survived.`,
      details: commonDetails,
    },
    1,
  );
}

emit(
  {
    status: "pass",
    code: "OK",
    summary: `provisional_ai policy met: ${recomputed.killed} killed, ${recomputed.survived} survived, ${excluded.length} out-of-scope, ${advisory.length} advisory. Human calibration pending.`,
    details: commonDetails,
  },
  0,
);
