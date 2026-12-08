import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VouchError } from "../core/errors.js";
import { runProcess } from "../core/process.js";

export interface TestOptions {
  runner?: string;
  file?: string;
  name?: string;
  minTests?: number;
  env?: string[];
  cwd?: string;
}

export function parseEnvAssignments(values: string[]): Record<string, string> {
  const env: Record<string, string> = {};
  for (const value of values) {
    const index = value.indexOf("=");
    if (index <= 0) {
      throw new VouchError(`--env expects KEY=VALUE, got: ${value}`);
    }
    const key = value.slice(0, index);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      throw new VouchError(`invalid environment variable name: ${key}`);
    }
    env[key] = value.slice(index + 1);
  }
  return env;
}

interface JestAssertion {
  fullName?: string;
  title?: string;
  status?: string;
}

export const JEST_TIMEOUT_MS = 15 * 60_000;

export function jestArgs(
  file: string,
  reportPath: string,
  name?: string,
): string[] {
  const args = [
    "--no-install",
    "jest",
    file,
    "--runInBand",
    "--json",
    `--outputFile=${reportPath}`,
  ];
  if (name) args.push("-t", name);
  return args;
}

interface JestReport {
  numPassedTests?: number;
  numFailedTests?: number;
  numPendingTests?: number;
  numTotalTests?: number;
  testResults?: Array<{ assertionResults?: JestAssertion[] }>;
}

export interface ParsedTestReport {
  status: "pass" | "fail" | "error";
  code: string;
  summary: string;
  failing: string[];
  metrics: Record<string, number>;
}

export function parseJestReport(
  report: JestReport,
  minTests: number,
): ParsedTestReport {
  const passed = report.numPassedTests ?? 0;
  const failed = report.numFailedTests ?? 0;
  const pending = report.numPendingTests ?? 0;
  const total = passed + failed;
  const failing = [
    ...new Set(
      (report.testResults ?? []).flatMap((result) =>
        (result.assertionResults ?? [])
          .filter((assertion) => assertion.status === "failed")
          .map(
            (assertion) =>
              assertion.fullName ?? assertion.title ?? "(unnamed test)",
          ),
      ),
    ),
  ];
  const metrics = {
    tests: total,
    passed,
    failed,
    pending,
    min_tests: minTests,
  };

  if (total < minTests) {
    return {
      status: "error",
      code: "NOT_ENOUGH_TESTS",
      summary: `expected at least ${minTests} test(s), found ${total}`,
      failing,
      metrics,
    };
  }
  if (failed > 0) {
    return {
      status: "fail",
      code: "TEST_FAILED",
      summary: `${passed} passed, ${failed} failed`,
      failing,
      metrics,
    };
  }
  return {
    status: "pass",
    code: "OK",
    summary: `${passed} passed`,
    failing,
    metrics,
  };
}

export async function testCommand(options: TestOptions = {}): Promise<number> {
  const runner = options.runner ?? "jest";
  if (runner !== "jest") {
    throw new VouchError("vouch test currently supports --runner jest.");
  }
  if (!options.file) {
    throw new VouchError("vouch test requires --file <path>.");
  }
  const minTests = options.minTests ?? 1;
  if (!Number.isInteger(minTests) || minTests < 1) {
    throw new VouchError("vouch test --min-tests must be a positive integer.");
  }

  const artifactDir = process.env.VOUCH_ARTIFACT_DIR ?? tmpdir();
  mkdirSync(artifactDir, { recursive: true });
  const reportPath = join(
    artifactDir,
    `jest-${safeName(options.file)}-${process.pid}.json`,
  );
  const args = jestArgs(options.file, reportPath, options.name);

  const command = process.platform === "win32" ? "npx.cmd" : "npx";
  const extraEnv = parseEnvAssignments(options.env ?? []);
  const result = await runProcess(command, args, {
    cwd: options.cwd ?? process.cwd(),
    env: { ...process.env, ...extraEnv },
    timeoutMs: JEST_TIMEOUT_MS,
  });

  let parsed: ParsedTestReport;
  if (existsSync(reportPath)) {
    try {
      parsed = parseJestReport(
        JSON.parse(readFileSync(reportPath, "utf8")) as JestReport,
        minTests,
      );
    } catch {
      parsed = {
        status: "error",
        code: "JEST_REPORT_INVALID",
        summary: "Jest did not produce a valid JSON report",
        failing: [],
        metrics: { min_tests: minTests },
      };
    }
  } else {
    const detail =
      firstUsefulLine(result.stderr) ?? firstUsefulLine(result.stdout);
    parsed = {
      status: "error",
      code: "JEST_ERROR",
      summary: `Jest did not produce a report${detail ? `: ${detail}` : ""}`,
      failing: [],
      metrics: { min_tests: minTests },
    };
  }

  if (result.timedOut) {
    parsed = {
      status: "error",
      code: "JEST_TIMEOUT",
      summary: `Jest timed out after ${JEST_TIMEOUT_MS / 60_000} minutes`,
      failing: [],
      metrics: parsed.metrics,
    };
  } else if (result.exitCode !== 0 && parsed.metrics.tests === 0) {
    const detail =
      firstUsefulLine(result.stderr) ?? firstUsefulLine(result.stdout);
    parsed = {
      status: "error",
      code: "JEST_ERROR",
      summary: `Jest failed before running tests${detail ? `: ${detail}` : ""}`,
      failing: [],
      metrics: parsed.metrics,
    };
  } else if (parsed.status === "pass" && result.exitCode !== 0) {
    parsed = {
      status: "error",
      code: "JEST_ERROR",
      summary: `Jest exited ${result.exitCode ?? "unknown"} without failing tests`,
      failing: [],
      metrics: parsed.metrics,
    };
  }

  const output = {
    ...parsed,
    details: {
      file: options.file,
      name: options.name ?? null,
      exit_code: result.exitCode,
    },
  };
  const resultFile = process.env.VOUCH_RESULT_FILE;
  if (resultFile) {
    writeFileSync(resultFile, JSON.stringify(output));
  } else {
    console.log(JSON.stringify(output));
  }
  return parsed.status === "pass" ? 0 : parsed.status === "fail" ? 1 : 2;
}

function firstUsefulLine(text: string): string | undefined {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
}

function safeName(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]/g, "_");
}
