import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const responsesPath = process.argv[2] ?? join(here, "responses.json");
const hashPath = join(here, "responses.sha256");
const validationPath = join(here, "responses-validation.json");
const labelsPath = join(here, "labels-ai.json");
const hashesPath = join(here, "hashes.json");

if (!existsSync(hashPath) || !existsSync(validationPath)) {
  console.error(
    "Refusing to unblind: run validate-responses.mjs and record responses.sha256 first.",
  );
  process.exit(2);
}
const actualHash = createHash("sha256")
  .update(readFileSync(responsesPath))
  .digest("hex");
const hashRecord = readFileSync(hashPath, "utf8").trim().split(/\s+/)[0];
if (hashRecord !== actualHash) {
  console.error(
    "Refusing to unblind: responses hash does not match responses.sha256.",
  );
  process.exit(2);
}
const validation = JSON.parse(readFileSync(validationPath, "utf8"));
if (validation.responses_sha256 !== actualHash) {
  console.error("Refusing to unblind: validation hash does not match.");
  process.exit(2);
}
const hashes = JSON.parse(readFileSync(hashesPath, "utf8"));
const labelsHash = createHash("sha256")
  .update(readFileSync(labelsPath))
  .digest("hex");
if (hashes.labels_ai_sha256 !== labelsHash) {
  console.error(
    "Refusing to unblind: labels-ai.json changed since the packet was frozen.",
  );
  process.exit(2);
}

const cases = JSON.parse(readFileSync(join(here, "cases.json"), "utf8"));
const responses = JSON.parse(readFileSync(responsesPath, "utf8"));
const labels = JSON.parse(readFileSync(labelsPath, "utf8"));

function collapse(behavior, scope) {
  if (behavior === "equivalent") return "equivalent";
  if (behavior === "non_equivalent" && scope === "in_scope") {
    return "non_equivalent";
  }
  if (behavior === "non_equivalent" && scope === "out_of_scope") {
    return "out_of_scope";
  }
  return "indeterminate";
}

const rows = cases.cases.map((entry) => {
  const human = responses.responses[entry.decision_key];
  const ai = labels.cases[entry.decision_key];
  if (!human || !ai) {
    throw new Error(`missing comparison data for ${entry.decision_key}`);
  }
  const behaviorMatch = human.behavior_change === ai.behavior_change;
  const scopeMatch = human.contract_scope === ai.contract_scope;
  const collapsedMatch =
    collapse(human.behavior_change, human.contract_scope) ===
    collapse(ai.behavior_change, ai.contract_scope);
  const timeoutMatch = entry.timeout_origin_required
    ? human.timeout_origin === ai.timeout_origin
    : null;
  return {
    decision_key: entry.decision_key,
    label: entry.label,
    target: entry.target,
    runner_outcome: entry.runner_outcome,
    ai_behavior_change: ai.behavior_change,
    ai_contract_scope: ai.contract_scope,
    ai_timeout_origin: ai.timeout_origin ?? null,
    human_behavior_change: human.behavior_change,
    human_contract_scope: human.contract_scope,
    human_timeout_origin: human.timeout_origin ?? null,
    behavior_match: behaviorMatch,
    scope_match: scopeMatch,
    collapsed_match: collapsedMatch,
    timeout_match: timeoutMatch,
    human_justification: human.justification,
    ai_rationale: ai.rationale,
    ai_source: ai.source,
  };
});

const counts = {
  cases: rows.length,
  behavior_match: rows.filter((row) => row.behavior_match).length,
  scope_match: rows.filter((row) => row.scope_match).length,
  collapsed_match: rows.filter((row) => row.collapsed_match).length,
  timeout_match: rows.filter((row) => row.timeout_match === true).length,
  exact_match: rows.filter(
    (row) =>
      row.behavior_match &&
      row.scope_match &&
      (row.timeout_match === null || row.timeout_match),
  ).length,
  disagreements: rows.filter(
    (row) =>
      !row.behavior_match ||
      !row.scope_match ||
      (row.timeout_match !== null && !row.timeout_match),
  ).length,
};

const lines = [
  "# Human calibration comparison",
  "",
  `Responses SHA-256: \`${actualHash}\``,
  "",
  "| Case | Subject | AI behavior | AI scope | Human behavior | Human scope | Behavior | Scope |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |",
];
for (const row of rows) {
  lines.push(
    `| ${row.label} | \`${row.target}\` | ${row.ai_behavior_change} | ${row.ai_contract_scope} | ${row.human_behavior_change} | ${row.human_contract_scope} | ${row.behavior_match ? "match" : "disagree"} | ${row.scope_match ? "match" : "disagree"} |`,
  );
}
const timeoutRow = rows.find((row) => row.timeout_match !== null);
if (timeoutRow) {
  lines.push(
    "",
    "## Timeout origin",
    "",
    "| Case | AI origin | Human origin | Agreement |",
    "| --- | --- | --- | --- |",
    `| ${timeoutRow.label} | ${timeoutRow.ai_timeout_origin} | ${timeoutRow.human_timeout_origin} | ${timeoutRow.timeout_match ? "match" : "disagree"} |`,
  );
}
lines.push(
  "",
  `Exact match: ${counts.exact_match}/${counts.cases}. Behavior match: ${counts.behavior_match}/${counts.cases}. Scope match: ${counts.scope_match}/${counts.cases}. Timeout-origin match: ${counts.timeout_match}/${timeoutRow ? 1 : 0}. Disagreements preserved: ${counts.disagreements}.`,
  "",
  "The original classifications are not replaced. This five-case sample is not extrapolated to all mutants.",
  "",
);
writeFileSync(
  join(here, "comparison.json"),
  `${JSON.stringify({ response_sha256: actualHash, counts, rows }, null, 2)}\n`,
);
writeFileSync(join(here, "comparison.md"), `${lines.join("\n")}\n`);
console.log(JSON.stringify(counts, null, 2));
