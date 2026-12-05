import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const holdout = join(here, "..");
const sample = JSON.parse(
  readFileSync(join(holdout, "adjudication", "sample-v2.json"), "utf8"),
);

const questions = {
  "claim-graph":
    "Does the graph contract require node type, label, and source-node presence in the JSON/Markdown/DOT output beyond the edges asserted by the tests?",
  "claim-sources":
    "Does the source-normalization contract require deduplication keys, relation filtering, conflict ordering, and diagnostic messages beyond the assertions in the test suite?",
  sources:
    "Does the source-check contract require issue paths, deduplication keys, and one issue per distinct source beyond the code assertions in the test suite?",
  "claim-doctor":
    "Does the doctor contract require diagnostic severity, counts, approval states, cycle detection, and source diagnostics beyond the code assertions in the test suite?",
};
const refs = {
  "claim-graph": [
    "src/core/claim-graph.ts",
    "tests/claim-graph.test.ts",
    "docs/claims.md",
  ],
  "claim-sources": [
    "src/core/claim-sources.ts",
    "tests/claim-sources.test.ts",
    "docs/claims.md",
  ],
  sources: ["src/core/sources.ts", "tests/sources.test.ts", "docs/claims.md"],
  "claim-doctor": [
    "src/core/claim-doctor.ts",
    "tests/claim-doctor.test.ts",
    "docs/claims.md",
  ],
};

const cases = [];
for (const entry of sample.selected) {
  const report = JSON.parse(
    readFileSync(
      join(holdout, "evidence", entry.target, "stryker-report.json"),
      "utf8",
    ),
  );
  const raw = report.files?.[entry.source]?.mutants?.find(
    (mutant) => mutant.id === entry.mutant_id,
  );
  const sourceLines = report.files?.[entry.source]?.source?.split("\n") ?? [];
  const start = Math.max(1, entry.line - 4);
  const end = Math.min(sourceLines.length, entry.line + 4);
  const context = [];
  for (let line = start; line <= end; line += 1) {
    context.push({
      line,
      text: sourceLines[line - 1] ?? "",
      mutated: line === entry.line,
    });
  }

  const testIdToInfo = new Map();
  for (const [file, data] of Object.entries(report.testFiles ?? {})) {
    for (const test of data.tests ?? []) {
      testIdToInfo.set(test.id, { file, name: test.name });
    }
  }
  const coveredTests = [];
  for (const id of raw?.coveredBy ?? []) {
    const info = testIdToInfo.get(id);
    if (info) coveredTests.push(info);
  }

  cases.push({
    decision_key: entry.decision_key,
    target: entry.target,
    source: entry.source,
    line: entry.line,
    column: entry.column,
    mutator: entry.mutator,
    replacement: entry.replacement,
    source_line: entry.source_line,
    context,
    covered_by: coveredTests,
    contract_question: questions[entry.target],
    contract_refs: refs[entry.target],
    runner_outcome: "survived",
  });
}

writeFileSync(
  join(here, "cases.json"),
  `${JSON.stringify(
    {
      sample_freeze_commit: sample.holdout_freeze_commit,
      corrected_sample_commit: "ead3868",
      adapter_commit: sample.adapter_commit,
      note: "Blind review packet. Do not consult adjudication/review-summary-v2.md or independent-review-v2.json before completing and hashing responses.json.",
      cases,
    },
    null,
    2,
  )}\n`,
);

const lines = [
  "# Blind human review packet — mutation holdout",
  "",
  "Do **not** read `../adjudication/review-summary-v2.md`, `../adjudication/independent-review-v2.json`, or any label file until you have completed, signed, and hashed `responses.json`.",
  "",
  "All 24 cases are surviving mutants from the corrected evidence. Line numbers are 1-based.",
  "",
  "## What is experimental and what is adjudicated",
  "",
  "| Field | Determined by | Mutable? |",
  "| --- | --- | --- |",
  "| `runner_outcome` | Stryker execution | **No** |",
  "| `behavior_change` | Human reviewer | Yes |",
  "| `contract_scope` | Human reviewer | Yes |",
  "| `detection_relevance` | Human reviewer, optional | Only for killed mutants |",
  "",
  "`runner_outcome` is already `survived` for every case. Do not edit it.",
  "",
  "`equivalent` means equivalent within the relevant behavior and domain examined, not a mathematical proof for all possible inputs.",
  "",
  "## Questions",
  "",
  "1. `behavior_change`: does the mutation change observable behavior? `equivalent`, `non_equivalent`, or `indeterminate`.",
  "2. `contract_scope`: is that behavior part of the contract this suite is meant to protect? `in_scope`, `out_of_scope`, or `indeterminate`.",
  "3. `detection_relevance`: optional; for killed mutants only. `relevant`, `incidental`, `indeterminate`, or `not_applicable`.",
  "",
  "A `non_equivalent` mutation is not automatically a missing test or a defect. Explain the observable difference and the contract boundary.",
  "",
  "## Contract questions",
  "",
  ...Object.entries(questions).map(
    ([target, question]) => `- **${target}:** ${question}`,
  ),
  "",
  "## Cases",
  "",
];
for (const [index, entry] of cases.entries()) {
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
    "Human response fields: `behavior_change`, `contract_scope`, `detection_relevance` (optional), `justification`, `reproduction`.",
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
    "I completed this review before consulting the prior adjudication labels.",
  sample_freeze_commit: sample.holdout_freeze_commit,
  corrected_sample_commit: "ead3868",
  adapter_commit: sample.adapter_commit,
  responses: Object.fromEntries(
    cases.map((entry) => [
      entry.decision_key,
      {
        runner_outcome: entry.runner_outcome,
        behavior_change: "",
        contract_scope: "",
        detection_relevance: "not_applicable",
        justification: "",
        reproduction: "",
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
  `# Blind human review

This directory is a review packet for 24 surviving mutants from the corrected holdout evidence.

## Review conditions

1. The reviewer did not implement the adapter or participate in the prior adjudication.
2. The reviewer receives the 24 cases in \`sample-v2.json\` / \`cases.json\`.
3. The reviewer completes and signs \`responses.json\` before consulting prior labels.
4. The response hash is computed and recorded before unblinding.
5. Disagreements with the prior review are preserved; do not force consensus.
6. Results are not extrapolated from 24 cases to the 122 survivors.

## Steps

1. Read \`REVIEW-PROTOCOL.md\`, \`cases.md\`, or \`cases.json\`.
2. Copy \`responses-template.json\` to \`responses.json\`.
3. Fill the human fields and set the two attestation booleans.
4. Run \`node bench/code-mutation/holdout/2026-12-05/human-review/validate-responses.mjs responses.json\`.
5. Record the printed SHA-256 before opening any prior labels.
6. Only then compare with \`../adjudication/review-summary-v2.md\`.

The packet contains corrected 1-based spans, source context, covering tests, and contract questions. It does not contain prior classifications or justifications.

No source, test, or trust-base change is requested.
`,
);

writeFileSync(
  join(here, "REVIEW-PROTOCOL.md"),
  `# Human review protocol

## Preconditions

- The reviewer is independent of the adapter implementation and the prior adjudication.
- The reviewer receives the corrected \`sample-v2.json\` and this packet.
- The prior labels remain unopened.

## Procedure

1. Review the 24 cases using the corrected spans and source context.
2. For each case, answer:
   - \`behavior_change\`: \`equivalent\`, \`non_equivalent\`, or \`indeterminate\`.
   - \`contract_scope\`: \`in_scope\`, \`out_of_scope\`, or \`indeterminate\`.
   - \`detection_relevance\`: optional; \`relevant\`, \`incidental\`, \`indeterminate\`, or \`not_applicable\`.
3. Do not edit \`runner_outcome\`; it is the frozen Stryker result.
4. Fill the reviewer identity, date, attestation, and both independence booleans.
5. Run the validator and record the SHA-256 of \`responses.json\`.
6. Only after the hash is recorded may the reviewer open the prior adjudication.

## Definitions

- \`equivalent\`: no relevant behavioral difference within the analyzed contract and domain. This is not a mathematical proof over all inputs.
- \`non_equivalent\`: an observable behavioral difference exists within the analyzed domain.
- \`out_of_scope\`: behavior changes, but it is outside the property the suite is meant to protect.
- \`indeterminate\`: the available evidence or contract is insufficient.

## Outcome handling

- Preserve disagreements; do not force consensus.
- Do not extrapolate from 24 cases to 122 survivors.
- The hash proves the response existed before unblinding, not that the review is correct.
- No claim-graph or trust-base change follows automatically.
`,
);

console.log(`Wrote ${cases.length} cases.`);
