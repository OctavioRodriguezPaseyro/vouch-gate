import { createHash } from "node:crypto";

export const EVIDENCE_SCHEMA_VERSION = "0.2";

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function canonicalTests(tests) {
  return [...tests]
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((test) => ({ path: test.path, sha256: test.sha256 }));
}

export function fingerprintCollisions(mutants) {
  const byFingerprint = new Map();
  for (const mutant of mutants) {
    if (typeof mutant.fingerprint !== "string" || mutant.fingerprint === "") {
      continue;
    }
    const ids = byFingerprint.get(mutant.fingerprint) ?? [];
    ids.push(String(mutant.id ?? "unknown"));
    byFingerprint.set(mutant.fingerprint, ids);
  }
  return [...byFingerprint.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([fingerprint, ids]) => ({ fingerprint, ids }));
}

export function canonicalSelection(selection) {
  if (!selection) return null;
  const requested = selection.requested_test_files;
  return {
    mode: selection.mode ?? null,
    requested_test_files: Array.isArray(requested)
      ? [...requested].sort()
      : (requested ?? null),
    executed_test_files: [...(selection.executed_test_files ?? [])].sort(),
    covered_test_files: [...(selection.covered_test_files ?? [])].sort(),
    total_tests: selection.total_tests ?? null,
    selected_tests: selection.selected_tests ?? null,
    unnecessary_tests: selection.unnecessary_tests ?? null,
    mutants_with_coverage: selection.mutants_with_coverage ?? null,
    mutants_without_coverage: selection.mutants_without_coverage ?? null,
  };
}

export function canonicalAdjudication(adjudication) {
  const decisions = Object.fromEntries(
    Object.entries(adjudication.decisions)
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([id, decision]) => [
        id,
        {
          behavior_change: decision.behavior_change,
          contract_scope: decision.contract_scope,
          reviewer_agreement: {
            behavior_change: decision.reviewer_agreement.behavior_change,
            contract_scope: decision.reviewer_agreement.contract_scope,
          },
          source: decision.source,
        },
      ]),
  );
  return {
    source: adjudication.source,
    status: adjudication.status,
    reviewers: [...adjudication.reviewers].sort(),
    agreement: {
      behavior_change: {
        agreed: adjudication.agreement.behavior_change.agreed,
        total: adjudication.agreement.behavior_change.total,
      },
      contract_scope: {
        agreed: adjudication.agreement.contract_scope.agreed,
        total: adjudication.agreement.contract_scope.total,
      },
    },
    decisions,
    human_calibration: adjudication.human_calibration,
  };
}

export function canonicalTotals(totals) {
  return {
    mutants: totals.mutants,
    killed: totals.killed,
    survived: totals.survived,
    no_coverage: totals.no_coverage,
    timeout: totals.timeout,
    error: totals.error,
    ignored: totals.ignored,
  };
}

export function semanticPayload(report) {
  const producer = report.producer;
  const subject = report.subject;
  const execution = report.execution;
  return {
    producer: {
      adapter: producer.adapter,
      adapter_version: producer.adapter_version,
      adapter_commit: producer.adapter_commit,
      adapter_dirty: producer.adapter_dirty,
      config_sha256: producer.config_sha256,
      environment_sha256: producer.environment_sha256,
    },
    subject: {
      repository: subject.repository,
      base_commit: subject.base_commit,
      head_commit: subject.head_commit,
      source: subject.source,
      source_sha256: subject.source_sha256,
      tests: canonicalTests(subject.tests),
      tests_sha256: subject.tests_sha256,
      diff_sha256: subject.diff_sha256,
    },
    execution: {
      runner: execution.runner,
      selection: canonicalSelection(execution.selection),
      totals: canonicalTotals(execution.totals),
      mutants: [...execution.mutants]
        .sort((a, b) =>
          `${a.fingerprint ?? ""}:${a.id}`.localeCompare(
            `${b.fingerprint ?? ""}:${b.id}`,
          ),
        )
        .map((mutant) => ({
          id: mutant.id,
          line: mutant.line,
          column: mutant.column,
          end_line: mutant.end_line,
          end_column: mutant.end_column,
          mutator: mutant.mutator,
          replacement: mutant.replacement,
          status: mutant.status,
          fingerprint: mutant.fingerprint,
        })),
    },
    adjudication: canonicalAdjudication(report.adjudication),
  };
}

export function semanticDigest(report) {
  return sha256(JSON.stringify(semanticPayload(report)));
}
