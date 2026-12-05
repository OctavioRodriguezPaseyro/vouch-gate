import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const sample = JSON.parse(readFileSync(join(here, "sample-v2.json"), "utf8"));
const independent = JSON.parse(
  readFileSync(join(here, "independent-review-v2.json"), "utf8"),
);
const validation = JSON.parse(
  readFileSync(join(here, "validation.json"), "utf8"),
);
const allowed = new Set([
  "equivalent",
  "non_equivalent",
  "out_of_scope",
  "indeterminate",
]);
const byOldKey = new Map(
  sample.selected.map((entry) => [entry.old_decision_key, entry]),
);
const decisions = [];
const errors = [];
for (const [oldKey, decision] of Object.entries(independent.decisions ?? {})) {
  const entry = byOldKey.get(oldKey);
  if (!entry) {
    errors.push(`no corrected sample entry for ${oldKey}`);
    continue;
  }
  if (!allowed.has(decision.classification)) {
    errors.push(`${oldKey}: invalid classification`);
    continue;
  }
  decisions.push({
    ...entry,
    ...decision,
    target: entry.target,
    independent_target: decision.target,
    old_decision_key: oldKey,
    independent_classification: decision.classification,
  });
}
for (const entry of sample.selected) {
  if (
    !decisions.some(
      (decision) => decision.old_decision_key === entry.old_decision_key,
    )
  ) {
    errors.push(`missing independent decision for ${entry.old_decision_key}`);
  }
}

const final = decisions.map((decision) => {
  const override = validation.overrides?.[decision.old_decision_key];
  return {
    ...decision,
    classification: override?.to ?? decision.independent_classification,
    validation_note: override?.reason ?? null,
  };
});

const independentCounts = {
  reviewed: decisions.length,
  equivalent: decisions.filter((d) => d.classification === "equivalent").length,
  non_equivalent: decisions.filter((d) => d.classification === "non_equivalent")
    .length,
  out_of_scope: decisions.filter((d) => d.classification === "out_of_scope")
    .length,
  indeterminate: decisions.filter((d) => d.classification === "indeterminate")
    .length,
};
const finalCounts = {
  reviewed: final.length,
  equivalent: final.filter((d) => d.classification === "equivalent").length,
  non_equivalent: final.filter((d) => d.classification === "non_equivalent")
    .length,
  out_of_scope: final.filter((d) => d.classification === "out_of_scope").length,
  indeterminate: final.filter((d) => d.classification === "indeterminate")
    .length,
};
const byTarget = {};
for (const decision of final) {
  byTarget[decision.target] ??= {
    reviewed: 0,
    equivalent: 0,
    non_equivalent: 0,
    out_of_scope: 0,
    indeterminate: 0,
  };
  byTarget[decision.target].reviewed += 1;
  byTarget[decision.target][decision.classification] += 1;
}

const summary = {
  sample_freeze_commit: sample.holdout_freeze_commit,
  corrected_sample_commit: process.argv[2] ?? null,
  adapter_commit: sample.adapter_commit,
  independent_reviewer: independent.reviewer,
  validation_reviewer: validation.reviewer,
  independent_counts: independentCounts,
  final_counts: finalCounts,
  by_target: byTarget,
  errors,
  decisions: final.map((decision) => ({
    target: decision.target,
    source: decision.source,
    mutant_id: decision.mutant_id,
    line: decision.actual_line,
    column: decision.column,
    mutator: decision.mutator,
    replacement: decision.actual_replacement,
    decision_key: decision.decision_key,
    old_decision_key: decision.old_decision_key,
    classification: decision.classification,
    independent_classification: decision.classification,
    justification: decision.justification,
    reproduction: decision.reproduction ?? null,
    validation_note: decision.validation_note,
  })),
  limitations:
    "Exploratory stratified sample of 24 of 122 survivors. Counts are not extrapolated. Independent-agent review plus a second validation pass, not human review.",
};

writeFileSync(
  join(here, "review-summary-v2.json"),
  `${JSON.stringify(summary, null, 2)}\n`,
);
const lines = [
  "# Holdout adjudication summary v2",
  "",
  "Sample: 24 of 122 survivors. Original sample freeze `2cc3adf`; corrected spans use adapter `befbccd` and the same 24 mutant IDs.",
  `Independent reviewer: ${summary.independent_reviewer}.`,
  `Validation: ${summary.validation_reviewer}.`,
  "",
  "| Count | Independent | Final |",
  "| --- | ---: | ---: |",
  `| equivalent | ${independentCounts.equivalent} | ${finalCounts.equivalent} |`,
  `| non_equivalent | ${independentCounts.non_equivalent} | ${finalCounts.non_equivalent} |`,
  `| out_of_scope | ${independentCounts.out_of_scope} | ${finalCounts.out_of_scope} |`,
  `| indeterminate | ${independentCounts.indeterminate} | ${finalCounts.indeterminate} |`,
  `| reviewed | ${independentCounts.reviewed} | ${finalCounts.reviewed} |`,
  "",
  "| Target | Reviewed | Equivalent | Non-equivalent | Out of scope | Indeterminate |",
  "| --- | ---: | ---: | ---: | ---: | ---: |",
];
for (const [target, value] of Object.entries(byTarget)) {
  lines.push(
    `| ${target} | ${value.reviewed} | ${value.equivalent} | ${value.non_equivalent} | ${value.out_of_scope} | ${value.indeterminate} |`,
  );
}
lines.push(
  "",
  "Not extrapolated to the 122 total survivors. This is a 24-case exploratory sample.",
  "",
);
for (const decision of summary.decisions) {
  lines.push(
    `## ${decision.target} ${decision.source}:${decision.line} — ${decision.mutator}`,
    "",
    `- Key: \`${decision.decision_key}\``,
    `- Classification: **${decision.classification}**`,
    `- Justification: ${decision.justification}`,
    ...(decision.reproduction
      ? [`- Reproduction: ${decision.reproduction}`]
      : []),
    ...(decision.validation_note
      ? [`- Validation note: ${decision.validation_note}`]
      : []),
    "",
  );
}
writeFileSync(join(here, "review-summary-v2.md"), `${lines.join("\n")}\n`);
if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(2);
}
console.log({ independentCounts, finalCounts });
