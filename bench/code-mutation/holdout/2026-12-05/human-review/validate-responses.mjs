import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const cases = JSON.parse(readFileSync(join(here, "cases.json"), "utf8"));
const responsesPath = process.argv[2] ?? join(here, "responses.json");
const responses = JSON.parse(readFileSync(responsesPath, "utf8"));

const allowed = {
  behavior_change: new Set(["equivalent", "non_equivalent", "indeterminate"]),
  contract_scope: new Set(["in_scope", "out_of_scope", "indeterminate"]),
  detection_relevance: new Set([
    "relevant",
    "incidental",
    "indeterminate",
    "not_applicable",
  ]),
};
const errors = [];
for (const [field, value] of [
  ["reviewer", responses.reviewer],
  ["reviewed_at", responses.reviewed_at],
  ["attestation", responses.attestation],
]) {
  if (typeof value !== "string" || value.trim() === "") {
    errors.push(`${field} is required`);
  }
}
if (responses.independent_of_adapter_and_prior_review !== true) {
  errors.push("independent_of_adapter_and_prior_review must be true");
}
if (responses.completed_before_unblinding !== true) {
  errors.push("completed_before_unblinding must be true");
}

const expected = new Map(
  cases.cases.map((entry) => [entry.decision_key, entry]),
);
const seen = new Set();
for (const [key, response] of Object.entries(responses.responses ?? {})) {
  const entry = expected.get(key);
  if (!entry) {
    errors.push(`unexpected decision key: ${key}`);
    continue;
  }
  seen.add(key);
  if (response.runner_outcome !== entry.runner_outcome) {
    errors.push(
      `${key}: runner_outcome is immutable (expected ${entry.runner_outcome}, got ${response.runner_outcome})`,
    );
  }
  for (const field of [
    "behavior_change",
    "contract_scope",
    "detection_relevance",
  ]) {
    if (!allowed[field].has(response[field])) {
      errors.push(`${key}: invalid ${field}: ${response[field]}`);
    }
  }
  if (
    typeof response.justification !== "string" ||
    response.justification.trim() === ""
  ) {
    errors.push(`${key}: justification is required`);
  }
}
for (const key of expected.keys()) {
  if (!seen.has(key)) errors.push(`missing decision: ${key}`);
}

if (errors.length > 0) {
  console.error(`Response validation failed:\n${errors.join("\n")}`);
  process.exit(2);
}

const raw = readFileSync(responsesPath);
const hash = createHash("sha256").update(raw).digest("hex");
writeFileSync(join(here, "responses.sha256"), `${hash}  ${responsesPath}\n`);
writeFileSync(
  join(here, "responses-validation.json"),
  `${JSON.stringify(
    {
      validated_at: new Date().toISOString(),
      reviewer: responses.reviewer,
      reviewed_at: responses.reviewed_at,
      sample_freeze_commit: cases.sample_freeze_commit,
      corrected_sample_commit: cases.corrected_sample_commit,
      adapter_commit: cases.adapter_commit,
      responses_sha256: hash,
      cases: expected.size,
      note: "Record this hash before unblinding the prior adjudication.",
    },
    null,
    2,
  )}\n`,
);
console.log(`Responses valid: ${expected.size} cases.`);
console.log(`SHA-256: ${hash}`);
console.log("Record this hash before opening any prior labels.");
