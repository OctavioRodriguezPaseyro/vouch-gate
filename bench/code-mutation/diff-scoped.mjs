import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  fingerprintCollisions,
  matchMutationSets,
  mutationFingerprint,
  mutationMatchKey,
} from "./fingerprint.mjs";

const here = dirname(fileURLToPath(import.meta.url));

function usage() {
  console.error(`Usage:
  node bench/code-mutation/diff-scoped.mjs \\
    --base <git-ref> --source <file> [--tests <test-file>|auto] \\
    [--root <repo>] [--out <dir>] [--baseline-report <report.json>] \\
    [--adjudications <adjudications.json>] [--allow-dirty] [--json]

The current worktree is the head. --root selects a foreign repository; it defaults
to this repository. The worktree must be clean unless --allow-dirty is passed.`);
}

function option(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

const base = option("--base");
const source = option("--source");
const tests = option("--tests") ?? "auto";
const root = resolve(option("--root") ?? resolve(here, "..", ".."));
const outDir = option("--out");
const baselineReportPath = option("--baseline-report");
const adjudicationsPath = option("--adjudications");
const json = process.argv.includes("--json");
const allowDirty = process.argv.includes("--allow-dirty");

if (!base || !source || !tests) {
  usage();
  process.exit(2);
}
const automaticTests = tests === "auto";

const stryker =
  process.env.STRYKER_BIN ?? join(root, "node_modules", ".bin", "stryker");
const concurrency = process.env.MUTATION_CONCURRENCY ?? "4";
if (!existsSync(stryker)) {
  console.error(
    `Stryker not found at ${stryker}. See bench/code-mutation/README.md for the isolated install command.`,
  );
  process.exit(2);
}

function gitAt(cwd, args) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });
  return result.status === 0 ? result.stdout : null;
}

function git(args) {
  return gitAt(root, args);
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function repositoryFromRemote(cwd) {
  const url = gitAt(cwd, ["remote", "get-url", "origin"])?.trim();
  if (!url) return null;
  return url
    .replace(/^git@([^:]+):/, "$1/")
    .replace(/^ssh:\/\/git@([^/]+)\//, "$1/")
    .replace(/^git\+/, "")
    .replace(/^https?:\/\//, "")
    .replace(/\.git$/, "")
    .replace(/\/$/, "");
}

const adapterRoot = resolve(here, "..", "..");
const adapterCommit = gitAt(adapterRoot, ["rev-parse", "HEAD"])?.trim() ?? null;
const adapterDirty =
  (gitAt(adapterRoot, ["status", "--porcelain"]) ?? "").trim() !== "";
const head = git(["rev-parse", "HEAD"])?.trim();
if (!head) {
  console.error(`Could not resolve HEAD in ${root}.`);
  process.exit(2);
}
const dirty = git(["status", "--porcelain"])?.trim() ?? "";
if (dirty !== "" && !allowDirty) {
  console.error("Worktree is dirty. Commit the change or pass --allow-dirty.");
  process.exit(2);
}

const diff = git([
  "diff",
  "--unified=0",
  "--no-color",
  `${base}..HEAD`,
  "--",
  source,
]);
if (diff === null) {
  console.error(`Could not diff ${base}..HEAD for ${source} in ${root}.`);
  process.exit(2);
}

function changedRanges(diffText) {
  const ranges = [];
  for (const line of diffText.split("\n")) {
    const match = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!match) continue;
    const start = Number(match[1]);
    const count = match[2] === undefined ? 1 : Number(match[2]);
    if (count > 0) ranges.push([start, start + count - 1]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const range of ranges) {
    const previous = merged.at(-1);
    if (previous && range[0] <= previous[1] + 1) {
      previous[1] = Math.max(previous[1], range[1]);
    } else {
      merged.push([...range]);
    }
  }
  return merged;
}

const ranges = changedRanges(diff);
const generatedAt = new Date().toISOString();
const reportDir =
  outDir ?? join(here, "diff-reports", generatedAt.replace(/[:.]/g, "-"));
mkdirSync(reportDir, { recursive: true });
const strykerReportPath = join(reportDir, "stryker-report.json");
const evidencePath = join(reportDir, "mutation-evidence.json");
const markdownPath = join(reportDir, "mutation-evidence.md");
const manifestPath = join(reportDir, "manifest.json");

const vitestVersion = (() => {
  try {
    const pkg = readJson(join(root, "package.json"));
    return pkg.devDependencies?.vitest ?? pkg.dependencies?.vitest ?? null;
  } catch {
    return null;
  }
})();
const strykerVersion = (() => {
  try {
    return readJson(
      join(root, "node_modules", "@stryker-mutator", "core", "package.json"),
    ).version;
  } catch {
    return null;
  }
})();

const repository = repositoryFromRemote(root) ?? "";
const executionId = process.env.MUTATION_EXECUTION_ID ?? randomUUID();
const sourceText = readFileSync(join(root, source), "utf8");
const sourceSha256 = sha256(sourceText);

const baseEvidence = {
  schema_version: "0.2",
  generated_at: generatedAt,
  execution_id: executionId,
  tool: "stryker",
  tool_version: strykerVersion,
  runner: "vitest",
  coverage_analysis: "perTest",
  repository,
  commit: head,
  base,
  source,
  source_sha256: sourceSha256,
  tests,
  adapter_commit: adapterCommit,
  adapter_worktree_dirty: adapterDirty,
  worktree_dirty: dirty !== "",
  changed_ranges: ranges,
  diff_sha256: sha256(diff),
};

function writeEvidence(evidence, markdown, exitCode) {
  const evidenceText = `${JSON.stringify(evidence, null, 2)}\n`;
  writeFileSync(evidencePath, evidenceText);
  const manifest = {
    schema_version: "0.2",
    generated_at: generatedAt,
    execution_id: executionId,
    node_version: process.version,
    stryker_version: strykerVersion,
    vitest_version: vitestVersion,
    adapter_commit: adapterCommit,
    adapter_worktree_dirty: adapterDirty,
    repository,
    commit: head,
    base,
    source,
    source_sha256: sourceSha256,
    tests,
    diff_sha256: baseEvidence.diff_sha256,
    config_sha256: evidence.config
      ? sha256(JSON.stringify(evidence.config))
      : null,
    stryker_report_sha256: existsSync(strykerReportPath)
      ? sha256(readFileSync(strykerReportPath))
      : null,
    evidence_sha256: sha256(evidenceText),
    adjudications_sha256: adjudicationsPath
      ? sha256(readFileSync(adjudicationsPath))
      : null,
  };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(markdownPath, `${markdown}\n`);
  if (json) {
    process.stdout.write(`${JSON.stringify(evidence, null, 2)}\n`);
  } else {
    console.log(markdown);
    console.log(`Evidence: ${evidencePath}`);
    console.log(`Manifest: ${manifestPath}`);
  }
  process.exit(exitCode);
}

if (ranges.length === 0) {
  const evidence = {
    ...baseEvidence,
    config: null,
    mutation_execution: {
      status: "not_applicable",
      totals: {
        mutants: 0,
        killed: 0,
        survived: 0,
        no_coverage: 0,
        timeout: 0,
        error: 0,
        ignored: 0,
      },
      mutants: [],
    },
    adjudication: {
      policy: "no_changed_lines",
      decisions: {},
      unresolved_survivors: [],
      unresolved_no_coverage: [],
      unresolved_timeouts: [],
      stale_decisions: [],
    },
    result: {
      status: "not_applicable",
      code: "NO_MUTATION_TARGETS",
      summary: `No added or modified lines in ${source} between ${base} and HEAD.`,
      details: {},
    },
  };
  writeEvidence(
    evidence,
    `# Mutation evidence\n\nNo added or modified lines in \`${source}\` between \`${base}\` and \`HEAD\`.\n`,
    0,
  );
}

const mutate = ranges.map(([start, end]) => `${source}:${start}-${end}`);
const config = {
  mutate,
  ...(automaticTests ? {} : { testFiles: [tests] }),
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"],
  coverageAnalysis: "perTest",
  ...(existsSync(join(root, "vitest.config.ts"))
    ? { vitest: { configFile: "vitest.config.ts" } }
    : {}),
  reporters: ["json"],
  jsonReporter: { fileName: strykerReportPath },
  timeoutMS: Number(process.env.MUTATION_TIMEOUT_MS ?? 30000),
  concurrency: Number(concurrency),
  ignorePatterns: [
    "/schema",
    ".vouch",
    "bench",
    "examples",
    "docs",
    "*.tgz",
    "dist",
    "reports",
    ".stryker-tmp",
  ],
};
const configPath = join(reportDir, "stryker.config.json");
writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);

console.log(
  `Mutating ${source} lines ${ranges.map(([a, b]) => (a === b ? a : `${a}-${b}`)).join(", ")}; tests ${tests}`,
);
const started = Date.now();
const run = spawnSync(stryker, ["run", configPath], {
  cwd: root,
  encoding: "utf8",
  env: { ...process.env, STRYKER_DISABLE_COLORS: "true" },
});
const duration_ms = Date.now() - started;
if (run.status !== 0 || !existsSync(strykerReportPath)) {
  const evidence = {
    ...baseEvidence,
    config,
    duration_ms,
    mutation_execution: {
      status: "error",
      totals: {
        mutants: 0,
        killed: 0,
        survived: 0,
        no_coverage: 0,
        timeout: 0,
        error: 1,
        ignored: 0,
      },
      mutants: [],
    },
    adjudication: {
      policy: "unavailable",
      decisions: {},
      unresolved_survivors: [],
      unresolved_no_coverage: [],
      unresolved_timeouts: [],
      stale_decisions: [],
    },
    result: {
      status: "error",
      code: "MUTATION_TOOL_ERROR",
      summary: `Stryker failed with exit ${run.status}.`,
      details: {
        stderr: (run.stderr ?? "").slice(-4000),
        stdout: (run.stdout ?? "").slice(-2000),
      },
    },
  };
  writeEvidence(
    evidence,
    `# Mutation evidence\n\nStryker failed. See \`${configPath}\`.\n`,
    2,
  );
}

const report = readJson(strykerReportPath);
const file = report.files?.[source];
const sourceLines = file?.source?.split("\n") ?? [];
const mutants = file?.mutants ?? [];

function statusCounts(list) {
  const counts = {
    killed: 0,
    survived: 0,
    no_coverage: 0,
    timeout: 0,
    error: 0,
    ignored: 0,
  };
  for (const mutant of list) {
    switch (mutant.status) {
      case "Killed":
        counts.killed += 1;
        break;
      case "Survived":
        counts.survived += 1;
        break;
      case "NoCoverage":
        counts.no_coverage += 1;
        break;
      case "Timeout":
        counts.timeout += 1;
        break;
      case "Ignored":
        counts.ignored += 1;
        break;
      default:
        counts.error += 1;
        break;
    }
  }
  return counts;
}

function lineOf(mutant) {
  return sourceLines[mutant.location.start.line - 1] ?? "";
}

const testFiles = report.testFiles ?? {};
const testById = new Map();
for (const [file, data] of Object.entries(testFiles)) {
  for (const test of data.tests ?? []) {
    testById.set(test.id, { id: test.id, file, name: test.name });
  }
}

function headMutant(mutant) {
  const start = mutant.location.start;
  const end = mutant.location.end;
  const line = lineOf(mutant);
  const sourceSpan = sourceLines
    .slice(start.line - 1, end.line)
    .map((item) => item.trim())
    .join("\n");
  return {
    id: mutant.id,
    fingerprint: mutationFingerprint({
      source,
      mutator: mutant.mutatorName,
      replacement: mutant.replacement,
      startLine: start.line,
      startColumn: start.column,
      endLine: end.line,
      endColumn: end.column,
      sourceSpan,
      sourceSha256,
      repository,
      headCommit: head,
    }),
    match_key: mutationMatchKey({
      source,
      mutator: mutant.mutatorName,
      replacement: mutant.replacement,
      line,
    }),
    line: start.line,
    column: start.column,
    end_line: end.line,
    end_column: end.column,
    mutator: mutant.mutatorName,
    replacement: mutant.replacement,
    source_line: line.trim(),
    source_span_sha256: sha256(sourceSpan),
    covered_by_tests: (mutant.coveredBy ?? []).map(
      (id) => testById.get(id) ?? { id, file: null, name: null },
    ),
    status: mutant.status,
  };
}

const headMutants = mutants.map(headMutant);
const counts = statusCounts(mutants);
const collisions = fingerprintCollisions(headMutants);
if (collisions.length > 0) {
  const evidence = {
    ...baseEvidence,
    config,
    duration_ms,
    fingerprint_collisions: collisions,
    mutation_execution: {
      status: "error",
      totals: { mutants: headMutants.length, ...counts },
      mutants: headMutants,
    },
    adjudication: {
      policy: "blocked_by_fingerprint_collision",
      decisions: {},
      unresolved_survivors: [],
      unresolved_no_coverage: [],
      unresolved_timeouts: [],
      stale_decisions: [],
      invalid_decisions: [],
    },
    result: {
      status: "error",
      code: "MUTATION_FINGERPRINT_COLLISION",
      summary: `${collisions.length} duplicate mutation fingerprint(s); adjudication association is ambiguous.`,
      details: { collisions },
    },
  };
  writeEvidence(
    evidence,
    `# Mutation evidence\n\nDuplicate mutation fingerprints: ${collisions
      .map(
        (collision) =>
          `${collision.fingerprint} -> ${collision.ids.join(", ")}`,
      )
      .join("; ")}.\n`,
    2,
  );
}
const selectedTestIds = new Set();
const coveredTestFiles = new Set();
for (const mutant of mutants) {
  for (const id of mutant.coveredBy ?? []) {
    selectedTestIds.add(id);
    const test = testById.get(id);
    if (test) coveredTestFiles.add(test.file);
  }
}
const executedTestFiles = Object.keys(testFiles);
const totalTests = Object.values(testFiles).reduce(
  (sum, data) => sum + (data.tests?.length ?? 0),
  0,
);
const selection = {
  mode: automaticTests ? "auto" : "manual",
  requested_test_files: automaticTests ? null : [tests],
  executed_test_files: executedTestFiles,
  covered_test_files: [...coveredTestFiles].sort(),
  total_tests: totalTests,
  selected_tests: selectedTestIds.size,
  unnecessary_tests: Math.max(0, totalTests - selectedTestIds.size),
  mutants_with_coverage: mutants.filter(
    (mutant) => (mutant.coveredBy ?? []).length > 0,
  ).length,
  mutants_without_coverage: counts.no_coverage,
};

let baselineStatus = "not_compared";
let baselineSummary = { matched: 0, added: 0, removed: 0 };
const baselineByHeadMatchKey = new Map();
if (baselineReportPath) {
  const baselineReport = readJson(baselineReportPath);
  const baselineFile = baselineReport.files?.[source];
  const baselineLines = baselineFile?.source?.split("\n") ?? [];
  const baseMutants = (baselineFile?.mutants ?? []).map((mutant) => ({
    line: baselineLines[mutant.location.start.line - 1] ?? "",
    mutatorName: mutant.mutatorName,
    replacement: mutant.replacement,
    status: mutant.status,
    lineNumber: mutant.location.start.line,
  }));
  const match = matchMutationSets(
    baseMutants,
    headMutants.map((mutant) => ({
      line: mutant.source_line,
      mutatorName: mutant.mutator,
      replacement: mutant.replacement,
      status: mutant.status,
      lineNumber: mutant.line,
    })),
    source,
  );
  if (baselineFile) {
    baselineStatus = "compared";
    baselineSummary = {
      matched: match.matched.length,
      added: match.added.length,
      removed: match.removed.length,
    };
    for (const pair of match.matched) {
      baselineByHeadMatchKey.set(pair.matchKey, {
        status: pair.base.status,
        class:
          pair.base.status === pair.head.status
            ? "same"
            : `changed:${pair.base.status}->${pair.head.status}`,
      });
    }
  }
}

const adjudications = adjudicationsPath ? readJson(adjudicationsPath) : {};
const validStatuses = new Set(["equivalent", "waived"]);
const invalidDecisions = [];
for (const [key, decision] of Object.entries(adjudications)) {
  if (!validStatuses.has(decision?.status)) {
    invalidDecisions.push({
      key,
      reason:
        "status must be 'equivalent' or 'waived'; 'accepted' is intentionally unsupported",
    });
    continue;
  }
  if (typeof decision.reason !== "string" || decision.reason.trim() === "") {
    invalidDecisions.push({ key, reason: "reason is required" });
  }
  if (decision.status === "waived" && !decision.owner) {
    invalidDecisions.push({ key, reason: "waiver requires an owner" });
  }
}
if (invalidDecisions.length > 0) {
  const evidence = {
    ...baseEvidence,
    config,
    duration_ms,
    mutation_execution: {
      status: "error",
      totals: { mutants: headMutants.length, ...counts },
      mutants: headMutants,
    },
    adjudication: {
      policy: "equivalent_or_waived; no_coverage_and_timeouts_block_pass",
      decisions: adjudications,
      unresolved_survivors: [],
      unresolved_no_coverage: [],
      unresolved_timeouts: [],
      stale_decisions: [],
      invalid_decisions: invalidDecisions,
    },
    result: {
      status: "error",
      code: "MUTATION_ADJUDICATION_INVALID",
      summary: "Adjudication file is invalid.",
      details: { invalid_decisions: invalidDecisions },
    },
  };
  writeEvidence(
    evidence,
    `# Mutation evidence\n\nAdjudication file is invalid: ${invalidDecisions.map((item) => `${item.key}: ${item.reason}`).join("; ")}.\n`,
    2,
  );
}

const usedDecisionKeys = new Set();
const resolved = headMutants.map((mutant) => {
  const executionKey = `${executionId}:${mutant.id}`;
  const exactKey = `${mutant.fingerprint}@${mutant.line}`;
  const legacyKey = `${source}:${mutant.line}:${mutant.mutator}`;
  const decision =
    adjudications[executionKey] ??
    adjudications[mutant.id] ??
    adjudications[exactKey] ??
    adjudications[mutant.fingerprint] ??
    adjudications[legacyKey] ??
    null;
  if (decision) {
    usedDecisionKeys.add(
      adjudications[executionKey]
        ? executionKey
        : adjudications[mutant.id]
          ? mutant.id
          : adjudications[exactKey]
            ? exactKey
            : adjudications[mutant.fingerprint]
              ? mutant.fingerprint
              : legacyKey,
    );
  }
  const baseline = baselineByHeadMatchKey.get(mutant.match_key) ?? null;
  return {
    ...mutant,
    baseline_status: baseline?.status ?? null,
    baseline_class:
      baseline?.class ?? (baselineReportPath ? "not_compared" : "not_compared"),
    adjudication: decision,
  };
});

const survivors = resolved.filter((mutant) => mutant.status === "Survived");
const noCoverage = resolved.filter((mutant) => mutant.status === "NoCoverage");
const timeouts = resolved.filter((mutant) => mutant.status === "Timeout");
const unresolvedSurvivors = survivors.filter((mutant) => !mutant.adjudication);
const unresolvedNoCoverage = noCoverage.filter(
  (mutant) => !mutant.adjudication,
);
const unresolvedTimeouts = timeouts.filter((mutant) => !mutant.adjudication);
const staleDecisions = Object.keys(adjudications).filter(
  (key) => !usedDecisionKeys.has(key),
);

let verdict = "pass";
let code = "OK";
let summary = `${resolved.length} mutants on changed lines: ${counts.killed} killed, ${counts.survived} survived, ${counts.no_coverage} no coverage, ${counts.timeout} timeout.`;
let executionStatus = "complete";
if (counts.error > 0) {
  executionStatus = "error";
  verdict = "error";
  code = "MUTATION_TOOL_ERROR";
} else if (counts.no_coverage > 0 || counts.timeout > 0) {
  executionStatus = "incomplete";
}
if (verdict !== "error") {
  if (unresolvedSurvivors.length > 0) {
    verdict = "fail";
    code = "MUTATION_SURVIVED";
    summary = `${unresolvedSurvivors.length} unadjudicated survivor(s) on changed lines; ${counts.killed} killed.`;
  } else if (counts.no_coverage > 0) {
    verdict = "incomplete";
    code = "MUTATION_NO_COVERAGE";
    summary = `${counts.no_coverage} changed-line mutant(s) have no covering test.`;
  } else if (counts.timeout > 0) {
    verdict = "incomplete";
    code = "MUTATION_TIMEOUT";
    summary = `${counts.timeout} mutant(s) timed out.`;
  }
}

const resultStatus =
  verdict === "pass"
    ? "pass"
    : verdict === "fail"
      ? "fail"
      : verdict === "not_applicable"
        ? "not_applicable"
        : "error";

const evidence = {
  ...baseEvidence,
  config,
  duration_ms,
  verdict,
  selection,
  mutation_execution: {
    status: executionStatus,
    totals: { mutants: resolved.length, ...counts },
    mutants: resolved,
  },
  baseline: {
    status: baselineStatus,
    ...baselineSummary,
  },
  adjudication: {
    policy: "equivalent_or_waived; no_coverage_and_timeouts_block_pass",
    decisions: adjudications,
    unresolved_survivors: unresolvedSurvivors.map((mutant) => mutant.id),
    unresolved_no_coverage: unresolvedNoCoverage.map((mutant) => mutant.id),
    unresolved_timeouts: unresolvedTimeouts.map((mutant) => mutant.id),
    stale_decisions: staleDecisions,
    invalid_decisions: [],
  },
  result: {
    status: resultStatus,
    code,
    summary,
    details: {
      source,
      base,
      commit: head,
      changed_ranges: ranges,
      totals: { mutants: resolved.length, ...counts },
      baseline: { status: baselineStatus, ...baselineSummary },
      unresolved_survivors: unresolvedSurvivors.map((mutant) => ({
        id: mutant.id,
        fingerprint: mutant.fingerprint,
        line: mutant.line,
        column: mutant.column,
        mutator: mutant.mutator,
        replacement: mutant.replacement,
        baseline_status: mutant.baseline_status,
      })),
      unresolved_no_coverage: unresolvedNoCoverage.map((mutant) => ({
        id: mutant.id,
        fingerprint: mutant.fingerprint,
        line: mutant.line,
        column: mutant.column,
        mutator: mutant.mutator,
      })),
      timeouts: unresolvedTimeouts.map((mutant) => ({
        id: mutant.id,
        fingerprint: mutant.fingerprint,
        line: mutant.line,
        column: mutant.column,
        mutator: mutant.mutator,
      })),
    },
  },
};

const lines = [
  "# Mutation evidence — changed lines",
  "",
  `- Base: \`${base}\``,
  `- Head: \`${head}\``,
  `- Source: \`${source}\``,
  `- Tests: \`${tests}\``,
  `- Selection: ${selection.mode}; executed ${selection.executed_test_files.length} file(s), covering ${selection.covered_test_files.length}; ${selection.unnecessary_tests}/${selection.total_tests} tests did not cover a mutant`,
  `- Changed ranges: ${ranges.map(([a, b]) => (a === b ? `\`${a}\`` : `\`${a}-${b}\``)).join(", ")}`,
  `- Runner: Vitest, per-test coverage`,
  `- Tool: StrykerJS ${strykerVersion ?? "unknown"}`,
  `- Execution: **${executionStatus}**`,
  `- Adjudication: **${unresolvedSurvivors.length + unresolvedNoCoverage.length + unresolvedTimeouts.length === 0 ? "resolved" : "unresolved"}**`,
  `- Verdict: **${verdict}** (${code})`,
  "",
  `Totals: ${resolved.length} mutants, ${counts.killed} killed, ${counts.survived} survived, ${counts.no_coverage} no coverage, ${counts.timeout} timeout, ${counts.error} error.`,
  "",
];
if (baselineStatus === "compared") {
  lines.push(
    `Baseline: ${baselineSummary.matched} matched, ${baselineSummary.added} added, ${baselineSummary.removed} removed by line-shift match key.`,
    "",
  );
}
if (survivors.length > 0) {
  lines.push("## Survivors", "");
  for (const mutant of survivors) {
    const disposition = mutant.adjudication
      ? `adjudicated: ${mutant.adjudication.status} (${mutant.adjudication.reason ?? "no reason"})`
      : "**unresolved**";
    const baseline = mutant.baseline_status
      ? `; baseline ${mutant.baseline_status}`
      : "";
    lines.push(
      `- id ${mutant.id} — line ${mutant.line}:${mutant.column} — ${mutant.mutator} → \`${String(mutant.replacement).slice(0, 100)}\` — ${disposition}${baseline} — fingerprint \`${mutant.fingerprint}\``,
    );
  }
  lines.push("");
}
if (noCoverage.length > 0) {
  lines.push("## No coverage", "");
  for (const mutant of noCoverage) {
    const disposition = mutant.adjudication
      ? `adjudicated: ${mutant.adjudication.status}`
      : "**unresolved**";
    lines.push(
      `- id ${mutant.id} — line ${mutant.line}:${mutant.column} — ${mutant.mutator} — ${disposition} — fingerprint \`${mutant.fingerprint}\``,
    );
  }
  lines.push("");
}
if (timeouts.length > 0) {
  lines.push("## Timeouts", "");
  for (const mutant of timeouts) {
    const disposition = mutant.adjudication
      ? `adjudicated: ${mutant.adjudication.status}`
      : "**unresolved**";
    lines.push(
      `- id ${mutant.id} — line ${mutant.line}:${mutant.column} — ${mutant.mutator} — ${disposition} — fingerprint \`${mutant.fingerprint}\``,
    );
  }
  lines.push("");
}
if (staleDecisions.length > 0) {
  lines.push("## Stale adjudications", "");
  for (const key of staleDecisions) lines.push(`- \`${key}\``);
  lines.push("");
}
lines.push("## Adjudication", "");
lines.push(
  "Use `equivalent` only when a reviewer determines the mutation does not change relevant behavior. Use `waived` only when an owner explicitly accepts the risk; include `owner` and preferably `expires`. `accepted` is intentionally unsupported. Survivors remain in this report even after adjudication.",
);
lines.push("");

const exitCode =
  verdict === "pass"
    ? 0
    : verdict === "fail"
      ? 1
      : verdict === "incomplete"
        ? 3
        : 2;
writeEvidence(evidence, lines.join("\n"), exitCode);
