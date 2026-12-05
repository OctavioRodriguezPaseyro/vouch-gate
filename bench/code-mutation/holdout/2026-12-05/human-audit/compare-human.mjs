import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const responsesPath = process.argv[2] ?? join(here, "responses.json");
const cases = JSON.parse(readFileSync(join(here, "cases.json"), "utf8"));
const responses = JSON.parse(readFileSync(responsesPath, "utf8"));
const hashPath = join(here, "responses.sha256");
const validationPath = join(here, "responses-validation.json");
const hashRecord = readFileSync(hashPath, "utf8").trim().split(/\s+/)[0];
const actualHash = createHash("sha256")
  .update(readFileSync(responsesPath))
  .digest("hex");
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

const ai = JSON.parse(
  readFileSync(join(here, "..", "ai-review", "report.json"), "utf8"),
);
const aiByKey = new Map(ai.rows.map((row) => [row.decision_key, row]));

function collapse(behavior, scope) {
  if (behavior === "equivalent") return "equivalent";
  if (behavior === "non_equivalent" && scope === "in_scope")
    return "non_equivalent";
  if (behavior === "non_equivalent" && scope === "out_of_scope")
    return "out_of_scope";
  return "indeterminate";
}

const rows = cases.cases.map((entry) => {
  const human = responses.responses[entry.decision_key];
  const reference = aiByKey.get(entry.decision_key);
  if (!human || !reference) {
    throw new Error(`missing comparison data for ${entry.decision_key}`);
  }
  const humanResult = collapse(human.behavior_change, human.contract_scope);
  const values = [
    reference.a.collapsed,
    reference.b.collapsed,
    reference.prior_c,
    humanResult,
  ];
  const allAgree = new Set(values).size === 1;
  return {
    decision_key: entry.decision_key,
    target: entry.target,
    a: reference.a.collapsed,
    b: reference.b.collapsed,
    prior_c: reference.prior_c,
    human: humanResult,
    all_agree: allAgree,
    human_behavior_change: human.behavior_change,
    human_contract_scope: human.contract_scope,
    human_justification: human.justification,
  };
});

const counts = {
  all_agree: rows.filter((row) => row.all_agree).length,
  disagreements: rows.filter((row) => !row.all_agree).length,
};
const lines = [
  "# Human audit comparison",
  "",
  `Responses SHA-256: \`${actualHash}\``,
  "",
  "| Case | A | B | Prior C | Human | Agreement |",
  "| --- | --- | --- | --- | --- | --- |",
];
for (const row of rows) {
  lines.push(
    `| \`${row.decision_key}\` | ${row.a} | ${row.b} | ${row.prior_c} | ${row.human} | ${row.all_agree ? "all agree" : "disagreement"} |`,
  );
}
lines.push(
  "",
  `All agree: ${counts.all_agree}/${rows.length}. Disagreements preserved: ${counts.disagreements}.`,
  "",
  "Prior classifications are not replaced. This five-case audit is not extrapolated to the 122 survivors.",
  "",
);
writeFileSync(
  join(here, "comparison.json"),
  `${JSON.stringify({ counts, rows }, null, 2)}\n`,
);
writeFileSync(join(here, "comparison.md"), `${lines.join("\n")}\n`);
console.log(JSON.stringify(counts, null, 2));
