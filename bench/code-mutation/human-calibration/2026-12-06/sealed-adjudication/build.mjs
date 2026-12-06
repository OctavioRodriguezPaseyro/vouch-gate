import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const reviewer = join(here, "..", "reviewer-packet");
const casesPath = join(reviewer, "cases.json");
const labelsPath = join(here, "labels-ai.json");
const cases = JSON.parse(readFileSync(casesPath, "utf8"));
const labels = existsSync(labelsPath)
  ? JSON.parse(readFileSync(labelsPath, "utf8"))
  : null;
const labelsByKey = labels?.cases ?? {};

if (cases.cases.length !== 5) {
  throw new Error(`expected 5 cases, got ${cases.cases.length}`);
}
const keys = new Set();
for (const entry of cases.cases) {
  if (keys.has(entry.decision_key)) {
    throw new Error(`duplicate decision key: ${entry.decision_key}`);
  }
  keys.add(entry.decision_key);
  for (const field of [
    "decision_key",
    "label",
    "target",
    "source",
    "line",
    "column",
    "mutator",
    "replacement",
    "runner_outcome",
    "contract_question",
  ]) {
    if (entry[field] === undefined || entry[field] === "") {
      throw new Error(`${entry.decision_key}: missing ${field}`);
    }
  }
}
for (const key of Object.keys(labelsByKey)) {
  if (!keys.has(key)) throw new Error(`label for unknown case: ${key}`);
}

const lines = [
  "# Cross-pilot human calibration — five cases",
  "",
  `Frozen: ${cases.frozen_at}`,
  "",
  "This is a blind calibration sample. The custodian holds the sealed labels and the comparison. Do not seek them or the prior AI reports until you have completed and hashed `responses.json`.",
  "",
  "Use only this packet and the public source/tests. The references at the end of each case are for post-unblinding provenance.",
  "",
  "`runner_outcome` is frozen. Answer `behavior_change` and `contract_scope` for every case. For case D, also answer `timeout_origin`.",
  "",
  "## Case A",
  "",
];

for (const [index, entry] of cases.cases.entries()) {
  if (index > 0) {
    lines.push(`## Case ${entry.label}`, "");
  }
  lines.push(
    `**Target:** \`${entry.target}\`  `,
    `**Location:** \`${entry.source}:${entry.line}:${entry.column}-${entry.end_line}:${entry.end_column}\`  `,
    `**Mutator:** \`${entry.mutator}\`  `,
    `**Replacement:** \`${entry.replacement}\`  `,
    `**Runner outcome (frozen):** \`${entry.runner_outcome}\``,
    "",
    `**Contract question:** ${entry.contract_question}`,
    "",
    "```ts",
    ...entry.context.map(
      (line) =>
        `${line.mutated ? ">" : " "} ${String(line.line).padStart(4)} | ${line.text}`,
    ),
    "```",
    "",
    "Covered by tests:",
    "",
    ...entry.covered_by.map((test) => `- \`${test.file}\` — ${test.name}`),
    "",
    "References:",
    "",
    ...entry.references.map((ref) => `- \`${ref}\``),
    "",
    `Response fields: \`behavior_change\`, \`contract_scope\`${entry.timeout_origin_required ? ", `timeout_origin`" : ""}, \`justification\`, \`reproduction\`.`,
    "",
  );
}

const casesText = `${lines.join("\n")}\n`;
const casesJsonText = readFileSync(casesPath, "utf8");
writeFileSync(join(reviewer, "cases.md"), casesText);

const hash = (value) => createHash("sha256").update(value).digest("hex");
const packetSha256 = hash(`${casesJsonText}${casesText}`);

const template = {
  reviewer: "",
  reviewer_role: "",
  reviewed_at: "",
  owner_review_basis: "",
  independent_of_adapter_and_prior_review: false,
  completed_before_unblinding: false,
  attestation:
    "I completed this human calibration before consulting the AI labels or prior reports.",
  packet_sha256: packetSha256,
  responses: Object.fromEntries(
    cases.cases.map((entry) => [
      entry.decision_key,
      {
        runner_outcome: entry.runner_outcome,
        behavior_change: "",
        contract_scope: "",
        timeout_origin: entry.timeout_origin_required ? "" : null,
        justification: "",
        reproduction: null,
      },
    ]),
  ),
};
const templateText = `${JSON.stringify(template, null, 2)}\n`;
writeFileSync(join(reviewer, "responses-template.json"), templateText);

const reviewerHashes = {
  frozen_at: cases.frozen_at,
  cases_json_sha256: hash(casesJsonText),
  cases_md_sha256: hash(casesText),
  packet_sha256: packetSha256,
  responses_template_sha256: hash(templateText),
  note: "Record packet_sha256 before reviewing. The sealed labels and comparator are held by the custodian.",
};
const reviewerHashesText = `${JSON.stringify(reviewerHashes, null, 2)}\n`;
writeFileSync(join(reviewer, "hashes.json"), reviewerHashesText);

const sealedHashes = {
  ...reviewerHashes,
  reviewer_hashes_sha256: hash(reviewerHashesText),
  labels_ai_sha256: labels ? hash(readFileSync(labelsPath)) : null,
  note: "Custodian-only file. Do not include this directory in the reviewer packet.",
};
writeFileSync(
  join(here, "hashes.json"),
  `${JSON.stringify(sealedHashes, null, 2)}\n`,
);

console.log(`Wrote calibration packet: ${cases.cases.length} cases.`);
console.log(`Packet SHA-256: ${packetSha256}`);
console.log(`Reviewer packet: ${reviewer}`);
console.log(`Sealed adjudication: ${here}`);
