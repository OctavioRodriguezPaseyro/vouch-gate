import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type {
  Calibration,
  CalibrationCaseResult,
  CalibrationResult,
  CalibrationStatus,
  Claim,
  EvidenceClaim,
} from "../schema/index.js";
import { runCheck, type RunCheckOptions, type RunContext } from "./runner.js";

export interface NormalizedCalibrationCase {
  name: string;
  path: string;
  expectCode?: string;
  expectSummary?: string;
}

/**
 * Expand the legacy `bad: path` / `bad: [paths]` fields and the newer
 * `cases` list into one ordered list. The first case is kept in the
 * `bad` field of the evidence result for schema v1 compatibility.
 */
export function calibrationCases(
  calibration: Calibration,
): NormalizedCalibrationCase[] {
  const cases: NormalizedCalibrationCase[] = [];

  if (typeof calibration.bad === "string") {
    cases.push({ name: "bad", path: calibration.bad });
  } else if (Array.isArray(calibration.bad)) {
    calibration.bad.forEach((path, index) => {
      cases.push({ name: `bad-${index + 1}`, path });
    });
  }

  for (const item of calibration.cases) {
    cases.push({
      name: item.name,
      path: item.bad,
      expectCode: item.expect?.code,
      expectSummary: item.expect?.summary_contains,
    });
  }

  return cases;
}

export async function runCalibration(
  claim: Claim,
  context: RunContext,
): Promise<CalibrationResult | undefined> {
  if (!claim.calibration) return undefined;

  const baseDir = resolve(
    context.artifactRoot,
    `calibration-${safeName(claim.id)}`,
  );
  const runs = claim.calibration.runs;
  const good = aggregateRuns(
    await runRepeated(
      claim,
      context,
      {
        mode: "calibration_good",
        fixture: resolve(context.repoRoot, claim.calibration.good),
        artifactDir: resolve(baseDir, "good"),
      },
      runs,
    ),
    runs,
  );

  const cases: CalibrationCaseResult[] = [];
  for (const [index, item] of calibrationCases(claim.calibration).entries()) {
    const fixture = resolve(context.repoRoot, item.path);
    if (!existsSync(fixture)) {
      cases.push({
        name: item.name,
        path: item.path,
        status: "error",
        expected_code: item.expectCode,
        reason_verified: false,
        summary: "calibration fixture is missing",
      });
      continue;
    }

    const result = aggregateRuns(
      await runRepeated(
        claim,
        context,
        {
          mode: "calibration_bad",
          fixture,
          artifactDir: resolve(
            baseDir,
            `bad-${index + 1}-${safeName(item.name)}`,
          ),
        },
        runs,
      ),
      runs,
    );

    const reasonVerified = checkExpectedReason(result, item);
    cases.push({
      name: item.name,
      path: item.path,
      status: result.status,
      code: result.code,
      expected_code: item.expectCode,
      reason_verified: reasonVerified,
      summary: result.summary,
    });
  }

  let status: CalibrationStatus;
  if (
    good.status === "error" ||
    cases.length === 0 ||
    cases.some((item) => item.status === "error")
  ) {
    status = "error";
  } else if (
    good.status !== "pass" ||
    cases.some((item) => item.status !== "fail")
  ) {
    status = "uncalibrated";
  } else if (cases.every((item) => item.reason_verified)) {
    status = "calibrated";
  } else {
    status = "unverified";
  }

  return {
    good: good.status,
    bad: cases[0]?.status ?? "error",
    status,
    cases,
    good_summary: good.summary,
    bad_summary: cases[0]?.summary,
  };
}

function checkExpectedReason(
  result: { status: string; code?: string; summary: string },
  expected: NormalizedCalibrationCase,
): boolean {
  if (!expected.expectCode && !expected.expectSummary) return true;
  if (result.status !== "fail") return false;
  if (expected.expectCode && result.code !== expected.expectCode) return false;
  if (
    expected.expectSummary &&
    !result.summary.includes(expected.expectSummary)
  ) {
    return false;
  }
  return true;
}

async function runRepeated(
  claim: Claim,
  context: RunContext,
  options: RunCheckOptions,
  runs: number,
): Promise<EvidenceClaim[]> {
  const baseArtifactDir = options.artifactDir;
  if (!baseArtifactDir) {
    throw new Error("calibration runs require an artifact directory");
  }

  const results: EvidenceClaim[] = [];
  for (let index = 0; index < runs; index++) {
    const artifactDir =
      index === 0 ? baseArtifactDir : `${baseArtifactDir}-run-${index + 1}`;
    results.push(await runCheck(claim, context, { ...options, artifactDir }));
  }
  return results;
}

function aggregateRuns(results: EvidenceClaim[], runs: number): EvidenceClaim {
  const first = results[0];
  if (!first) {
    throw new Error("calibration produced no runs");
  }
  if (results.length === 1) return first;

  const signatures = results.map(
    (result) => `${result.status}\u0000${result.code ?? ""}`,
  );
  const artifacts = dedupeArtifacts(
    results.flatMap((result) => result.artifacts),
  );
  const missing = [
    ...new Set(results.flatMap((result) => result.missing_artifacts)),
  ];
  const duration = results.reduce((sum, result) => sum + result.duration_ms, 0);

  if (new Set(signatures).size > 1) {
    const observed = results
      .map(
        (result) => `${result.status}${result.code ? `/${result.code}` : ""}`,
      )
      .join(", ");
    return {
      ...first,
      status: "error",
      code: "CALIBRATION_FLAKY",
      summary: `flaky across ${runs} runs: ${observed}`,
      duration_ms: duration,
      artifacts,
      missing_artifacts: missing,
    };
  }

  return {
    ...first,
    duration_ms: duration,
    artifacts,
    missing_artifacts: missing,
  };
}

function dedupeArtifacts(
  artifacts: EvidenceClaim["artifacts"],
): EvidenceClaim["artifacts"] {
  const seen = new Set<string>();
  return artifacts.filter((artifact) => {
    if (seen.has(artifact.path)) return false;
    seen.add(artifact.path);
    return true;
  });
}

function safeName(id: string): string {
  return id.replace(/[^A-Za-z0-9._-]/g, "_");
}
