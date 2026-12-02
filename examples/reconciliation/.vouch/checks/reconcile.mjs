#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const fixture = process.env.VOUCH_FIXTURE ?? ".vouch/fixtures/good.json";
const data = JSON.parse(readFileSync(fixture, "utf8"));

let shapeError = null;
if (!data.dashboard || !Number.isFinite(Number(data.dashboard.total))) {
  shapeError = "dashboard.total is missing or not a finite number";
}
if (!Array.isArray(data.source)) {
  shapeError ??= "source must be an array";
}
const sourceRows = Array.isArray(data.source) ? data.source : [];
for (const [index, row] of sourceRows.entries()) {
  if (!Number.isFinite(Number(row.amount))) {
    shapeError ??= `source[${index}].amount is missing or not a finite number`;
    break;
  }
}

const sourceTotal = sourceRows.reduce(
  (sum, row) => sum + Number(row.amount),
  0,
);
const dashboardTotal = shapeError ? NaN : Number(data.dashboard.total);
const tolerance = Number(data.tolerance ?? 0.01);
const difference = Math.abs(sourceTotal - dashboardTotal);
const pass = !shapeError && difference <= tolerance;

const code = shapeError
  ? "INVALID_INPUT"
  : sourceRows.length === 0 && dashboardTotal !== 0
    ? "SOURCE_EMPTY"
    : difference > tolerance
      ? "TOTAL_MISMATCH"
      : "OK";

const result = {
  status: pass ? "pass" : "fail",
  code,
  summary:
    shapeError ??
    "dashboard=" +
      dashboardTotal +
      " source=" +
      sourceTotal +
      " diff=" +
      difference,
  details: shapeError
    ? { error: "INVALID_INPUT", reason: shapeError }
    : {
        dashboard_total: dashboardTotal,
        source_total: sourceTotal,
        difference,
        tolerance,
        rows: sourceRows.length,
      },
  metrics: shapeError
    ? { rows: sourceRows.length }
    : {
        dashboard_total: dashboardTotal,
        source_total: sourceTotal,
        difference,
        rows: sourceRows.length,
      },
  artifacts: ["report.json"],
};

const artifactDir = process.env.VOUCH_ARTIFACT_DIR;
if (artifactDir) {
  writeFileSync(
    resolve(artifactDir, "report.json"),
    JSON.stringify(result.details, null, 2),
  );
}

const resultFile = process.env.VOUCH_RESULT_FILE;
if (resultFile) {
  writeFileSync(resultFile, JSON.stringify(result));
} else {
  console.log(JSON.stringify(result));
}
process.exit(pass ? 0 : 1);
