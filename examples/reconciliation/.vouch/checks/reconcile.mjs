#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const fixture = process.env.VOUCH_FIXTURE ?? ".vouch/fixtures/good.json";
const data = JSON.parse(readFileSync(fixture, "utf8"));

const sourceTotal = data.source.reduce(
  (sum, row) => sum + Number(row.amount),
  0,
);
const dashboardTotal = Number(data.dashboard.total);
const tolerance = Number(data.tolerance ?? 0.01);
const difference = Math.abs(sourceTotal - dashboardTotal);
const pass = difference <= tolerance;

const result = {
  status: pass ? "pass" : "fail",
  summary:
    "dashboard=" +
    dashboardTotal +
    " source=" +
    sourceTotal +
    " diff=" +
    difference,
  details: {
    dashboard_total: dashboardTotal,
    source_total: sourceTotal,
    difference,
    tolerance,
    rows: data.source.length,
  },
  metrics: {
    dashboard_total: dashboardTotal,
    source_total: sourceTotal,
    difference,
    rows: data.source.length,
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
