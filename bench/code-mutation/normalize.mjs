import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import {
  EVIDENCE_SCHEMA_VERSION,
  canonicalAdjudication,
  canonicalSelection,
  canonicalTests,
  semanticDigest,
  sha256,
} from "../../examples/mutation-evidence-demo/scripts/evidence-format.mjs";
import { renderReview } from "./review.mjs";

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
};
const options = (name) => {
  const values = [];
  for (let index = 0; index < args.length; index++) {
    if (args[index] === name && args[index + 1]) {
      values.push(args[index + 1]);
      index++;
    }
  }
  return values;
};
const evidencePath = option("--evidence");
const root = resolve(option("--root") ?? process.cwd());
const producerRoot = resolve(option("--producer-root") ?? process.cwd());
const outDir = resolve(option("--out") ?? dirname(evidencePath));
const anchorPath = resolve(option("--anchor") ?? join(outDir, "anchor.json"));
if (!evidencePath) {
  console.error(
    "Usage: node bench/code-mutation/normalize.mjs --evidence <mutation-evidence.json> --root <repo> --out <dir> [--anchor <path>] [--review-out <path>] [--manifest <path>] [--adjudications <path>] [--producer-root <path>] [--repository <id>] [--env-file <path>]... [--execution-id <id>] [--adapter-commit <sha>]",
  );
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

const sha256File = (path) => sha256(readFileSync(resolve(root, path)));
const relativePath = (path) => relative(root, resolve(root, path));
const readJson = (path) => JSON.parse(readFileSync(resolve(path), "utf8"));
function fail(message) {
  console.error(message);
  process.exit(2);
}
function git(cwd, arguments_) {
  const result = spawnSync("git", arguments_, { cwd, encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
}
function gitRaw(cwd, arguments_) {
  const result = spawnSync("git", arguments_, { cwd, encoding: "utf8" });
  return result.status === 0 ? result.stdout : null;
}
function repositoryFromRemote(cwd) {
  const url = git(cwd, ["remote", "get-url", "origin"]);
  if (!url) return null;
  return url
    .replace(/^git@([^:]+):/, "$1/")
    .replace(/^ssh:\/\/git@([^/]+)\//, "$1/")
    .replace(/^git\+/, "")
    .replace(/^https?:\/\//, "")
    .replace(/\.git$/, "")
    .replace(/\/$/, "");
}

const evidence = readJson(evidencePath);
if (evidence.schema_version !== "0.2") {
  fail(`Unsupported adapter evidence schema: ${evidence.schema_version}`);
}
for (const field of ["source", "base", "commit"]) {
  if (typeof evidence[field] !== "string" || evidence[field] === "") {
    fail(`Adapter evidence is missing ${field}.`);
  }
}
if (!Array.isArray(evidence.mutation_execution?.mutants)) {
  fail("Adapter evidence is missing mutation_execution.mutants.");
}
const manifestPath =
  option("--manifest") ?? join(dirname(evidencePath), "manifest.json");
const manifest = existsSync(manifestPath) ? readJson(manifestPath) : null;
const source = relativePath(evidence.source);
const head = git(root, ["rev-parse", "HEAD"]);
if (!head) fail(`Could not resolve HEAD in ${root}.`);
if (evidence.commit && evidence.commit !== head) {
  const resolved = git(root, ["rev-parse", `${evidence.commit}^{commit}`]);
  if (resolved !== head) {
    fail(`Evidence commit ${evidence.commit} does not match HEAD ${head}.`);
  }
}
const base = git(root, ["rev-parse", `${evidence.base}^{commit}`]);
if (!base) fail(`Could not resolve base ${evidence.base} in ${root}.`);
const ancestor = spawnSync("git", ["merge-base", "--is-ancestor", base, head], {
  cwd: root,
});
if (ancestor.status !== 0) {
  fail(`Base ${base} is not an ancestor of HEAD ${head}.`);
}

const diff = gitRaw(root, [
  "diff",
  "--unified=0",
  "--no-color",
  `${base}..${head}`,
  "--",
  source,
]);
if (diff === null) fail(`Could not compute diff for ${source}.`);
const diffSha = sha256(diff);
if (evidence.diff_sha256 && evidence.diff_sha256 !== diffSha) {
  fail("Evidence diff hash does not match the recomputed diff.");
}
const diffPath = "mutation/diff.patch";
writeFileSync(join(outDir, "diff.patch"), diff);

const selection = evidence.selection
  ? canonicalSelection(evidence.selection)
  : {
      mode: evidence.tests === "auto" ? "auto" : "manual",
      requested_test_files:
        evidence.tests === "auto" ? null : [relativePath(evidence.tests)],
      executed_test_files: [],
      covered_test_files: [],
      total_tests: null,
      selected_tests: null,
      unnecessary_tests: null,
      mutants_with_coverage: null,
      mutants_without_coverage: null,
    };
let testPaths;
if (typeof evidence.tests === "string" && evidence.tests !== "auto") {
  testPaths = [relativePath(evidence.tests)];
} else if (selection.covered_test_files.length > 0) {
  testPaths = selection.covered_test_files;
} else if (selection.executed_test_files.length > 0) {
  testPaths = selection.executed_test_files;
} else {
  fail("The evidence does not identify any test files.");
}
testPaths = [...new Set(testPaths.map(relativePath))].sort();
const tests = canonicalTests(
  testPaths.map((path) => ({ path, sha256: sha256File(path) })),
);
const testsSha = sha256(JSON.stringify(tests));

const repository = option("--repository") ?? repositoryFromRemote(root) ?? null;
if (!repository) {
  fail("Repository identity is required; pass --repository.");
}
const adapterCommit =
  option("--adapter-commit") ??
  evidence.adapter_commit ??
  git(producerRoot, ["rev-parse", "HEAD"]);
if (!adapterCommit) fail("Adapter commit identity is required.");
const adapterDirty =
  typeof evidence.adapter_worktree_dirty === "boolean"
    ? evidence.adapter_worktree_dirty
    : (git(producerRoot, ["status", "--porcelain"]) ?? "") !== "";

const config = {
  tool: evidence.tool ?? "stryker",
  runner: evidence.runner ?? "unknown",
  coverage_analysis: evidence.coverage_analysis ?? "off",
  test_selection:
    selection.mode ?? (evidence.tests === "auto" ? "auto" : "manual"),
  source,
  requested_tests: typeof evidence.tests === "string" ? evidence.tests : null,
  mutation_ranges: evidence.changed_ranges ?? [],
  timeout_ms: evidence.config?.timeoutMS ?? null,
  concurrency: evidence.config?.concurrency ?? null,
  plugins: evidence.config?.plugins ?? [],
  vitest_config: evidence.config?.vitest?.configFile ?? null,
};
const configSha = sha256(JSON.stringify(config));

const defaultEnvironmentFiles = [
  "package.json",
  "pnpm-lock.yaml",
  "package-lock.json",
  "yarn.lock",
  "bun.lock",
  "bun.lockb",
  "tsconfig.json",
  "jsconfig.json",
  "vitest.config.ts",
  "vitest.config.js",
  "vitest.config.mjs",
  "vitest.config.cjs",
  "vite.config.ts",
  "vite.config.js",
  "vite.config.mjs",
  "vite.config.cjs",
  "stryker.config.json",
  "stryker.conf.json",
  ".stryker.config.mjs",
];
const environmentFiles = new Map();
for (const path of options("--env-file")) {
  const normalized = relativePath(path);
  if (!existsSync(resolve(root, normalized))) {
    fail(`Environment file does not exist: ${normalized}`);
  }
  environmentFiles.set(normalized, "explicit");
}
for (const path of defaultEnvironmentFiles) {
  if (existsSync(resolve(root, path)) && !environmentFiles.has(path)) {
    environmentFiles.set(path, "config");
  }
}
const environment = {
  node: manifest?.node_version ?? process.version,
  platform: process.platform,
  arch: process.arch,
  tool_versions: {
    stryker: manifest?.stryker_version ?? evidence.tool_version ?? null,
    vitest: manifest?.vitest_version ?? null,
  },
  files: [...environmentFiles.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, role]) => ({
      path,
      sha256: sha256File(path),
      role,
    })),
};
const environmentSha = sha256(JSON.stringify(environment));

const inputTotals = evidence.mutation_execution?.totals ?? {};
const mutants = (evidence.mutation_execution?.mutants ?? []).map((mutant) => ({
  id: mutant.id,
  line: mutant.line,
  column: mutant.column,
  end_line: mutant.end_line ?? mutant.line,
  end_column: mutant.end_column ?? mutant.column,
  mutator: mutant.mutator ?? mutant.mutatorName,
  replacement: mutant.replacement,
  status: mutant.status,
  fingerprint: mutant.fingerprint,
  ...(typeof mutant.source_line === "string"
    ? { source_line: mutant.source_line }
    : {}),
}));
const totals = {
  mutants: inputTotals.mutants ?? mutants.length,
  killed: inputTotals.killed ?? 0,
  survived: inputTotals.survived ?? 0,
  no_coverage: inputTotals.no_coverage ?? 0,
  timeout: inputTotals.timeout ?? 0,
  error: inputTotals.error ?? 0,
  ignored: inputTotals.ignored ?? 0,
};

const adjudicationsPath = option("--adjudications");
const adjudicationInput = adjudicationsPath
  ? readJson(adjudicationsPath)
  : null;
const inputDecisions = adjudicationInput?.decisions ?? adjudicationInput ?? {};
const survivors = mutants.filter((mutant) => mutant.status === "Survived");
const decisions = {};
for (const mutant of survivors) {
  const key = `${mutant.fingerprint}@${mutant.line}`;
  const decision =
    inputDecisions[mutant.id] ??
    inputDecisions[key] ??
    inputDecisions[mutant.fingerprint] ??
    inputDecisions[`${source}:${mutant.line}:${mutant.mutator}`];
  if (!decision) continue;
  if (
    !["equivalent", "non_equivalent", "indeterminate"].includes(
      decision.behavior_change,
    ) ||
    !["in_scope", "out_of_scope", "indeterminate"].includes(
      decision.contract_scope,
    )
  ) {
    fail(
      `Decision for ${key} must declare behavior_change and contract_scope.`,
    );
  }
  decisions[mutant.id] = {
    behavior_change: decision.behavior_change,
    contract_scope: decision.contract_scope,
    reviewer_agreement: decision.reviewer_agreement ?? {
      behavior_change: "disagreed",
      contract_scope: "disagreed",
    },
    source: decision.source ?? "provisional_ai",
  };
  if (decisions[mutant.id].source !== "provisional_ai") {
    fail(`Decision for ${key} must use provisional_ai provenance.`);
  }
}
const decisionCount = Object.keys(decisions).length;
const adjudication = canonicalAdjudication({
  source: "provisional_ai",
  status: "provisional",
  reviewers:
    Array.isArray(adjudicationInput?.reviewers) &&
    adjudicationInput.reviewers.length > 0
      ? adjudicationInput.reviewers
      : decisionCount > 0
        ? ["provisional_adjudication"]
        : ["not_required_no_survivors"],
  agreement: {
    behavior_change: {
      agreed: Object.values(decisions).filter(
        (item) => item.reviewer_agreement.behavior_change === "agreed",
      ).length,
      total: decisionCount,
    },
    contract_scope: {
      agreed: Object.values(decisions).filter(
        (item) => item.reviewer_agreement.contract_scope === "agreed",
      ).length,
      total: decisionCount,
    },
  },
  decisions,
  human_calibration: "pending",
});

const report = {
  schema_version: EVIDENCE_SCHEMA_VERSION,
  generated_at: evidence.generated_at ?? new Date().toISOString(),
  producer: {
    adapter: "vouch-diff-scoped-stryker",
    adapter_version: evidence.adapter_version ?? "0.3.0",
    adapter_commit: adapterCommit,
    adapter_dirty: adapterDirty,
    config,
    config_sha256: configSha,
    environment,
    environment_sha256: environmentSha,
  },
  subject: {
    repository,
    base_commit: base,
    head_commit: head,
    source,
    source_sha256: sha256File(source),
    tests,
    tests_sha256: testsSha,
    diff: diffPath,
    diff_sha256: diffSha,
  },
  execution: {
    execution_id:
      option("--execution-id") ?? evidence.execution_id ?? randomUUID(),
    runner: evidence.runner ?? "unknown",
    duration_ms: evidence.duration_ms ?? null,
    selection,
    totals,
    mutants,
  },
  adjudication,
  integrity: {},
};
report.integrity.adjudication_sha256 = sha256(JSON.stringify(adjudication));
report.integrity.semantic_digest = semanticDigest(report);
const clone = structuredClone(report);
delete clone.integrity.report_sha256;
report.integrity.report_sha256 = sha256(JSON.stringify(clone));

const reportText = `${JSON.stringify(report, null, 2)}\n`;
const anchor = {
  schema_version: EVIDENCE_SCHEMA_VERSION,
  artifact_sha256: sha256(reportText),
  report_sha256: report.integrity.report_sha256,
  adjudication_sha256: report.integrity.adjudication_sha256,
  semantic_digest: report.integrity.semantic_digest,
  execution_id: report.execution.execution_id,
  producer_adapter: report.producer.adapter,
  producer_adapter_version: report.producer.adapter_version,
  producer_adapter_commit: report.producer.adapter_commit,
  producer_adapter_dirty: report.producer.adapter_dirty,
  producer_config_sha256: report.producer.config_sha256,
  producer_environment_sha256: report.producer.environment_sha256,
  repository: report.subject.repository,
  base_commit: report.subject.base_commit,
  head_commit: report.subject.head_commit,
  source_sha256: report.subject.source_sha256,
  tests_sha256: report.subject.tests_sha256,
  diff_sha256: report.subject.diff_sha256,
};

writeFileSync(join(outDir, "mutation-evidence.json"), reportText);
writeFileSync(anchorPath, `${JSON.stringify(anchor, null, 2)}\n`);
const reviewPath = resolve(
  option("--review-out") ?? join(outDir, "mutation-review.md"),
);
writeFileSync(
  reviewPath,
  `${renderReview({
    report,
    adapterEvidence: evidence,
    adjudication: adjudicationInput,
    artifactSha256: anchor.artifact_sha256,
  })}\n`,
);
console.log(
  JSON.stringify(
    {
      source,
      repository,
      base: report.subject.base_commit,
      head: report.subject.head_commit,
      source_sha256: report.subject.source_sha256,
      tests: report.subject.tests.map((test) => test.path),
      mutants: report.execution.totals,
      execution_id: report.execution.execution_id,
      artifact_sha256: anchor.artifact_sha256,
      semantic_digest: report.integrity.semantic_digest,
      anchor: anchorPath,
      review: reviewPath,
    },
    null,
    2,
  ),
);
