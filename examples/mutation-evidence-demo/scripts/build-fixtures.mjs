import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fixtures = join(root, "mutation", "fixtures");
mkdirSync(fixtures, { recursive: true });

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const sha256File = (path) => sha256(readFileSync(join(root, path)));

const identity = {
  source: "src/format.mjs",
  source_sha256: sha256File("src/format.mjs"),
  tests: "tests/format.test.mjs",
  tests_sha256: sha256File("tests/format.test.mjs"),
  diff: "mutation/diff.patch",
  diff_sha256: sha256File("mutation/diff.patch"),
  commit: null,
};

const adapterConfig = {
  tool: "example-mutation",
  mode: "diff-scoped",
  source: identity.source,
  tests: identity.tests,
};
const adapter = {
  name: "example-mutation-adapter",
  version: "0.1.0",
  config: adapterConfig,
  config_sha256: sha256(JSON.stringify(adapterConfig)),
};

const baseMutants = [
  {
    id: "m1",
    line: 2,
    mutator: "StringLiteral",
    replacement: '""',
    status: "Killed",
  },
  {
    id: "m2",
    line: 2,
    mutator: "MethodExpression",
    replacement: "value.trim()",
    status: "Killed",
  },
  {
    id: "m3",
    line: 2,
    mutator: "StringLiteral",
    replacement: '"  "',
    status: "Killed",
  },
];

function totals(mutants) {
  const result = {
    mutants: mutants.length,
    killed: 0,
    survived: 0,
    no_coverage: 0,
    timeout: 0,
    error: 0,
  };
  for (const mutant of mutants) {
    switch (mutant.status) {
      case "Killed":
        result.killed += 1;
        break;
      case "Survived":
        result.survived += 1;
        break;
      case "NoCoverage":
        result.no_coverage += 1;
        break;
      case "Timeout":
        result.timeout += 1;
        break;
      default:
        result.error += 1;
        break;
    }
  }
  return result;
}

function decision(behaviorChange, contractScope, agreement = "agreed") {
  return {
    behavior_change: behaviorChange,
    contract_scope: contractScope,
    reviewer_agreement: {
      behavior_change: agreement,
      contract_scope: agreement,
    },
    source: "provisional_ai",
  };
}

function adjudication(decisions) {
  const count = Object.keys(decisions).length;
  return {
    source: "provisional_ai",
    status: "provisional",
    reviewers: ["ai-a", "ai-b"],
    agreement: {
      behavior_change: {
        agreed: Object.values(decisions).filter(
          (item) => item.reviewer_agreement.behavior_change === "agreed",
        ).length,
        total: count,
      },
      contract_scope: {
        agreed: Object.values(decisions).filter(
          (item) => item.reviewer_agreement.contract_scope === "agreed",
        ).length,
        total: count,
      },
    },
    decisions,
    human_calibration: "pending",
  };
}

function report(mutants, decisions) {
  const value = {
    schema_version: "0.1",
    generated_at: "2026-12-06T00:00:00.000Z",
    adapter,
    identity,
    execution: {
      runner: "example",
      totals: totals(mutants),
      mutants,
    },
    adjudication: adjudication(decisions),
    integrity: {},
  };
  const adjudicationHash = sha256(JSON.stringify(value.adjudication));
  value.integrity.adjudication_sha256 = adjudicationHash;
  const clone = structuredClone(value);
  delete clone.integrity.report_sha256;
  value.integrity.report_sha256 = sha256(JSON.stringify(clone));
  return value;
}

function resign(value) {
  value.integrity.adjudication_sha256 = sha256(
    JSON.stringify(value.adjudication),
  );
  const clone = structuredClone(value);
  delete clone.integrity.report_sha256;
  value.integrity.report_sha256 = sha256(JSON.stringify(clone));
  return value;
}

function anchor(value) {
  return {
    schema_version: "0.1",
    report_sha256: value.integrity.report_sha256,
    adjudication_sha256: value.integrity.adjudication_sha256,
    source_sha256: value.identity.source_sha256,
    tests_sha256: value.identity.tests_sha256,
    diff_sha256: value.identity.diff_sha256,
  };
}

const good = report(baseMutants, {});

const badSurvivor = report(
  baseMutants.map((mutant) =>
    mutant.id === "m2" ? { ...mutant, status: "Survived" } : mutant,
  ),
  { m2: decision("non_equivalent", "in_scope") },
);

const noCoverage = report(
  baseMutants.map((mutant) =>
    mutant.id === "m1" ? { ...mutant, status: "NoCoverage" } : mutant,
  ),
  {},
);

const timeout = report(
  baseMutants.map((mutant) =>
    mutant.id === "m1" ? { ...mutant, status: "Timeout" } : mutant,
  ),
  {},
);

const indeterminate = report(
  baseMutants.map((mutant) =>
    mutant.id === "m2" ? { ...mutant, status: "Survived" } : mutant,
  ),
  { m2: decision("indeterminate", "indeterminate", "disagreed") },
);

const outOfScope = report(
  baseMutants.map((mutant) =>
    mutant.id === "m2" ? { ...mutant, status: "Survived" } : mutant,
  ),
  { m2: decision("non_equivalent", "out_of_scope") },
);

const tampered = structuredClone(badSurvivor);
tampered.adjudication.decisions.m2.behavior_change = "equivalent";
resign(tampered);

const corrupt = structuredClone(good);
corrupt.integrity.report_sha256 = "0".repeat(64);

const outputs = {
  "good.json": good,
  "bad-survivor.json": badSurvivor,
  "no-coverage.json": noCoverage,
  "timeout.json": timeout,
  "indeterminate.json": indeterminate,
  "out-of-scope.json": outOfScope,
  "tampered-survivor.json": tampered,
  "corrupt.json": corrupt,
};
const anchors = {
  "good.json": good,
  "bad-survivor.json": badSurvivor,
  "no-coverage.json": noCoverage,
  "timeout.json": timeout,
  "indeterminate.json": indeterminate,
  "out-of-scope.json": outOfScope,
  "tampered-survivor.json": badSurvivor,
  "corrupt.json": good,
};
for (const [name, value] of Object.entries(outputs)) {
  writeFileSync(join(fixtures, name), `${JSON.stringify(value, null, 2)}\n`);
  writeFileSync(
    join(fixtures, name.replace(/\.json$/, ".anchor.json")),
    `${JSON.stringify(anchor(anchors[name]), null, 2)}\n`,
  );
}
writeFileSync(
  join(root, ".vouch", "mutation-anchor.json"),
  `${JSON.stringify(anchor(good), null, 2)}\n`,
);
writeFileSync(
  join(root, "mutation", "evidence.json"),
  `${JSON.stringify(good, null, 2)}\n`,
);

writeFileSync(
  join(root, "mutation", "policy.json"),
  `${JSON.stringify(
    {
      schema_version: "0.1",
      require_adjudication_source: "provisional_ai",
      indeterminate: "block",
      no_coverage: "fail",
      timeout: "error",
      allow_equivalent: true,
      allow_out_of_scope: true,
      require_diff: true,
      require_commit: false,
      require_anchor: true,
    },
    null,
    2,
  )}\n`,
);
writeFileSync(
  join(root, "mutation", "policy-advisory.json"),
  `${JSON.stringify(
    {
      schema_version: "0.1",
      require_adjudication_source: "provisional_ai",
      indeterminate: "advisory",
      no_coverage: "fail",
      timeout: "error",
      allow_equivalent: true,
      allow_out_of_scope: true,
      require_diff: true,
      require_commit: false,
      require_anchor: true,
    },
    null,
    2,
  )}\n`,
);

console.log("Wrote mutation evidence fixtures.");
