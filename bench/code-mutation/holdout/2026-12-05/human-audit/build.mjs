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
  "## Contract investigation",
  "",
  "For each case, distinguish observable behavior from contractual behavior:",
  "",
  "- Is the behavior documented, schema-defined, or explicitly guaranteed by the CLI/interface?",
  "- Are there consumers or tests that legitimately depend on it?",
  "- Is it a deliberate decision or an incidental consequence of the implementation?",
  "- What would be allowed to change without being a regression?",
  "- If the contract is unclear, use `contract_scope: indeterminate` rather than adding a guarantee retroactively.",
  "",
  "Ordering is a useful test of this boundary: an observable array order is not automatically a contractual guarantee.",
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
writeFileSync(
  join(here, "CONTRACT-EVIDENCE.md"),
  `# Contract evidence checklist

Use this for every case, not only for a suspected disagreement.

1. Where is the behavior specified? Check \`../ai-review/packet/repo/docs/claims.md\`, source comments, schemas, CLI docs, and the test names.
2. Is the behavior part of an interface another component consumes, or only an internal implementation detail?
3. Is the ordering/representation/field deliberate, or incidental to traversal/insertion order?
4. Is there a documented guarantee, or would a guarantee be invented after the fact?
5. If an observable difference exists but the contract is unclear, classify it as \`indeterminate\`.

Do not treat A, B, or C as votes. A human may disagree with all of them.
`,
);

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
2. Read \`REVIEW-BRIEF.md\`, \`CONTRACT-EVIDENCE.md\`, and \`cases.md\`.
3. Copy \`responses-template.json\` to \`responses.json\`.
4. Fill the human fields and attestations.
5. Run \`node validate-responses.mjs responses.json\` and record the SHA-256 before unblinding.
6. Only then run \`node compare-human.mjs responses.json\` to produce the comparison table.

The selection is all A/B/C disagreements plus four deterministic agreements. Selection is not a label. The audit is not extrapolated to 122 survivors.
`,
);

console.log(`Selected ${selectedCases.length} cases for human audit.`);
