import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  EVIDENCE_SCHEMA_VERSION,
  canonicalAdjudication,
  canonicalTests,
  semanticDigest,
  sha256,
} from "./evidence-format.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixtures = join(root, "mutation", "fixtures");
mkdirSync(fixtures, { recursive: true });

const sha256File = (path) => sha256(readFileSync(join(root, path)));

const environmentPath = "mutation/execution-env.json";
writeFileSync(
  join(root, environmentPath),
  `${JSON.stringify(
    {
      runner: "example-mutation",
      mode: "diff-scoped",
      node: "fixture",
      platform: "fixture",
    },
    null,
    2,
  )}\n`,
);

const tests = canonicalTests([
  {
    path: "tests/format.test.mjs",
    sha256: sha256File("tests/format.test.mjs"),
  },
]);
const subject = {
  repository: "example/mutation-evidence-demo",
  base_commit: "example-base",
  head_commit: "example-head",
  source: "src/format.mjs",
  source_sha256: sha256File("src/format.mjs"),
  tests,
  tests_sha256: sha256(JSON.stringify(tests)),
  diff: "mutation/diff.patch",
  diff_sha256: sha256File("mutation/diff.patch"),
};

const adapterConfig = {
  tool: "example-mutation",
  runner: "example",
  coverage_analysis: "off",
  test_selection: "manual",
  source: subject.source,
  requested_tests: "tests/format.test.mjs",
  mutation_ranges: [[1, 3]],
  timeout_ms: 1000,
  concurrency: 1,
  plugins: [],
  vitest_config: null,
};
const environment = {
  node: "fixture",
  platform: "fixture",
  arch: "fixture",
  tool_versions: { stryker: null, vitest: null },
  files: [
    {
      path: environmentPath,
      sha256: sha256File(environmentPath),
      role: "explicit",
    },
  ],
};
const producer = {
  adapter: "example-mutation-adapter",
  adapter_version: "0.1.0",
  adapter_commit: "example-adapter",
  adapter_dirty: false,
  config: adapterConfig,
  config_sha256: sha256(JSON.stringify(adapterConfig)),
  environment,
  environment_sha256: sha256(JSON.stringify(environment)),
};

const baseMutants = [
  {
    id: "m1",
    line: 2,
    column: 10,
    end_line: 2,
    end_column: 14,
    mutator: "StringLiteral",
    replacement: '""',
    status: "Killed",
    fingerprint: "fp-m1",
  },
  {
    id: "m2",
    line: 2,
    column: 18,
    end_line: 2,
    end_column: 29,
    mutator: "MethodExpression",
    replacement: "value.trim()",
    status: "Killed",
    fingerprint: "fp-m2",
  },
  {
    id: "m3",
    line: 2,
    column: 26,
    end_line: 2,
    end_column: 30,
    mutator: "StringLiteral",
    replacement: '"  "',
    status: "Killed",
    fingerprint: "fp-m3",
  },
];

function totals(mutants) {
  const result = {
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
        result.killed += 1;
        break;
      case "Survived":
        result.survived += 1;
        break;
      case "NoCoverage":
        result.no_coverage += 1;
        break;
      case "Timeout":
        result.timeout += 1;
        break;
      case "Ignored":
        result.ignored += 1;
        break;
      default:
        result.error += 1;
        break;
    }
  }
  return result;
}

function selectionFor(mutants) {
  const withoutCoverage = mutants.filter(
    (mutant) => mutant.status === "NoCoverage",
  ).length;
  return {
    mode: "manual",
    requested_test_files: [subject.tests[0].path],
    executed_test_files: [subject.tests[0].path],
    covered_test_files: [subject.tests[0].path],
    total_tests: 1,
    selected_tests: 1,
    unnecessary_tests: 0,
    mutants_with_coverage: mutants.length - withoutCoverage,
    mutants_without_coverage: withoutCoverage,
  };
}

function decision(behaviorChange, contractScope, agreement = "agreed") {
  return {
    behavior_change: behaviorChange,
    contract_scope: contractScope,
    reviewer_agreement: {
      behavior_change: agreement,
      contract_scope: agreement,
    },
    source: "provisional_ai",
  };
}

function adjudication(decisions) {
  const count = Object.keys(decisions).length;
  return {
    source: "provisional_ai",
    status: "provisional",
    reviewers: count > 0 ? ["ai-a", "ai-b"] : ["not_required_no_survivors"],
    agreement: {
      behavior_change: {
        agreed: Object.values(decisions).filter(
          (item) => item.reviewer_agreement.behavior_change === "agreed",
        ).length,
        total: count,
      },
      contract_scope: {
        agreed: Object.values(decisions).filter(
          (item) => item.reviewer_agreement.contract_scope === "agreed",
        ).length,
        total: count,
      },
    },
    decisions,
    human_calibration: "pending",
  };
}

function resign(value) {
  value.adjudication = canonicalAdjudication(value.adjudication);
  value.integrity.adjudication_sha256 = sha256(
    JSON.stringify(value.adjudication),
  );
  value.integrity.semantic_digest = semanticDigest(value);
  const clone = structuredClone(value);
  delete clone.integrity.report_sha256;
  value.integrity.report_sha256 = sha256(JSON.stringify(clone));
  return value;
}

function report(name, mutants, decisions) {
  const value = {
    schema_version: EVIDENCE_SCHEMA_VERSION,
    generated_at: "2026-12-06T00:00:00.000Z",
    producer,
    subject,
    execution: {
      execution_id: `fixture-${name}`,
      runner: "example",
      selection: selectionFor(mutants),
      totals: totals(mutants),
      mutants,
    },
    adjudication: canonicalAdjudication(adjudication(decisions)),
    integrity: {},
  };
  return resign(value);
}

function serialize(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function anchor(value) {
  return {
    schema_version: EVIDENCE_SCHEMA_VERSION,
    artifact_sha256: sha256(serialize(value)),
    report_sha256: value.integrity.report_sha256,
    adjudication_sha256: value.integrity.adjudication_sha256,
    semantic_digest: value.integrity.semantic_digest,
    execution_id: value.execution.execution_id,
    producer_adapter: value.producer.adapter,
    producer_adapter_version: value.producer.adapter_version,
    producer_adapter_commit: value.producer.adapter_commit,
    producer_adapter_dirty: value.producer.adapter_dirty,
    producer_config_sha256: value.producer.config_sha256,
    producer_environment_sha256: value.producer.environment_sha256,
    repository: value.subject.repository,
    base_commit: value.subject.base_commit,
    head_commit: value.subject.head_commit,
    source_sha256: value.subject.source_sha256,
    tests_sha256: value.subject.tests_sha256,
    diff_sha256: value.subject.diff_sha256,
  };
}

function writeFixture(name, value, anchorValue = value) {
  writeFileSync(join(fixtures, name), serialize(value));
  writeFileSync(
    join(fixtures, name.replace(/\.json$/, ".anchor.json")),
    serialize(anchor(anchorValue)),
  );
}

const good = report("good", baseMutants, {});

const badSurvivor = report(
  "bad-survivor",
  baseMutants.map((mutant) =>
    mutant.id === "m2" ? { ...mutant, status: "Survived" } : mutant,
  ),
  { m2: decision("non_equivalent", "in_scope") },
);

const noCoverage = report(
  "no-coverage",
  baseMutants.map((mutant) =>
    mutant.id === "m1" ? { ...mutant, status: "NoCoverage" } : mutant,
  ),
  {},
);

const timeout = report(
  "timeout",
  baseMutants.map((mutant) =>
    mutant.id === "m1" ? { ...mutant, status: "Timeout" } : mutant,
  ),
  {},
);

const indeterminate = report(
  "indeterminate",
  baseMutants.map((mutant) =>
    mutant.id === "m2" ? { ...mutant, status: "Survived" } : mutant,
  ),
  { m2: decision("indeterminate", "indeterminate", "disagreed") },
);

const outOfScope = report(
  "out-of-scope",
  baseMutants.map((mutant) =>
    mutant.id === "m2" ? { ...mutant, status: "Survived" } : mutant,
  ),
  { m2: decision("non_equivalent", "out_of_scope") },
);

const tampered = structuredClone(badSurvivor);
tampered.adjudication.decisions.m2.behavior_change = "equivalent";
resign(tampered);

const environmentMismatch = structuredClone(good);
environmentMismatch.producer.environment.files[0].sha256 = "0".repeat(64);
environmentMismatch.producer.environment_sha256 = sha256(
  JSON.stringify(environmentMismatch.producer.environment),
);
resign(environmentMismatch);

const semanticMismatch = structuredClone(good);
semanticMismatch.integrity.semantic_digest = "0".repeat(64);
const semanticClone = structuredClone(semanticMismatch);
delete semanticClone.integrity.report_sha256;
semanticMismatch.integrity.report_sha256 = sha256(
  JSON.stringify(semanticClone),
);

const fingerprintCollision = structuredClone(good);
fingerprintCollision.execution.mutants[1].fingerprint =
  fingerprintCollision.execution.mutants[0].fingerprint;
resign(fingerprintCollision);

const corrupt = structuredClone(good);
corrupt.integrity.report_sha256 = "0".repeat(64);

const outputs = {
  "good.json": [good, good],
  "bad-survivor.json": [badSurvivor, badSurvivor],
  "no-coverage.json": [noCoverage, noCoverage],
  "timeout.json": [timeout, timeout],
  "indeterminate.json": [indeterminate, indeterminate],
  "out-of-scope.json": [outOfScope, outOfScope],
  "tampered-survivor.json": [tampered, badSurvivor],
  "environment-mismatch.json": [environmentMismatch, environmentMismatch],
  "semantic-digest-mismatch.json": [semanticMismatch, semanticMismatch],
  "fingerprint-collision.json": [fingerprintCollision, fingerprintCollision],
  "corrupt.json": [corrupt, good],
};
for (const [name, [value, anchorValue]] of Object.entries(outputs)) {
  writeFixture(name, value, anchorValue);
}
writeFileSync(
  join(root, ".vouch", "mutation-anchor.json"),
  serialize(anchor(good)),
);
writeFileSync(join(root, "mutation", "evidence.json"), serialize(good));

writeFileSync(
  join(root, "mutation", "policy.json"),
  `${JSON.stringify(
    {
      schema_version: EVIDENCE_SCHEMA_VERSION,
      require_adjudication_source: "provisional_ai",
      indeterminate: "block",
      no_coverage: "fail",
      timeout: "error",
      allow_equivalent: true,
      allow_out_of_scope: true,
      require_diff: true,
      require_commit: false,
      require_anchor: true,
      require_environment: true,
    },
    null,
    2,
  )}\n`,
);
writeFileSync(
  join(root, "mutation", "policy-advisory.json"),
  `${JSON.stringify(
    {
      schema_version: EVIDENCE_SCHEMA_VERSION,
      require_adjudication_source: "provisional_ai",
      indeterminate: "advisory",
      no_coverage: "fail",
      timeout: "error",
      allow_equivalent: true,
      allow_out_of_scope: true,
      require_diff: true,
      require_commit: false,
      require_anchor: true,
      require_environment: true,
    },
    null,
    2,
  )}\n`,
);

console.log("Wrote mutation evidence fixtures.");
