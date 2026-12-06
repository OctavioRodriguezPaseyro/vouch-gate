import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

function sortMutants(mutants) {
  return [...mutants].sort(
    (a, b) =>
      a.line - b.line ||
      a.column - b.column ||
      String(a.id).localeCompare(String(b.id), undefined, { numeric: true }),
  );
}

function location(mutant) {
  return `${mutant.line}:${mutant.column}-${mutant.end_line}:${mutant.end_column}`;
}

function testLabel(test) {
  if (!test) return "unknown test";
  if (test.file && test.name) return `${test.file} — ${test.name}`;
  if (test.file) return `${test.file} — test ${test.id}`;
  return `test ${test.id}`;
}

function coveredBy(adapterMutant, selection) {
  const tests = adapterMutant?.covered_by_tests ?? [];
  if (tests.length > 0) return tests.map(testLabel).join("; ");
  if ((adapterMutant?.coveredBy ?? []).length > 0) {
    return adapterMutant.coveredBy.join(", ");
  }
  if ((selection?.covered_test_files ?? []).length > 0) {
    return selection.covered_test_files.join(", ");
  }
  return "not recorded";
}

function inputDecision(adjudicationInput, mutant) {
  const decisions = adjudicationInput?.decisions ?? adjudicationInput ?? {};
  return (
    decisions[mutant.id] ??
    decisions[mutant.fingerprint] ??
    decisions[`${mutant.fingerprint}@${mutant.line}`] ??
    null
  );
}

function decisionBlock(decision, rationale) {
  if (!decision) {
    return [
      "- Adjudication: **unresolved** (no provisional decision)",
      "- Rationale: not recorded",
    ];
  }
  const agreement = decision.reviewer_agreement ?? {};
  return [
    `- Adjudication: \`${decision.behavior_change}\` / \`${decision.contract_scope}\``,
    `- Reviewer agreement: behavior \`${agreement.behavior_change ?? "unknown"}\`, scope \`${agreement.contract_scope ?? "unknown"}\``,
    `- Rationale: ${rationale?.trim() || "not recorded in the adjudication input"}`,
  ];
}

export function renderReview({
  report,
  adapterEvidence = null,
  adjudication = null,
  artifactSha256 = null,
}) {
  const subject = report.subject;
  const execution = report.execution;
  const mutants = execution.mutants;
  const adapterMutants = new Map(
    (adapterEvidence?.mutation_execution?.mutants ?? []).map((mutant) => [
      mutant.id,
      mutant,
    ]),
  );
  const survivors = sortMutants(
    mutants.filter((mutant) => mutant.status === "Survived"),
  );
  const noCoverage = sortMutants(
    mutants.filter((mutant) => mutant.status === "NoCoverage"),
  );
  const timeouts = sortMutants(
    mutants.filter((mutant) => mutant.status === "Timeout"),
  );
  const decisions = report.adjudication?.decisions ?? {};
  const lines = [
    `# Mutation evidence review — ${subject.repository}`,
    "",
    `**Subject:** \`${subject.repository}\` at \`${subject.head_commit}\` (base \`${subject.base_commit}\`)  `,
    `**Source:** \`${subject.source}\`  `,
    `**Tests:** ${subject.tests.map((test) => `\`${test.path}\``).join(", ")}  `,
    `**Execution:** \`${execution.execution_id}\`  `,
    `**Adapter:** \`${report.producer.adapter}\` ${report.producer.adapter_version} at \`${report.producer.adapter_commit}\`  `,
    `**Adjudication:** \`${report.adjudication.source}\`; human calibration \`${report.adjudication.human_calibration}\``,
    "",
    "This is a derived review view. The external check computes `mutation_policy_result` and `execution_completeness`; this document shows the evidence and the provisional adjudication. It is not human review.",
    "",
    "## Full denominator",
    "",
    "| Metric | Value |",
    "| --- | ---: |",
    `| Mutants | ${execution.totals.mutants} |`,
    `| Killed | ${execution.totals.killed} |`,
    `| Survived | ${execution.totals.survived} |`,
    `| No coverage | ${execution.totals.no_coverage} |`,
    `| Timeout | ${execution.totals.timeout} |`,
    `| Error | ${execution.totals.error} |`,
    `| Ignored | ${execution.totals.ignored} |`,
    "",
    "## Survivors",
    "",
  ];

  if (survivors.length === 0) {
    lines.push("No survivors.", "");
  }
  for (const mutant of survivors) {
    const adapterMutant = adapterMutants.get(mutant.id);
    const decision = decisions[mutant.id];
    const rationale = inputDecision(adjudication, mutant)?.rationale;
    lines.push(
      `### Survivor ${mutant.id} — ${mutant.mutator}`,
      "",
      `- Location: \`${subject.source}:${location(mutant)}\``,
      `- Fingerprint: \`${mutant.fingerprint}\``,
      `- Original: \`${mutant.source_line ?? ""}\``,
      `- Replacement: \`${mutant.replacement}\``,
      "- Execution result: `Survived`",
      `- Tests: ${coveredBy(adapterMutant, execution.selection)}`,
      ...decisionBlock(decision, rationale),
      `- Human calibration: \`${report.adjudication.human_calibration}\``,
      "",
    );
  }

  lines.push("## No coverage", "");
  if (noCoverage.length === 0) lines.push("None.", "");
  for (const mutant of noCoverage) {
    const adapterMutant = adapterMutants.get(mutant.id);
    lines.push(
      `### No coverage ${mutant.id} — ${mutant.mutator}`,
      "",
      `- Location: \`${subject.source}:${location(mutant)}\``,
      `- Fingerprint: \`${mutant.fingerprint}\``,
      `- Original: \`${mutant.source_line ?? ""}\``,
      `- Replacement: \`${mutant.replacement}\``,
      "- Execution result: `NoCoverage` (not a pass)",
      `- Tests: ${coveredBy(adapterMutant, execution.selection)}`,
      "",
    );
  }

  lines.push("## Timeouts", "");
  if (timeouts.length === 0) lines.push("None.", "");
  for (const mutant of timeouts) {
    const adapterMutant = adapterMutants.get(mutant.id);
    lines.push(
      `### Timeout ${mutant.id} — ${mutant.mutator}`,
      "",
      `- Location: \`${subject.source}:${location(mutant)}\``,
      `- Fingerprint: \`${mutant.fingerprint}\``,
      `- Original: \`${mutant.source_line ?? ""}\``,
      `- Replacement: \`${mutant.replacement}\``,
      "- Execution result: `Timeout` (incomplete evaluation, not a pass)",
      `- Tests: ${coveredBy(adapterMutant, execution.selection)}`,
      "",
    );
  }

  lines.push(
    "## Test selection",
    "",
    `- Mode: \`${execution.selection?.mode ?? "unknown"}\``,
    `- Executed files: ${(execution.selection?.executed_test_files ?? []).map((file) => `\`${file}\``).join(", ") || "none"}`,
    `- Covered files: ${(execution.selection?.covered_test_files ?? []).map((file) => `\`${file}\``).join(", ") || "none"}`,
    `- Selected tests: ${execution.selection?.selected_tests ?? "unknown"} / ${execution.selection?.total_tests ?? "unknown"}`,
    `- Unnecessary tests: ${execution.selection?.unnecessary_tests ?? "unknown"}`,
    `- Mutants with coverage: ${execution.selection?.mutants_with_coverage ?? "unknown"}`,
    `- Mutants without coverage: ${execution.selection?.mutants_without_coverage ?? "unknown"}`,
    "",
    "## Integrity",
    "",
    `- Artifact SHA-256: \`${artifactSha256 ?? "see anchor"}\``,
    `- Semantic digest: \`${report.integrity.semantic_digest}\``,
    `- Execution ID: \`${execution.execution_id}\``,
    "",
    "The Markdown file is a derived view and is not part of the anchored evidence. Open the normalized JSON and the anchor for the authoritative package.",
    "",
  );

  return lines.join("\n");
}

function option(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const evidencePath = option("--evidence");
  if (!evidencePath) {
    console.error(
      "Usage: node bench/code-mutation/review.mjs --evidence <normalized.json> [--adapter-evidence <adapter.json>] [--adjudications <final.json>] [--out <review.md>]",
    );
    process.exit(2);
  }
  const evidenceText = readFileSync(evidencePath, "utf8");
  const report = JSON.parse(evidenceText);
  const adapterPath = option("--adapter-evidence");
  const adjudicationPath = option("--adjudications");
  const adapterEvidence = adapterPath
    ? JSON.parse(readFileSync(adapterPath, "utf8"))
    : null;
  const adjudication = adjudicationPath
    ? JSON.parse(readFileSync(adjudicationPath, "utf8"))
    : null;
  const artifactSha256 = createHash("sha256")
    .update(evidenceText)
    .digest("hex");
  const text = renderReview({
    report,
    adapterEvidence,
    adjudication,
    artifactSha256,
  });
  const out = option("--out");
  if (out) writeFileSync(out, `${text}\n`);
  else process.stdout.write(`${text}\n`);
}
