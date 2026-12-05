import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const samplePath = join(here, "sample.json");
const reviewPath =
  process.argv[2] ?? "/tmp/opencode/adjudication-independent.json";

const sample = JSON.parse(readFileSync(samplePath, "utf8"));
const review = JSON.parse(readFileSync(reviewPath, "utf8"));
const selected = new Map(
  sample.selected.map((entry) => [entry.decision_key, entry]),
);

const allowed = new Set([
  "equivalent",
  "non_equivalent",
  "out_of_scope",
  "indeterminate",
]);
const errors = [];
const decisions = new Map();
for (const [key, decision] of Object.entries(review.decisions ?? {})) {
  const entry = selected.get(key);
  if (!entry) {
    errors.push(`unexpected decision key: ${key}`);
    continue;
  }
  if (!allowed.has(decision.classification)) {
    errors.push(`${key}: invalid classification ${decision.classification}`);
    continue;
  }
  if (
    typeof decision.justification !== "string" ||
    decision.justification.trim() === ""
  ) {
    errors.push(`${key}: justification is required`);
    continue;
  }
  decisions.set(key, { ...entry, ...decision });
}
for (const key of selected.keys()) {
  if (!decisions.has(key)) errors.push(`missing decision: ${key}`);
}

const counts = {
  reviewed: decisions.size,
  equivalent: 0,
  non_equivalent: 0,
  out_of_scope: 0,
  indeterminate: 0,
};
for (const decision of decisions.values()) {
  counts[decision.classification] += 1;
}

const byTarget = {};
for (const decision of decisions.values()) {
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
  sample_selection_freeze: "2cc3adf",
  review_file: reviewPath,
  reviewer: review.reviewer ?? "unknown",
  counts,
  by_target: byTarget,
  errors,
  decisions: [...decisions.values()].map((decision) => ({
    target: decision.target,
    source: decision.source,
    line: decision.line,
    mutator: decision.mutator,
    category: decision.category,
    decision_key: decision.decision_key,
    classification: decision.classification,
    justification: decision.justification,
    reproduction: decision.reproduction ?? null,
  })),
  limitations:
    "Exploratory stratified sample of 24 survivors. Counts are not extrapolated to the 122 total survivors. Independent-agent review is not human review.",
};

writeFileSync(
  join(here, "review-summary.json"),
  `${JSON.stringify(summary, null, 2)}\n`,
);

const lines = [
  "# Holdout adjudication summary",
  "",
  `Sample: 24 of 122 survivors, frozen at \`2cc3adf\`.`,
  `Reviewer: ${summary.reviewer}.`,
  "",
  "| Classification | Count |",
  "| --- | ---: |",
  `| equivalent | ${counts.equivalent} |`,
  `| non_equivalent | ${counts.non_equivalent} |`,
  `| out_of_scope | ${counts.out_of_scope} |`,
  `| indeterminate | ${counts.indeterminate} |`,
  `| **reviewed** | **${counts.reviewed}** |`,
  "",
  "| Target | Reviewed | Equivalent | Non-equivalent | Out of scope | Indeterminate |",
  "| --- | ---: | ---: | ---: | ---: | ---: |",
];
for (const [target, value] of Object.entries(byTarget)) {
  lines.push(
    `| ${target} | ${value.reviewed} | ${value.equivalent} | ${value.non_equivalent} | ${value.out_of_scope} | ${value.indeterminate} |`,
  );
}
lines.push("", "## Decisions", "");
for (const decision of summary.decisions) {
  lines.push(
    `### ${decision.target} ${decision.source}:${decision.line} — ${decision.mutator}`,
    "",
    `- Key: \`${decision.decision_key}\``,
    `- Classification: **${decision.classification}**`,
    `- Justification: ${decision.justification}`,
    ...(decision.reproduction
      ? [`- Reproduction: ${decision.reproduction}`]
      : []),
    "",
  );
}
lines.push("## Limitations", "", summary.limitations, "");
writeFileSync(join(here, "review-summary.md"), `${lines.join("\n")}\n`);

if (errors.length > 0) {
  console.error(`Review validation failed:\n${errors.join("\n")}`);
  process.exit(2);
}
console.log(JSON.stringify(summary.counts, null, 2));
console.log(`Wrote ${join(here, "review-summary.md")}`);
