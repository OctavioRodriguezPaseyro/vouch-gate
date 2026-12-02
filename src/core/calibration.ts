import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type {
  Calibration,
  CalibrationCaseResult,
  CalibrationResult,
  CalibrationStatus,
  Claim,
} from "../schema/index.js";
import { runCheck, type RunContext } from "./runner.js";

export interface NormalizedCalibrationCase {
  name: string;
  path: string;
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
    cases.push({ name: item.name, path: item.bad });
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
  const good = await runCheck(claim, context, {
    mode: "calibration_good",
    fixture: resolve(context.repoRoot, claim.calibration.good),
    artifactDir: resolve(baseDir, "good"),
  });

  const cases: CalibrationCaseResult[] = [];
  for (const [index, item] of calibrationCases(claim.calibration).entries()) {
    const fixture = resolve(context.repoRoot, item.path);
    if (!existsSync(fixture)) {
      cases.push({
        name: item.name,
        path: item.path,
        status: "error",
        summary: "calibration fixture is missing",
      });
      continue;
    }

    const result = await runCheck(claim, context, {
      mode: "calibration_bad",
      fixture,
      artifactDir: resolve(baseDir, `bad-${index + 1}-${safeName(item.name)}`),
    });
    cases.push({
      name: item.name,
      path: item.path,
      status: result.status,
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
    good.status === "pass" &&
    cases.every((item) => item.status === "fail")
  ) {
    status = "calibrated";
  } else {
    status = "uncalibrated";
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

function safeName(id: string): string {
  return id.replace(/[^A-Za-z0-9._-]/g, "_");
}
