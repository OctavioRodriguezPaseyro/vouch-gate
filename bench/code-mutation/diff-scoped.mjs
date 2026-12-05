import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..", "..");

function usage() {
  console.error(`Usage:
  node bench/code-mutation/diff-scoped.mjs \\
    --base <git-ref> --source <file> --tests <test-file> \\
    [--out <dir>] [--baseline-report <report.json>] \\
    [--adjudications <adjudications.json>] [--json]

The current worktree is the head. The source and tests paths are relative to the repository root.`);
}

function option(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

const base = option("--base");
const source = option("--source");
const tests = option("--tests");
const outDir = option("--out");
const baselineReportPath = option("--baseline-report");
const adjudicationsPath = option("--adjudications");
const json = process.argv.includes("--json");
const allowDirty = process.argv.includes("--allow-dirty");

if (!base || !source || !tests) {
  usage();
  process.exit(2);
}

const stryker =
  process.env.STRYKER_BIN ?? join(root, "node_modules", ".bin", "stryker");
const concurrency = process.env.MUTATION_CONCURRENCY ?? "4";
if (!existsSync(stryker)) {
  console.error(
    `Stryker not found at ${stryker}. See bench/code-mutation/README.md for the isolated install command.`,
  );
  process.exit(2);
}

function git(args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  return result.status === 0 ? result.stdout : null;
}

const head = git(["rev-parse", "HEAD"])?.trim();
if (!head) {
  console.error("Could not resolve HEAD.");
  process.exit(2);
}
const dirty = git(["status", "--porcelain"])?.trim() ?? "";
if (dirty !== "" && !allowDirty) {
  console.error("Worktree is dirty. Commit the change or pass --allow-dirty.");
  process.exit(2);
}

function changedRanges() {
  const diff = git([
    "diff",
    "--unified=0",
    "--no-color",
    `${base}..HEAD`,
    "--",
    source,
  ]);
  if (diff === null) {
    console.error(`Could not diff ${base}..HEAD for ${source}.`);
    process.exit(2);
  }
  const ranges = [];
  for (const line of diff.split("\n")) {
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

const ranges = changedRanges();
const generatedAt = new Date().toISOString();
const reportDir =
  outDir ?? join(here, "diff-reports", generatedAt.replace(/[:.]/g, "-"));
mkdirSync(reportDir, { recursive: true });
const strykerReportPath = join(reportDir, "stryker-report.json");
const evidencePath = join(reportDir, "mutation-evidence.json");
const markdownPath = join(reportDir, "mutation-evidence.md");

function baseEvidence(extra) {
  return {
    schema_version: "0.1",
    generated_at: generatedAt,
    tool: "stryker",
    tool_version: null,
    runner: "vitest",
    coverage_analysis: "perTest",
    commit: head,
    base,
    source,
    tests,
    worktree_dirty: dirty !== "",
    changed_ranges: ranges,
    ...extra,
  };
}

function writeEvidence(evidence, markdown, exitCode) {
  writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`);
  writeFileSync(markdownPath, `${markdown}\n`);
  if (json) {
    process.stdout.write(`${JSON.stringify(evidence, null, 2)}\n`);
  } else {
    console.log(markdown);
    console.log(`Evidence: ${evidencePath}`);
  }
  process.exit(exitCode);
}

if (ranges.length === 0) {
  const evidence = baseEvidence({
    verdict: "not_applicable",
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
    result: {
      status: "not_applicable",
      code: "NO_MUTATION_TARGETS",
      summary: `No added or modified lines in ${source} between ${base} and HEAD.`,
      details: {},
    },
  });
  writeEvidence(
    evidence,
    `# Mutation evidence\n\nNo added or modified lines in \`${source}\` between \`${base}\` and \`HEAD\`.\n`,
    0,
  );
}

const mutate = ranges.map(([start, end]) => `${source}:${start}-${end}`);
const config = {
  mutate,
  testFiles: [tests],
  testRunner: "vitest",
  coverageAnalysis: "perTest",
  vitest: { configFile: "vitest.config.ts" },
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
  const evidence = baseEvidence({
    duration_ms,
    verdict: "error",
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
    result: {
      status: "error",
      code: "MUTATION_TOOL_ERROR",
      summary: `Stryker failed with exit ${run.status}.`,
      details: {
        stderr: (run.stderr ?? "").slice(-4000),
        stdout: (run.stdout ?? "").slice(-2000),
      },
    },
  });
  writeEvidence(
    evidence,
    `# Mutation evidence\n\nStryker failed. See \`${configPath}\`.\n`,
    2,
  );
}

const report = JSON.parse(readFileSync(strykerReportPath, "utf8"));
const file = report.files?.[source];
const sourceLines = file?.source?.split("\n") ?? [];
const toolVersion = (() => {
  try {
    return JSON.parse(
      readFileSync(
        join(root, "node_modules", "@stryker-mutator", "core", "package.json"),
        "utf8",
      ),
    ).version;
  } catch {
    return null;
  }
})();

function fingerprint(mutant) {
  const line = sourceLines[mutant.location.start.line]?.trim() ?? "";
  return createHash("sha256")
    .update(`${source}\0${mutant.mutatorName}\0${mutant.replacement}\0${line}`)
    .digest("hex")
    .slice(0, 16);
}

function statusCounts(mutants) {
  const counts = {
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

const baseline = new Map();
if (baselineReportPath) {
  const baselineReport = JSON.parse(readFileSync(baselineReportPath, "utf8"));
  const baselineFile = baselineReport.files?.[source];
  const baselineLines = baselineFile?.source?.split("\n") ?? [];
  for (const mutant of baselineFile?.mutants ?? []) {
    const line = baselineLines[mutant.location.start.line]?.trim() ?? "";
    const key = createHash("sha256")
      .update(
        `${source}\0${mutant.mutatorName}\0${mutant.replacement}\0${line}`,
      )
      .digest("hex")
      .slice(0, 16);
    baseline.set(key, mutant.status);
  }
}

const adjudications = adjudicationsPath
  ? JSON.parse(readFileSync(adjudicationsPath, "utf8"))
  : {};

const mutants = (file?.mutants ?? []).map((mutant) => {
  const key = fingerprint(mutant);
  const baselineStatus = baseline.get(key) ?? null;
  const adjudication =
    adjudications[key] ??
    adjudications[
      `${source}:${mutant.location.start.line + 1}:${mutant.mutatorName}`
    ] ??
    null;
  return {
    id: mutant.id,
    fingerprint: key,
    line: mutant.location.start.line + 1,
    column: mutant.location.start.column + 1,
    mutator: mutant.mutatorName,
    replacement: mutant.replacement,
    status: mutant.status,
    baseline_status: baselineStatus,
    baseline_class:
      baselineStatus === null
        ? "not_compared"
        : baselineStatus === mutant.status
          ? "same"
          : `changed:${baselineStatus}->${mutant.status}`,
    adjudication,
  };
});

const counts = statusCounts(file?.mutants ?? []);
const survivors = mutants.filter((mutant) => mutant.status === "Survived");
const noCoverage = mutants.filter((mutant) => mutant.status === "NoCoverage");
const timeouts = mutants.filter((mutant) => mutant.status === "Timeout");
const unresolvedSurvivors = survivors.filter((mutant) => !mutant.adjudication);
const unresolvedNoCoverage = noCoverage.filter(
  (mutant) => !mutant.adjudication,
);

let verdict = "pass";
let code = "OK";
let summary = `${counts.mutants ?? mutants.length} mutants on changed lines: ${counts.killed} killed, ${counts.survived} survived, ${counts.no_coverage} no coverage, ${counts.timeout} timeout.`;
if (counts.error > 0) {
  verdict = "error";
  code = "MUTATION_TOOL_ERROR";
} else if (unresolvedSurvivors.length > 0) {
  verdict = "fail";
  code = "MUTATION_SURVIVED";
  summary = `${unresolvedSurvivors.length} unadjudicated survivor(s) on changed lines; ${counts.killed} killed.`;
} else if (unresolvedNoCoverage.length > 0 || timeouts.length > 0) {
  verdict = "incomplete";
  code =
    unresolvedNoCoverage.length > 0
      ? "MUTATION_NO_COVERAGE"
      : "MUTATION_TIMEOUT";
  summary = `${unresolvedNoCoverage.length} changed-line mutant(s) have no covering test; ${timeouts.length} timed out.`;
}

const evidence = baseEvidence({
  duration_ms,
  verdict,
  config: { ...config, jsonReporter: undefined },
  totals: { mutants: mutants.length, ...counts },
  mutants,
  baseline_compared: baseline.size > 0,
  result: {
    status:
      verdict === "pass"
        ? "pass"
        : verdict === "not_applicable"
          ? "not_applicable"
          : verdict === "fail"
            ? "fail"
            : "error",
    code,
    summary,
    details: {
      source,
      base,
      commit: head,
      changed_ranges: ranges,
      totals: { mutants: mutants.length, ...counts },
      unresolved_survivors: unresolvedSurvivors.map((mutant) => ({
        fingerprint: mutant.fingerprint,
        line: mutant.line,
        mutator: mutant.mutator,
        replacement: mutant.replacement,
        baseline_status: mutant.baseline_status,
      })),
      unresolved_no_coverage: unresolvedNoCoverage.map((mutant) => ({
        fingerprint: mutant.fingerprint,
        line: mutant.line,
        mutator: mutant.mutator,
      })),
      timeouts: timeouts.map((mutant) => ({
        fingerprint: mutant.fingerprint,
        line: mutant.line,
        mutator: mutant.mutator,
      })),
    },
  },
});

const lines = [
  "# Mutation evidence — changed lines",
  "",
  `- Base: \`${base}\``,
  `- Head: \`${head}\``,
  `- Source: \`${source}\``,
  `- Tests: \`${tests}\``,
  `- Changed ranges: ${ranges.map(([a, b]) => (a === b ? `\`${a}\`` : `\`${a}-${b}\``)).join(", ")}`,
  `- Runner: Vitest, per-test coverage`,
  `- Tool: StrykerJS ${toolVersion ?? "unknown"}`,
  `- Verdict: **${verdict}** (${code})`,
  "",
  `Totals: ${mutants.length} mutants, ${counts.killed} killed, ${counts.survived} survived, ${counts.no_coverage} no coverage, ${counts.timeout} timeout, ${counts.error} error.`,
  "",
];
if (survivors.length > 0) {
  lines.push("## Survivors", "");
  for (const mutant of survivors) {
    const disposition = mutant.adjudication
      ? `adjudicated: ${mutant.adjudication.status} (${mutant.adjudication.reason ?? "no reason"})`
      : "**unadjudicated**";
    lines.push(
      `- line ${mutant.line}:${mutant.column} — ${mutant.mutator} → \`${String(mutant.replacement).slice(0, 100)}\` — ${disposition} — fingerprint \`${mutant.fingerprint}\``,
    );
  }
  lines.push("");
}
if (noCoverage.length > 0) {
  lines.push("## No coverage", "");
  for (const mutant of noCoverage) {
    lines.push(
      `- line ${mutant.line}:${mutant.column} — ${mutant.mutator} — fingerprint \`${mutant.fingerprint}\``,
    );
  }
  lines.push("");
}
if (timeouts.length > 0) {
  lines.push("## Timeouts", "");
  for (const mutant of timeouts) {
    lines.push(
      `- line ${mutant.line}:${mutant.column} — ${mutant.mutator} — fingerprint \`${mutant.fingerprint}\``,
    );
  }
  lines.push("");
}
lines.push("## Adjudication", "");
lines.push(
  "Map a fingerprint in an adjudications JSON file to `{ status, reason }`.",
);
lines.push("Accepted statuses: `equivalent`, `accepted`, `waived`.");
lines.push("");

writeEvidence(
  evidence,
  lines.join("\n"),
  verdict === "pass" ? 0 : verdict === "incomplete" ? 3 : 1,
);
