#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { totalSessions } from "../../src/report.mjs";

const fixture = process.env.VOUCH_FIXTURE;
let roles;
let sessions;

if (fixture) {
  const data = JSON.parse(readFileSync(fixture, "utf8"));
  roles = data.roles;
  sessions = data.sessions;
} else {
  roles = JSON.parse(readFileSync("data/roles.json", "utf8"));
  sessions = JSON.parse(readFileSync("data/sessions.json", "utf8"));
}

const reportTotal = totalSessions(roles);
const sourceTotal = sessions.reduce((sum, row) => sum + Number(row.count), 0);
const difference = Math.abs(reportTotal - sourceTotal);
const tolerance = 0.01;
const pass = difference <= tolerance;

const result = {
  status: pass ? "pass" : "fail",
  code: pass ? "OK" : "TOTAL_MISMATCH",
  summary: `report=${reportTotal} source=${sourceTotal} diff=${difference}`,
  details: {
    report_total: reportTotal,
    source_total: sourceTotal,
    difference,
    tolerance,
  },
  metrics: {
    report_total: reportTotal,
    source_total: sourceTotal,
    difference,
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
