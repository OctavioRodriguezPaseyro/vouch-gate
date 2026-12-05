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
  const evidence = JSON.parse(
    readFileSync(
      join(holdout, "evidence", entry.target, "mutation-evidence.json"),
      "utf8",
    ),
  );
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
    test_files: entry.tests ?? null,
    line: entry.line,
    column: entry.column,
    mutator: entry.mutator,
    replacement: entry.replacement,
    source_line: entry.source_line,
    context,
    covered_by: coveredTests,
    contract_question: questions[entry.target],
    contract_refs: refs[entry.target],
    observed_status: "Survived",
  });
}

writeFileSync(
  join(here, "cases.json"),
  `${JSON.stringify(
    {
      sample_freeze_commit: sample.holdout_freeze_commit,
      corrected_sample_commit: "ead3868",
      adapter_commit: sample.adapter_commit,
      note: "Blind review packet. Do not consult adjudication/review-summary-v2.md or independent-review-v2.json before completing responses.",
      cases,
    },
    null,
    2,
  )}\n`,
);

const lines = [
  "# Blind human review packet — mutation holdout",
  "",
  "Do **not** read `../adjudication/review-summary-v2.md`, `../adjudication/independent-review-v2.json`, or any label file until you have completed `responses.json`.",
  "",
  "All 24 cases are surviving mutants from the corrected evidence. Line numbers are 1-based. For each case, answer three separate questions:",
  "",
  "1. `behavior_change`: does the mutation change observable behavior? `equivalent`, `non_equivalent`, or `indeterminate`.",
  "2. `contract_scope`: is that behavior part of the contract this suite is meant to protect? `in_scope`, `out_of_scope`, or `indeterminate`.",
  "3. `tests_detected`: the known result is `survived`; record it explicitly.",
  "",
  "A `non_equivalent` mutation is not automatically a missing test or a defect. Explain the observable difference and the contract boundary.",
  "",
  "Fill `responses.json` from `responses-template.json`. Do not modify source, tests, or the repository.",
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
    `- Observed status: ${entry.observed_status}`,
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
    "Response fields: `behavior_change`, `contract_scope`, `tests_detected`, `justification`, `reproduction`.",
    "",
  );
}
writeFileSync(join(here, "cases.md"), `${lines.join("\n")}\n`);

const template = {
  reviewer: "",
  reviewed_at: "",
  sample_freeze_commit: sample.holdout_freeze_commit,
  corrected_sample_commit: "ead3868",
  responses: Object.fromEntries(
    cases.map((entry) => [
      entry.decision_key,
      {
        behavior_change: "",
        contract_scope: "",
        tests_detected: "survived",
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

1. Read \`cases.md\` or \`cases.json\`.
2. Copy \`responses-template.json\` to \`responses.json\`.
3. Answer the three questions for every case.
4. Do not read the agent review or summary until all responses are complete.

The packet contains corrected 1-based spans, source context, covering tests, and contract questions. It does not contain prior classifications or justifications.

No source, test, or trust-base change is requested.
`,
);

console.log(`Wrote ${cases.length} cases.`);
