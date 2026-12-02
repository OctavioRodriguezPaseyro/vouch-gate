#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const fixture = process.env.VOUCH_FIXTURE;
const dataPath = fixture ?? "data/roles.json";
const roles = JSON.parse(readFileSync(dataPath, "utf8"));
const errors = [];
const seen = new Set();

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function addError(code, message) {
  errors.push({ code, message });
}

for (const role of roles) {
  const id = typeof role.id === "string" ? role.id.trim() : "";
  if (!id) addError("ROLE_ID_MISSING", "missing id");
  if (id && seen.has(id)) addError("ROLE_ID_DUPLICATE", `${id}: duplicate id`);
  if (id) seen.add(id);
  if (!role.validFrom || !isRealDate(role.validFrom)) {
    addError(
      "ROLE_DATE_INVALID",
      `${id || "<unknown>"}: invalid validFrom`,
    );
  }
  if (!["DAY", "MONTH", "YEAR"].includes(role.precision)) {
    addError(
      "ROLE_PRECISION_MISSING",
      `${id || "<unknown>"}: missing precision`,
    );
  }
  if (
    !role.source ||
    typeof role.source !== "string" ||
    role.source.trim().length === 0
  ) {
    addError("ROLE_SOURCE_MISSING", `${id || "<unknown>"}: missing source`);
  }
}

const result = {
  status: errors.length === 0 ? "pass" : "fail",
  code: errors[0]?.code ?? "ROLE_INTEGRITY_OK",
  summary: `${roles.length} roles checked; ${errors.length} errors`,
  details: { checked: roles.length, errors: errors.slice(0, 20) },
  metrics: { checked: roles.length, failed: errors.length },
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
process.exit(result.status === "pass" ? 0 : 1);
