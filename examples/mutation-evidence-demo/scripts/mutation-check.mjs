import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  EVIDENCE_SCHEMA_VERSION,
  canonicalTests,
  fingerprintCollisions,
  semanticDigest,
  sha256,
} from "./evidence-format.mjs";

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

function hashFileOrInvalid(path, label, code = "MUTATION_REPORT_INVALID") {
  try {
    return sha256File(path);
  } catch {
    invalid(code, `${label} file is missing: ${path}`);
  }
}

if (!existsSync(reportPath)) {
  invalid(
    "MUTATION_REPORT_INVALID",
    `Mutation report not found: ${reportPath}`,
  );
}
let reportText;
try {
  reportText = readFileSync(reportPath, "utf8");
} catch (error) {
  invalid(
    "MUTATION_REPORT_INVALID",
    `Mutation report is not readable: ${error instanceof Error ? error.message : String(error)}`,
  );
}
const report = (() => {
  try {
    return JSON.parse(reportText);
  } catch (error) {
    invalid(
      "MUTATION_REPORT_INVALID",
      `Mutation report is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
})();
const policy = readJson(policyPath, "Mutation policy");
const anchor = policy.require_anchor
  ? readJson(anchorPath, "Mutation anchor")
  : null;
const artifactSha = sha256(reportText);

if (report.schema_version !== EVIDENCE_SCHEMA_VERSION) {
  invalid(
    "MUTATION_REPORT_INVALID",
    `Unsupported mutation evidence schema: ${report.schema_version}`,
  );
}
if (policy.schema_version !== EVIDENCE_SCHEMA_VERSION) {
  invalid(
    "MUTATION_CONFIG_INVALID",
    `Unsupported mutation policy schema: ${policy.schema_version}`,
  );
}

if (policy.require_anchor) {
  if (anchor.schema_version !== EVIDENCE_SCHEMA_VERSION) {
    invalid("MUTATION_ANCHOR_MISMATCH", "Mutation anchor schema is invalid.");
  }
  for (const [field, value] of [
    ["artifact_sha256", artifactSha],
    ["report_sha256", report.integrity?.report_sha256],
    ["adjudication_sha256", report.integrity?.adjudication_sha256],
    ["semantic_digest", report.integrity?.semantic_digest],
    ["execution_id", report.execution?.execution_id],
    ["producer_adapter", report.producer?.adapter],
    ["producer_adapter_version", report.producer?.adapter_version],
    ["producer_adapter_commit", report.producer?.adapter_commit],
    ["producer_adapter_dirty", report.producer?.adapter_dirty],
    ["producer_config_sha256", report.producer?.config_sha256],
    ["producer_environment_sha256", report.producer?.environment_sha256],
    ["repository", report.subject?.repository],
    ["base_commit", report.subject?.base_commit],
    ["head_commit", report.subject?.head_commit],
    ["source_sha256", report.subject?.source_sha256],
    ["tests_sha256", report.subject?.tests_sha256],
    ["diff_sha256", report.subject?.diff_sha256],
  ]) {
    if (anchor[field] !== value) {
      invalid(
        "MUTATION_ANCHOR_MISMATCH",
        `Mutation anchor mismatch at ${field}.`,
      );
    }
  }
}

const producer = report.producer ?? {};
if (
  typeof producer.adapter !== "string" ||
  producer.adapter === "" ||
  typeof producer.adapter_version !== "string" ||
  producer.adapter_version === "" ||
  typeof producer.adapter_commit !== "string" ||
  producer.adapter_commit === "" ||
  typeof producer.adapter_dirty !== "boolean"
) {
  invalid(
    "MUTATION_CONFIG_INVALID",
    "Producer adapter identity is incomplete.",
  );
}
if (
  !producer.config ||
  typeof producer.config !== "object" ||
  Array.isArray(producer.config) ||
  typeof producer.config_sha256 !== "string" ||
  producer.config_sha256 !== sha256(JSON.stringify(producer.config))
) {
  invalid(
    "MUTATION_CONFIG_INVALID",
    "Producer config identity or hash is invalid.",
  );
}
if (
  !producer.environment ||
  typeof producer.environment !== "object" ||
  Array.isArray(producer.environment) ||
  typeof producer.environment_sha256 !== "string" ||
  producer.environment_sha256 !==
    sha256(JSON.stringify(producer.environment)) ||
  !Array.isArray(producer.environment.files)
) {
  invalid(
    "MUTATION_CONFIG_INVALID",
    "Producer environment identity or hash is invalid.",
  );
}
for (const file of producer.environment.files) {
  if (
    typeof file.path !== "string" ||
    file.path === "" ||
    typeof file.sha256 !== "string" ||
    typeof file.role !== "string"
  ) {
    invalid("MUTATION_CONFIG_INVALID", "Producer environment file is invalid.");
  }
  if (policy.require_environment) {
    const actual = hashFileOrInvalid(
      file.path,
      "Environment",
      "MUTATION_ENVIRONMENT_MISMATCH",
    );
    if (actual !== file.sha256) {
      invalid(
        "MUTATION_ENVIRONMENT_MISMATCH",
        `Environment file hash does not match the report: ${file.path}.`,
      );
    }
  }
}

const subject = report.subject ?? {};
for (const [key, label] of [
  ["repository", "repository"],
  ["base_commit", "base commit"],
  ["head_commit", "head commit"],
  ["source", "source"],
  ["source_sha256", "source hash"],
  ["tests_sha256", "tests hash"],
  ["diff", "diff"],
  ["diff_sha256", "diff hash"],
]) {
  if (typeof subject[key] !== "string" || subject[key] === "") {
    invalid("MUTATION_REPORT_INVALID", `Missing ${label} identity.`);
  }
}
if (!Array.isArray(subject.tests) || subject.tests.length === 0) {
  invalid("MUTATION_REPORT_INVALID", "Missing test file identities.");
}
for (const test of subject.tests) {
  if (
    typeof test.path !== "string" ||
    test.path === "" ||
    typeof test.sha256 !== "string"
  ) {
    invalid("MUTATION_REPORT_INVALID", "Test file identity is invalid.");
  }
}
const tests = canonicalTests(subject.tests);
if (subject.tests_sha256 !== sha256(JSON.stringify(tests))) {
  invalid(
    "MUTATION_HASH_MISMATCH",
    "Tests hash does not match the test file identities.",
  );
}
for (const test of tests) {
  const actual = hashFileOrInvalid(test.path, "Test");
  if (actual !== test.sha256) {
    invalid("MUTATION_HASH_MISMATCH", "Test hash does not match the report.");
  }
}

const sourceActual = hashFileOrInvalid(subject.source, "Source");
if (sourceActual !== subject.source_sha256) {
  invalid("MUTATION_HASH_MISMATCH", "Source hash does not match the report.");
}
const diffActual = hashFileOrInvalid(subject.diff, "Diff");
if (diffActual !== subject.diff_sha256) {
  invalid("MUTATION_HASH_MISMATCH", "Diff hash does not match the report.");
}

if (policy.require_commit) {
  const head = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  });
  if (head.status !== 0 || head.stdout.trim() !== subject.head_commit) {
    invalid(
      "MUTATION_COMMIT_MISMATCH",
      "Report subject commit does not match HEAD.",
    );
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

const execution = report.execution ?? {};
if (
  typeof execution.execution_id !== "string" ||
  execution.execution_id === "" ||
  typeof execution.runner !== "string"
) {
  invalid("MUTATION_REPORT_INVALID", "Execution identity is incomplete.");
}
const mutants = execution.mutants;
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
    typeof mutant.column !== "number" ||
    typeof mutant.end_line !== "number" ||
    typeof mutant.end_column !== "number" ||
    typeof mutant.mutator !== "string" ||
    typeof mutant.replacement !== "string" ||
    typeof mutant.status !== "string" ||
    typeof mutant.fingerprint !== "string" ||
    mutant.fingerprint === ""
  ) {
    invalid("MUTATION_REPORT_INVALID", `Mutant ${mutant.id} is incomplete.`);
  }
}
const collisions = fingerprintCollisions(mutants);
if (collisions.length > 0) {
  invalid(
    "MUTATION_FINGERPRINT_COLLISION",
    `Duplicate mutation fingerprints make adjudication ambiguous: ${collisions
      .map(
        (collision) =>
          `${collision.fingerprint} -> ${collision.ids.join(", ")}`,
      )
      .join("; ")}.`,
    { collisions },
  );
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

const expectedSemanticDigest = semanticDigest(report);
if (report.integrity?.semantic_digest !== expectedSemanticDigest) {
  invalid(
    "MUTATION_SEMANTIC_DIGEST_MISMATCH",
    "Semantic digest does not match the meaningful evidence content.",
  );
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
  ignored: 0,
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
    case "Ignored":
      recomputed.ignored += 1;
      break;
    default:
      recomputed.error += 1;
      break;
  }
}
for (const key of Object.keys(recomputed)) {
  if (execution.totals?.[key] !== recomputed[key]) {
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

const policyCounts = {
  equivalent: 0,
  non_equivalent_in_scope: 0,
  out_of_scope: 0,
  indeterminate: 0,
  unresolved: unresolved.length,
  advisory: advisory.length,
};
for (const mutant of mutants) {
  if (mutant.status !== "Survived") continue;
  const decision = decisions[mutant.id];
  if (!decision) continue;
  const agreed =
    decision.reviewer_agreement.behavior_change === "agreed" &&
    decision.reviewer_agreement.contract_scope === "agreed";
  if (!agreed) continue;
  if (decision.behavior_change === "equivalent") {
    policyCounts.equivalent += 1;
  } else if (decision.behavior_change === "non_equivalent") {
    if (decision.contract_scope === "in_scope") {
      policyCounts.non_equivalent_in_scope += 1;
    } else if (decision.contract_scope === "out_of_scope") {
      policyCounts.out_of_scope += 1;
    } else {
      policyCounts.indeterminate += 1;
    }
  } else {
    policyCounts.indeterminate += 1;
  }
}
const mutationPolicyResult = {
  status: failures.length > 0 ? "fail" : "pass",
  code: failures[0]?.split(":")[0] ?? "OK",
  blocking_findings: failures,
  counts: policyCounts,
};
const completenessReasons = [];
if (recomputed.timeout > 0) completenessReasons.push("timeout");
if (recomputed.no_coverage > 0) completenessReasons.push("no_coverage");
if (recomputed.error > 0) completenessReasons.push("error");
const executionCompleteness = {
  status: completenessReasons.length === 0 ? "complete" : "incomplete",
  complete: completenessReasons.length === 0,
  total: recomputed.mutants,
  no_coverage: recomputed.no_coverage,
  timeout: recomputed.timeout,
  error: recomputed.error,
  ignored: recomputed.ignored,
  reasons: completenessReasons,
};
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
  evidence: {
    execution_id: execution.execution_id,
    artifact_sha256: artifactSha,
    semantic_digest: report.integrity.semantic_digest,
    repository: subject.repository,
    base_commit: subject.base_commit,
    head_commit: subject.head_commit,
    source: subject.source,
    tests: tests.map((test) => test.path),
    adapter: {
      name: producer.adapter,
      version: producer.adapter_version,
      commit: producer.adapter_commit,
      dirty: producer.adapter_dirty,
    },
  },
  mutation_policy_result: mutationPolicyResult,
  execution_completeness: executionCompleteness,
  counts,
  excluded,
  advisory,
  unresolved,
  policy,
};
const denominator = `${recomputed.mutants} mutants, ${recomputed.killed} killed, ${recomputed.survived} survived, ${recomputed.no_coverage} no-coverage, ${recomputed.timeout} timeout, ${recomputed.error} error, ${unresolved.length} unresolved, ${excluded.length} out-of-scope, ${advisory.length} advisory`;
const policySummary = `mutation policy ${mutationPolicyResult.status}: ${policyCounts.non_equivalent_in_scope} non-equivalent in-scope, ${policyCounts.equivalent} equivalent, ${policyCounts.out_of_scope} out-of-scope, ${unresolved.length} unresolved, ${advisory.length} advisory`;
const completenessSummary = executionCompleteness.complete
  ? "execution complete"
  : `execution incomplete: ${completenessReasons.join(", ")}`;
const context = `${completenessSummary}; ${policySummary}; ${denominator}`;

if (errors.length > 0) {
  emit(
    {
      status: "error",
      code: errors[0].split(":")[0],
      summary: `provisional_ai evidence is invalid: ${errors[0]}; ${context}.`,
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
      summary: `provisional_ai policy not met: ${failures.length} blocking finding(s); ${context}.`,
      details: commonDetails,
    },
    1,
  );
}

emit(
  {
    status: "pass",
    code: "OK",
    summary: `provisional_ai policy met: ${context}. Human calibration pending.`,
    details: commonDetails,
  },
  0,
);
