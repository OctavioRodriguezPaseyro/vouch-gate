import assert from "node:assert/strict";
import { test } from "node:test";
import { renderReview } from "./review.mjs";

const report = {
  subject: {
    repository: "github.com/acme/repo",
    base_commit: "base",
    head_commit: "head",
    source: "src/a.ts",
    tests: [{ path: "test/a.test.ts" }],
  },
  producer: {
    adapter: "test-adapter",
    adapter_version: "0.3.0",
    adapter_commit: "adapter",
  },
  execution: {
    execution_id: "exec-1",
    selection: {
      mode: "auto",
      executed_test_files: ["test/a.test.ts"],
      covered_test_files: ["test/a.test.ts"],
      selected_tests: 1,
      total_tests: 2,
      unnecessary_tests: 1,
      mutants_with_coverage: 1,
      mutants_without_coverage: 1,
    },
    totals: {
      mutants: 3,
      killed: 1,
      survived: 1,
      no_coverage: 1,
      timeout: 1,
      error: 0,
      ignored: 0,
    },
    mutants: [
      {
        id: "7",
        line: 16,
        column: 7,
        end_line: 16,
        end_column: 69,
        mutator: "ConditionalExpression",
        replacement: "true",
        source_line: "if (rawLines.length > 0) {",
        status: "Survived",
        fingerprint: "fingerprint-7",
      },
      {
        id: "15",
        line: 16,
        column: 66,
        end_line: 16,
        end_column: 68,
        mutator: "StringLiteral",
        replacement: '"x"',
        source_line: 'if (value ?? "") {',
        status: "NoCoverage",
        fingerprint: "fingerprint-15",
      },
      {
        id: "34",
        line: 23,
        column: 7,
        end_line: 23,
        end_column: 9,
        mutator: "BlockStatement",
        replacement: "{}",
        source_line: ") {",
        status: "Timeout",
        fingerprint: "fingerprint-34",
      },
    ],
  },
  adjudication: {
    source: "provisional_ai",
    human_calibration: "pending",
    decisions: {
      7: {
        behavior_change: "non_equivalent",
        contract_scope: "in_scope",
        reviewer_agreement: {
          behavior_change: "agreed",
          contract_scope: "agreed",
        },
      },
    },
  },
  integrity: { semantic_digest: "semantic" },
};

const adapterEvidence = {
  mutation_execution: {
    mutants: [
      {
        id: "7",
        covered_by_tests: [
          { id: "3", file: "test/a.test.ts", name: "covers the guard" },
        ],
      },
    ],
  },
};

const adjudication = {
  decisions: {
    7: {
      rationale: "A frame-first stack loses its first frame.",
    },
  },
};

test("renders survivor diagnostics with identity, tests, adjudication, and rationale", () => {
  const text = renderReview({
    report,
    adapterEvidence,
    adjudication,
    artifactSha256: "artifact",
  });
  assert.match(text, /Survivor 7/);
  assert.match(text, /fingerprint-7/);
  assert.match(text, /src\/a\.ts:16:7-16:69/);
  assert.match(text, /test\/a\.test\.ts — covers the guard/);
  assert.match(text, /non_equivalent/);
  assert.match(text, /A frame-first stack loses its first frame/);
  assert.match(text, /human calibration `pending`/);
});

test("keeps no-coverage and timeout distinct from pass", () => {
  const text = renderReview({ report, artifactSha256: "artifact" });
  assert.match(text, /No coverage 15/);
  assert.match(text, /NoCoverage` \(not a pass\)/);
  assert.match(text, /Timeout 34/);
  assert.match(text, /Timeout` \(incomplete evaluation, not a pass\)/);
});
