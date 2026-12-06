import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const cases = JSON.parse(readFileSync(join(here, "cases.json"), "utf8"));
const labelsPath = join(here, "labels-ai.json");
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
  "This is a blind calibration sample. Do not read `labels-ai.json` or the prior AI reports until you have completed and hashed `responses.json`.",
  "",
  "The references at the end of each case are for post-unblinding provenance. Use the source/test context in this packet before hashing; do not open the pilot reports early.",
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
const casesJsonText = `${JSON.stringify(cases, null, 2)}\n`;
writeFileSync(join(here, "cases.md"), casesText);

const packetSha256 = createHash("sha256")
  .update(casesJsonText)
  .update(casesText)
  .digest("hex");

const template = {
  reviewer: "",
  reviewed_at: "",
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
writeFileSync(join(here, "responses-template.json"), templateText);

const hash = (value) => createHash("sha256").update(value).digest("hex");
const hashes = {
  frozen_at: cases.frozen_at,
  cases_json_sha256: hash(casesJsonText),
  cases_md_sha256: hash(casesText),
  packet_sha256: packetSha256,
  responses_template_sha256: hash(templateText),
  labels_ai_sha256: labels ? hash(readFileSync(labelsPath)) : null,
  note: "Record packet_sha256 and the hashes before reviewing. Do not read labels-ai.json before responses.sha256 exists.",
};
writeFileSync(
  join(here, "hashes.json"),
  `${JSON.stringify(hashes, null, 2)}\n`,
);

console.log(`Wrote calibration packet: ${cases.cases.length} cases.`);
console.log(`Packet SHA-256: ${packetSha256}`);
