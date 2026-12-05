import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const aiReview = join(here, "..", "ai-review");
const cases = JSON.parse(
  readFileSync(join(aiReview, "packet", "cases.json"), "utf8"),
);
const report = JSON.parse(readFileSync(join(aiReview, "report.json"), "utf8"));
const byKey = new Map(cases.cases.map((entry) => [entry.decision_key, entry]));
const selected = new Set(report.disagreements.map((row) => row.decision_key));
const agreementKeys = report.rows
  .filter((row) => !selected.has(row.decision_key))
  .map((row) => row.decision_key)
  .sort((a, b) =>
    createHash("sha256")
      .update(a)
      .digest("hex")
      .localeCompare(createHash("sha256").update(b).digest("hex")),
  );
for (const key of agreementKeys.slice(0, 4)) selected.add(key);

const selectedCases = [...selected]
  .sort()
  .map((key) => byKey.get(key))
  .filter(Boolean);

const payload = {
  generated_at: new Date().toISOString(),
  ai_review_freeze: "f3054ae",
  selection: {
    method:
      "all A/B/C collapsed disagreements plus four deterministic agreement cases chosen by SHA-256 of decision key",
    disagreements: report.disagreements.length,
    agreement_sample: 4,
    selected: selectedCases.length,
  },
  cases: selectedCases,
};
writeFileSync(
  join(here, "selection.json"),
  `${JSON.stringify(payload, null, 2)}\n`,
);
writeFileSync(
  join(here, "cases.json"),
  `${JSON.stringify(payload, null, 2)}\n`,
);

const lines = [
  "# Independent human audit — selected cases",
  "",
  "Do not read `../ai-review/report.md` or any response file until you have completed and hashed your audit.",
  "",
  "The cases were selected as all A/B/C disagreements plus a deterministic agreement sample. The selection is not a label.",
  "",
  "`runner_outcome` is frozen. Answer `behavior_change`, `contract_scope`, and optionally `detection_relevance`.",
  "",
  "`equivalent` means no relevant difference within the analyzed contract and domain, not a mathematical proof over all inputs.",
  "",
  "## Cases",
  "",
];
for (const [index, entry] of selectedCases.entries()) {
  lines.push(
    `### ${index + 1}. ${entry.target} — ${entry.source}:${entry.line}:${entry.column}`,
    "",
    `- Decision key: \`${entry.decision_key}\``,
    `- Mutator: ${entry.mutator}`,
    `- Replacement: \`${String(entry.replacement).slice(0, 160)}\``,
    `- Runner outcome (frozen): **${entry.runner_outcome}**`,
    `- Contract question: ${entry.contract_question}`,
    `- References: ${entry.contract_refs.map((ref) => `\`${ref}\``).join(", ")}`,
    "",
    "Source context:",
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
    ...(entry.covered_by.length > 0
      ? entry.covered_by.map((test) => `- \`${test.file}\` — ${test.name}`)
      : ["- No covering test recorded."]),
    "",
    "Response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.",
    "",
  );
}
writeFileSync(join(here, "cases.md"), `${lines.join("\n")}\n`);

const template = {
  reviewer: "",
  reviewed_at: "",
  independent_of_adapter_and_prior_review: false,
  completed_before_unblinding: false,
  attestation:
    "I completed this human audit before consulting the AI review or any prior labels.",
  ai_review_freeze: "f3054ae",
  sample_freeze_commit: cases.sample_freeze_commit,
  corrected_sample_commit: cases.corrected_sample_commit,
  adapter_commit: cases.adapter_commit,
  responses: Object.fromEntries(
    selectedCases.map((entry) => [
      entry.decision_key,
      {
        runner_outcome: entry.runner_outcome,
        behavior_change: "",
        contract_scope: "",
        detection_relevance: "not_applicable",
        justification: "",
        reproduction: null,
      },
    ]),
  ),
};
writeFileSync(
  join(here, "responses-template.json"),
  `${JSON.stringify(template, null, 2)}\n`,
);

writeFileSync(
  join(here, "README.md"),
  `# Human audit

This is a blind human audit of a subset of the 24 AI-reviewed mutations.

1. Do not read \`../ai-review/report.md\` or any AI response until complete.
2. Read \`cases.md\`.
3. Copy \`responses-template.json\` to \`responses.json\`.
4. Fill the human fields and attestations.
5. Run \`node validate-responses.mjs responses.json\` and record the SHA-256 before unblinding.
6. Only then compare with the AI review.

The selection is all A/B/C disagreements plus four deterministic agreements. Selection is not a label. The audit is not extrapolated to 122 survivors.
`,
);

console.log(`Selected ${selectedCases.length} cases for human audit.`);
