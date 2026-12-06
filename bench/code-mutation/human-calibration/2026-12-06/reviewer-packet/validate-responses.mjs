import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const cases = JSON.parse(readFileSync(join(here, "cases.json"), "utf8"));
const hashes = JSON.parse(readFileSync(join(here, "hashes.json"), "utf8"));
const responsesPath = process.argv[2] ?? join(here, "responses.json");
const responses = JSON.parse(readFileSync(responsesPath, "utf8"));

const allowed = {
  behavior_change: new Set(["equivalent", "non_equivalent", "indeterminate"]),
  contract_scope: new Set(["in_scope", "out_of_scope", "indeterminate"]),
  timeout_origin: new Set([
    "mutation_induced_timeout",
    "infrastructure_timeout",
    "unknown_timeout",
  ]),
};
const errors = [];
for (const field of ["reviewer", "reviewed_at", "attestation"]) {
  if (typeof responses[field] !== "string" || responses[field].trim() === "") {
    errors.push(`${field} is required`);
  }
}
if (!["owner", "independent"].includes(responses.reviewer_role)) {
  errors.push("reviewer_role must be owner or independent");
}
if (responses.reviewer_role === "independent") {
  if (responses.independent_of_adapter_and_prior_review !== true) {
    errors.push(
      "independent reviewer must set independent_of_adapter_and_prior_review to true",
    );
  }
  if (responses.completed_before_unblinding !== true) {
    errors.push("independent reviewer must complete before unblinding");
  }
} else if (responses.reviewer_role === "owner") {
  if (responses.independent_of_adapter_and_prior_review !== false) {
    errors.push(
      "owner review must set independent_of_adapter_and_prior_review to false",
    );
  }
  if (
    typeof responses.owner_review_basis !== "string" ||
    responses.owner_review_basis.trim() === ""
  ) {
    errors.push("owner review requires owner_review_basis");
  }
}
if (responses.packet_sha256 !== hashes.packet_sha256) {
  errors.push("packet_sha256 does not match hashes.json");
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
    errors.push(`${key}: runner_outcome is immutable`);
  }
  for (const field of ["behavior_change", "contract_scope"]) {
    if (!allowed[field].has(response[field])) {
      errors.push(`${key}: invalid ${field}: ${response[field]}`);
    }
  }
  if (entry.timeout_origin_required) {
    if (!allowed.timeout_origin.has(response.timeout_origin)) {
      errors.push(`${key}: invalid timeout_origin: ${response.timeout_origin}`);
    }
  } else if (
    response.timeout_origin !== null &&
    response.timeout_origin !== "not_applicable"
  ) {
    errors.push(`${key}: timeout_origin must be null or not_applicable`);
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
  console.error(`Human calibration validation failed:\n${errors.join("\n")}`);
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
      reviewer_role: responses.reviewer_role,
      reviewed_at: responses.reviewed_at,
      owner_review_basis: responses.owner_review_basis ?? null,
      responses_sha256: hash,
      packet_sha256: responses.packet_sha256,
      cases: expected.size,
      note: "Record this hash before unblinding. The custodian holds the sealed labels and comparator.",
    },
    null,
    2,
  )}\n`,
);
console.log(`Human calibration valid: ${expected.size} cases.`);
console.log(`SHA-256: ${hash}`);
