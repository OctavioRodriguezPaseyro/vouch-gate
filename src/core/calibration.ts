import { resolve } from "node:path";
import type {
  CalibrationResult,
  CalibrationStatus,
  Claim,
} from "../schema/index.js";
import { runCheck, type RunContext } from "./runner.js";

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
  const bad = await runCheck(claim, context, {
    mode: "calibration_bad",
    fixture: resolve(context.repoRoot, claim.calibration.bad),
    artifactDir: resolve(baseDir, "bad"),
  });

  let status: CalibrationStatus;
  if (good.status === "error" || bad.status === "error") {
    status = "error";
  } else if (good.status === "pass" && bad.status === "fail") {
    status = "calibrated";
  } else {
    status = "uncalibrated";
  }

  return {
    good: good.status,
    bad: bad.status,
    status,
    good_summary: good.summary,
    bad_summary: bad.summary,
  };
}

function safeName(id: string): string {
  return id.replace(/[^A-Za-z0-9._-]/g, "_");
}
