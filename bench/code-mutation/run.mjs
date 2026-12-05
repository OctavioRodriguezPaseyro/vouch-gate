import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..", "..");
const reports = join(here, "reports");
mkdirSync(reports, { recursive: true });

const targets = [
  { source: "src/core/scope.ts", tests: "tests/scope.test.ts" },
  { source: "src/core/glob.ts", tests: "tests/glob.test.ts" },
  { source: "src/core/canonical.ts", tests: "tests/canonical.test.ts" },
  { source: "src/core/compare.ts", tests: "tests/compare.test.ts" },
  { source: "src/core/bundle.ts", tests: "tests/bundle.test.ts" },
  { source: "src/core/args.ts", tests: "tests/args.test.ts" },
];

const stryker =
  process.env.STRYKER_BIN ?? join(root, "node_modules", ".bin", "stryker");
const concurrency = process.env.MUTATION_CONCURRENCY ?? "4";
const runner = process.env.MUTATION_RUNNER ?? "vitest";

function slug(source) {
  return source.replace(/^src\//, "").replace(/[^a-zA-Z0-9]+/g, "-");
}

function runTarget(target) {
  const name = slug(target.source);
  const configPath = join(reports, `${name}.config.json`);
  const reportPath = join(reports, `${name}.report.json`);
  const config = {
    mutate: [target.source],
    testRunner: runner,
    ...(runner === "vitest"
      ? {
          coverageAnalysis: "perTest",
          vitest: { configFile: "vitest.config.ts" },
        }
      : {
          coverageAnalysis: "off",
          commandRunner: {
            command: `npx vitest run ${target.tests} --reporter=dot`,
          },
        }),
    reporters: ["json"],
    jsonReporter: { fileName: reportPath },
    timeoutMS: 30000,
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
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);

  console.log(`\n=== ${target.source} (${target.tests})`);
  const started = Date.now();
  const result = spawnSync(stryker, ["run", configPath], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, STRYKER_DISABLE_COLORS: "true" },
  });
  const duration_ms = Date.now() - started;
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  if (result.error) {
    console.error(`failed to start stryker: ${result.error.message}`);
  }

  let report;
  try {
    report = JSON.parse(readFileSync(reportPath, "utf8"));
  } catch (error) {
    return {
      source: target.source,
      tests: target.tests,
      duration_ms,
      error: result.error?.message ?? `missing report: ${String(error)}`,
      output: output.slice(-2000),
    };
  }

  const file = report.files?.[target.source];
  const mutants = file?.mutants ?? [];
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
  const scored = counts.killed + counts.survived + counts.timeout;
  const score = scored === 0 ? null : (counts.killed / scored) * 100;
  const survivors = mutants
    .filter((mutant) => mutant.status === "Survived")
    .map((mutant) => ({
      line: mutant.location.start.line + 1,
      column: mutant.location.start.column + 1,
      mutator: mutant.mutatorName,
      replacement: mutant.replacement,
    }));

  console.log(
    `${mutants.length} mutants, ${counts.killed} killed, ${counts.survived} survived, ${counts.no_coverage} no coverage, ${counts.timeout} timeout, ${counts.error} error, ${(duration_ms / 1000).toFixed(1)}s`,
  );

  return {
    source: target.source,
    tests: target.tests,
    runner,
    coverage_analysis: runner === "vitest" ? "perTest" : "off",
    duration_ms,
    exit_code: result.status,
    total: mutants.length,
    ...counts,
    score,
    survivors,
  };
}

const requested = process.argv.slice(2);
const selected =
  requested.length === 0
    ? targets
    : targets.filter(
        (target) =>
          requested.includes(target.source) ||
          requested.includes(slug(target.source)),
      );
if (selected.length === 0) {
  console.error(
    `No matching targets. Available: ${targets.map((target) => target.source).join(", ")}`,
  );
  process.exit(2);
}

const results = selected.map(runTarget);
const resultsPath = join(here, "results.json");
let previousTargets = [];
try {
  previousTargets = JSON.parse(readFileSync(resultsPath, "utf8")).targets ?? [];
} catch {
  previousTargets = [];
}
const bySource = new Map(
  previousTargets.map((result) => [result.source, result]),
);
for (const result of results) bySource.set(result.source, result);
const mergedResults = targets
  .map((target) => bySource.get(target.source))
  .filter(Boolean);

const payload = {
  generated_at: new Date().toISOString(),
  tool: "stryker",
  tool_version: (() => {
    try {
      return JSON.parse(
        readFileSync(
          join(
            root,
            "node_modules",
            "@stryker-mutator",
            "core",
            "package.json",
          ),
          "utf8",
        ),
      ).version;
    } catch {
      return null;
    }
  })(),
  runner,
  concurrency: Number(concurrency),
  targets: mergedResults,
};

writeFileSync(resultsPath, `${JSON.stringify(payload, null, 2)}\n`);

const lines = [
  "# Code mutation results",
  "",
  `Generated at ${payload.generated_at} with StrykerJS ${payload.tool_version ?? "unknown"}, ${payload.runner} runner (concurrency ${payload.concurrency}).`,
  "",
  "| File | Tests | Runner | Mutants | Killed | Survived | No coverage | Timeout/error | Score | Time |",
  "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
];
for (const result of mergedResults) {
  if (result.error) {
    lines.push(
      `| \`${result.source}\` | \`${result.tests}\` | ${result.runner} | — | — | — | — | error | — | ${(result.duration_ms / 1000).toFixed(1)}s |`,
    );
    continue;
  }
  const score = result.score === null ? "—" : `${result.score.toFixed(1)}%`;
  lines.push(
    `| \`${result.source}\` | \`${result.tests}\` | ${result.runner} | ${result.total} | ${result.killed} | ${result.survived} | ${result.no_coverage} | ${result.timeout + result.error} | ${score} | ${(result.duration_ms / 1000).toFixed(1)}s |`,
  );
}
lines.push("");
for (const result of mergedResults) {
  if (result.error) {
    lines.push(`## \`${result.source}\``, "", `Error: ${result.error}`, "");
    continue;
  }
  lines.push(`## \`${result.source}\``, "");
  if (result.survivors.length === 0) {
    lines.push("No survivors.", "");
    continue;
  }
  lines.push("Survivors:", "");
  for (const survivor of result.survivors.slice(0, 20)) {
    lines.push(
      `- line ${survivor.line}:${survivor.column} — ${survivor.mutator} → \`${String(survivor.replacement).slice(0, 100)}\``,
    );
  }
  if (result.survivors.length > 20) {
    lines.push(`- …and ${result.survivors.length - 20} more`);
  }
  lines.push("");
}

writeFileSync(join(here, "results.md"), `${lines.join("\n")}\n`);
console.log(`\nWrote ${join(here, "results.md")}`);
