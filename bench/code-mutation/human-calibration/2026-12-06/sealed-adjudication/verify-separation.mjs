import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const reviewer = join(here, "..", "reviewer-packet");
const strict = process.argv.includes("--strict");
const errors = [];
const warnings = [];

const reviewerAllowed = new Set([
  "README.md",
  "REVIEW-BRIEF.md",
  "CONTRACT-EVIDENCE.md",
  "cases.json",
  "cases.md",
  "responses-template.json",
  "hashes.json",
  "validate-responses.mjs",
  "responses.json",
  "responses.sha256",
  "responses-validation.json",
]);
const sealedAllowed = new Set([
  "README.md",
  "labels-ai.json",
  "hashes.json",
  "build.mjs",
  "compare-human.mjs",
  "verify-separation.mjs",
  "comparison.json",
  "comparison.md",
]);

for (const name of readdirSync(reviewer)) {
  if (!reviewerAllowed.has(name)) {
    errors.push(`unexpected reviewer-packet file: ${name}`);
  }
}
for (const name of readdirSync(here)) {
  if (!sealedAllowed.has(name)) {
    errors.push(`unexpected sealed-adjudication file: ${name}`);
  }
}
for (const forbidden of [
  "labels-ai.json",
  "compare-human.mjs",
  "comparison.json",
  "comparison.md",
]) {
  if (existsSync(join(reviewer, forbidden))) {
    errors.push(`reviewer packet contains sealed artifact: ${forbidden}`);
  }
}
if (!existsSync(join(here, "labels-ai.json"))) {
  errors.push("sealed-adjudication is missing labels-ai.json");
}
if (!existsSync(join(here, "compare-human.mjs"))) {
  errors.push("sealed-adjudication is missing compare-human.mjs");
}

const reviewerHashes = JSON.parse(
  readFileSync(join(reviewer, "hashes.json"), "utf8"),
);
const sealedHashes = JSON.parse(
  readFileSync(join(here, "hashes.json"), "utf8"),
);
if ("labels_ai_sha256" in reviewerHashes) {
  errors.push("reviewer-packet/hashes.json contains labels_ai_sha256");
}
if (!("labels_ai_sha256" in sealedHashes)) {
  errors.push("sealed-adjudication/hashes.json is missing labels_ai_sha256");
}
if (reviewerHashes.packet_sha256 !== sealedHashes.packet_sha256) {
  errors.push("packet hash differs between reviewer and sealed hashes");
}

const sealedMode = statSync(here).mode & 0o777;
if ((sealedMode & 0o077) !== 0) {
  warnings.push(
    `sealed-adjudication mode is ${sealedMode.toString(8)}; run chmod 700 sealed-adjudication and chmod 600 sealed-adjudication/* for custody.`,
  );
}
const labelsMode = statSync(join(here, "labels-ai.json")).mode & 0o777;
if ((labelsMode & 0o077) !== 0) {
  warnings.push(
    `labels-ai.json mode is ${labelsMode.toString(8)}; run chmod 600 sealed-adjudication/labels-ai.json.`,
  );
}

if (errors.length > 0) {
  console.error(`Separation check failed:\n${errors.join("\n")}`);
  process.exit(2);
}
for (const warning of warnings) console.warn(`warning: ${warning}`);
if (strict && warnings.length > 0) {
  console.error("Strict separation check failed on permissions.");
  process.exit(2);
}
console.log("separation ok");
