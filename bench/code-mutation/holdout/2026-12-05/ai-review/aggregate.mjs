import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const cases = JSON.parse(
  readFileSync(join(here, "packet", "cases.json"), "utf8"),
);
const a = JSON.parse(readFileSync("/tmp/opencode/ai-review-A.json", "utf8"));
const b = JSON.parse(readFileSync("/tmp/opencode/ai-review-B.json", "utf8"));
const prior = JSON.parse(
  readFileSync(
    join(here, "..", "adjudication", "review-summary-v2.json"),
    "utf8",
  ),
);

const priorByKey = new Map(
  (prior.decisions ?? []).map((decision) => [decision.decision_key, decision]),
);
const keys = cases.cases.map((entry) => entry.decision_key);

function collapse(behaviorChange, contractScope) {
  if (behaviorChange === "equivalent") return "equivalent";
  if (behaviorChange === "non_equivalent" && contractScope === "in_scope") {
    return "non_equivalent";
  }
  if (behaviorChange === "non_equivalent" && contractScope === "out_of_scope") {
    return "out_of_scope";
  }
  return "indeterminate";
}

function counts(map) {
  const result = {
    equivalent: 0,
    non_equivalent: 0,
    out_of_scope: 0,
    indeterminate: 0,
  };
  for (const key of keys) result[map.get(key)] += 1;
  return result;
}

const collapsedA = new Map();
const collapsedB = new Map();
const collapsedC = new Map();
const rows = [];
for (const key of keys) {
  const responseA = a.responses[key];
  const responseB = b.responses[key];
  const responseC = priorByKey.get(key);
  const aa = collapse(responseA.behavior_change, responseA.contract_scope);
  const bb = collapse(responseB.behavior_change, responseB.contract_scope);
  const cc = responseC?.classification ?? "indeterminate";
  collapsedA.set(key, aa);
  collapsedB.set(key, bb);
  collapsedC.set(key, cc);
  rows.push({
    decision_key: key,
    target: cases.cases.find((entry) => entry.decision_key === key)?.target,
    a: {
      behavior_change: responseA.behavior_change,
      contract_scope: responseA.contract_scope,
      collapsed: aa,
      justification: responseA.justification,
      reproduction: responseA.reproduction,
    },
    b: {
      behavior_change: responseB.behavior_change,
      contract_scope: responseB.contract_scope,
      collapsed: bb,
      justification: responseB.justification,
      reproduction: responseB.reproduction,
    },
    prior_c: cc,
  });
}

const agree = (left, right) =>
  keys.filter((key) => left.get(key) === right.get(key));

const summary = {
  reviewed: keys.length,
  counts_a: counts(collapsedA),
  counts_b: counts(collapsedB),
  counts_prior_c: counts(collapsedC),
  agreement: {
    a_vs_b_collapsed: agree(collapsedA, collapsedB).length,
    a_vs_prior_c_collapsed: agree(collapsedA, collapsedC).length,
    b_vs_prior_c_collapsed: agree(collapsedB, collapsedC).length,
    a_vs_b_behavior_change: keys.filter(
      (key) =>
        a.responses[key].behavior_change === b.responses[key].behavior_change,
    ).length,
    a_vs_b_contract_scope: keys.filter(
      (key) =>
        a.responses[key].contract_scope === b.responses[key].contract_scope,
    ).length,
  },
  disagreements: rows.filter(
    (row) =>
      row.a.collapsed !== row.b.collapsed ||
      row.a.collapsed !== row.prior_c ||
      row.b.collapsed !== row.prior_c,
  ),
  rows,
  limitations:
    "24-case exploratory sample; reviewers A and B are the same model/provider in independent sessions; prior C is AI review plus validation; human audit pending; counts are not extrapolated.",
};

writeFileSync(
  join(here, "report.json"),
  `${JSON.stringify(summary, null, 2)}\n`,
);

const lines = [
  "# Independent AI review report",
  "",
  "24-case exploratory sample. This is not a human audit and not extrapolated to 122 survivors.",
  "",
  "| Collapsed result | A | B | Prior C |",
  "| --- | ---: | ---: | ---: |",
  `| equivalent | ${summary.counts_a.equivalent} | ${summary.counts_b.equivalent} | ${summary.counts_prior_c.equivalent} |`,
  `| non_equivalent | ${summary.counts_a.non_equivalent} | ${summary.counts_b.non_equivalent} | ${summary.counts_prior_c.non_equivalent} |`,
  `| out_of_scope | ${summary.counts_a.out_of_scope} | ${summary.counts_b.out_of_scope} | ${summary.counts_prior_c.out_of_scope} |`,
  `| indeterminate | ${summary.counts_a.indeterminate} | ${summary.counts_b.indeterminate} | ${summary.counts_prior_c.indeterminate} |`,
  "",
  "## Agreement",
  "",
  `- A vs B, collapsed: ${summary.agreement.a_vs_b_collapsed}/${keys.length}`,
  `- A vs prior C, collapsed: ${summary.agreement.a_vs_prior_c_collapsed}/${keys.length}`,
  `- B vs prior C, collapsed: ${summary.agreement.b_vs_prior_c_collapsed}/${keys.length}`,
  `- A vs B, behavior_change: ${summary.agreement.a_vs_b_behavior_change}/${keys.length}`,
  `- A vs B, contract_scope: ${summary.agreement.a_vs_b_contract_scope}/${keys.length}`,
  "",
  "## Disagreements",
  "",
];
if (summary.disagreements.length === 0) {
  lines.push("No collapsed disagreements among A, B, and prior C.", "");
} else {
  for (const row of summary.disagreements) {
    lines.push(
      `### ${row.decision_key} (${row.target})`,
      "",
      `- A: **${row.a.collapsed}** — behavior=${row.a.behavior_change}, scope=${row.a.contract_scope}`,
      `- B: **${row.b.collapsed}** — behavior=${row.b.behavior_change}, scope=${row.b.contract_scope}`,
      `- Prior C: **${row.prior_c}**`,
      `- A justification: ${row.a.justification}`,
      `- B justification: ${row.b.justification}`,
      "",
    );
  }
}
lines.push("## Limitations", "", summary.limitations, "");
writeFileSync(join(here, "report.md"), `${lines.join("\n")}\n`);
console.log(
  JSON.stringify(
    { counts: summary.counts_a, agreement: summary.agreement },
    null,
    2,
  ),
);
