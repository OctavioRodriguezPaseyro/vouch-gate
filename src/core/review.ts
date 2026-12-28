import type {
  ClaimApproval,
  EvidenceBundle,
  EvidenceClaim,
  GateResult,
} from "../schema/index.js";
import { escapeInlineMarkdown } from "./text.js";

export function renderReview(bundle: EvidenceBundle, gate: GateResult): string {
  const blockers = gate.reasons.filter(
    (reason) => reason.severity === "blocker",
  );
  const warnings = gate.reasons.filter(
    (reason) => reason.severity === "warning",
  );

  const lines: string[] = [];
  lines.push(`# Evidence review — ${escapeInlineMarkdown(bundle.task)}`);
  lines.push("");
  lines.push(`**Verdict:** ${gate.verdict === "pass" ? "PASS" : "FAIL"}`);
  if (bundle.title)
    lines.push(`**Task:** ${escapeInlineMarkdown(bundle.title)}`);
  if (bundle.change_file)
    lines.push(
      `**Task file:** \`${escapeInlineMarkdown(bundle.change_file)}\``,
    );
  lines.push(`**Commit:** \`${bundle.commit.slice(0, 12)}\``);
  lines.push(`**Base:** \`${bundle.base.slice(0, 12)}\``);
  lines.push(
    `**Bundle:** \`${bundle.bundle_id}\` (schema v${bundle.schema_version})`,
  );
  const codeBudgetOk =
    bundle.budget.files <= bundle.budget.max_files &&
    bundle.budget.changed_lines <= bundle.budget.max_changed_lines;
  const testBudgetOk =
    !bundle.budget.tests ||
    (bundle.budget.tests.files <= bundle.budget.tests.max_files &&
      bundle.budget.tests.changed_lines <=
        bundle.budget.tests.max_changed_lines);
  const excludedFromBudget =
    (bundle.budget.excluded_files ?? 0) > 0
      ? `; ${bundle.budget.excluded_files} files and ${bundle.budget.excluded_lines ?? 0} lines excluded from budget`
      : "";
  const scopeLabel = bundle.budget.tests
    ? codeBudgetOk
      ? "within code budget"
      : "over code budget"
    : codeBudgetOk
      ? "within budget"
      : "over budget";
  lines.push(
    `**Scope:** ${bundle.budget.files} files, ${bundle.budget.changed_lines} changed lines (${scopeLabel})` +
      excludedFromBudget,
  );
  if (bundle.budget.tests) {
    lines.push(
      `**Tests:** ${bundle.budget.tests.files} files, ${bundle.budget.tests.changed_lines} changed lines ` +
        `(${testBudgetOk ? "within test budget" : "over test budget"})`,
    );
  }
  if (bundle.budget.docs) {
    const docsOk =
      bundle.budget.docs.files <= bundle.budget.docs.max_files &&
      bundle.budget.docs.changed_lines <= bundle.budget.docs.max_changed_lines;
    lines.push(
      `**Docs:** ${bundle.budget.docs.files} files, ${bundle.budget.docs.changed_lines} changed lines ` +
        `(${docsOk ? "within docs budget" : "over docs budget"})`,
    );
  }
  lines.push(
    `**Claims:** ${bundle.claims.filter((claim) => claim.status === "pass").length}/${bundle.claims.length} pass, ` +
      `${bundle.claims.filter((claim) => claim.calibration?.status === "calibrated").length} calibrated, ` +
      `${bundle.waivers.length} waivers`,
  );
  lines.push("");

  lines.push("## Claims");
  lines.push("");
  lines.push("| Claim | Severity | Owner | Approval | Status | Evidence |");
  lines.push("|---|---|---|---|---|---|");
  const approvalsById = new Map(
    (gate.approvals ?? []).map((approval) => [approval.claim_id, approval]),
  );
  for (const claim of bundle.claims) {
    lines.push(
      `| ${escapeCell(claim.id)} | ${claim.severity} | ${claim.owner} | ${approvalLabel(approvalsById.get(claim.id))} | ${statusLabel(claim)} | ${escapeCell(claim.summary)} |`,
    );
  }
  lines.push("");

  if (bundle.waivers.length > 0) {
    lines.push("## Waivers");
    lines.push("");
    lines.push("| ID | Kind | Target | Approver | Expires | Status | Reason |");
    lines.push("|---|---|---|---|---|---|---|");
    for (const waiver of bundle.waivers) {
      const kind = waiver.kind ?? "claim";
      const target =
        kind === "scope"
          ? (waiver.paths ?? []).join(", ")
          : kind === "budget"
            ? `${waiver.budget ?? "code"} budget at ${waiver.commit?.slice(0, 12) ?? "(any commit)"}`
            : (waiver.claim_id ?? "");
      lines.push(
        `| ${escapeCell(waiver.id)} | ${kind} | ${escapeCell(target)} | ${escapeCell(waiver.approver || "(missing)")} | ${escapeCell(waiver.expires_at)} | ${waiver.status} | ${escapeCell(waiver.reason)} |`,
      );
    }
    lines.push("");
    lines.push(
      "A waiver records explicit human risk acceptance for a failed claim, a named scope violation, or a commit-bound budget overrun. Scope waivers cannot cover the trust base, and no waiver can hide errors, missing artifacts, stale evidence, or altered checks.",
    );
    lines.push("");
  }

  const calibrated = bundle.claims.filter((claim) => claim.calibration);
  if (calibrated.length > 0) {
    lines.push("## Calibration");
    lines.push("");
    lines.push("| Claim | Good | Bad cases | Reason | Result |");
    lines.push("|---|---|---|---|---|");
    for (const claim of calibrated) {
      const calibration = claim.calibration!;
      const cases = calibration.cases ?? [];
      const bad = cases
        .map(
          (item) =>
            `${item.name}${item.kind === "mutant" ? " [mutant]" : ""}:${item.status}${item.code ? ` (${item.code})` : ""}`,
        )
        .join(", ");
      const reason = cases.every((item) => item.reason_verified)
        ? "verified"
        : "unverified";
      lines.push(
        `| ${escapeCell(claim.id)} | ${calibration.good} | ${escapeCell(bad || `${calibration.bad}`)} | ${reason} | ${calibration.status} |`,
      );
    }
    lines.push("");
  }

  if (gate.approvals && gate.approvals.length > 0) {
    lines.push("## Approvals");
    lines.push("");
    lines.push(
      "Approval status is derived from signed `vouch-approval/*` tags, not from a field in the claim file. A stale approval means the claim, its policy, or its checks changed after approval.",
    );
    lines.push("");
    const repositoryId = gate.approvals.find(
      (approval) => approval.repository_id,
    )?.repository_id;
    if (repositoryId) {
      lines.push(`**Approval repository:** \`${repositoryId}\``);
      lines.push("");
    }
    lines.push(
      "| Claim | Status | Approver | Signer | Approved commit | Tag | Reason |",
    );
    lines.push("|---|---|---|---|---|---|---|");
    for (const approval of gate.approvals) {
      lines.push(
        `| ${escapeCell(approval.claim_id)} | ${approval.status} | ${escapeCell(approval.approver ?? "—")} | ${escapeCell(approval.signer ?? "—")} | ${escapeCell(approval.approved_commit?.slice(0, 12) ?? "—")} | ${escapeCell(approval.tag ?? "—")} | ${escapeCell(approval.reason ?? "—")} |`,
      );
    }
    lines.push("");
  }

  lines.push("## What this proves");
  lines.push("");
  if (bundle.claims.length === 0) {
    lines.push("- No claims were selected.");
  } else {
    for (const claim of bundle.claims.filter(
      (item) => item.status === "pass",
    )) {
      lines.push(`- ${escapeInlineMarkdown(claim.statement)}`);
    }
  }
  lines.push("");

  lines.push("## What it assumes");
  lines.push("");
  if (bundle.assumptions.length === 0) {
    lines.push("- No assumptions recorded.");
  } else {
    for (const assumption of bundle.assumptions) {
      lines.push(`- ${escapeInlineMarkdown(assumption)}`);
    }
  }
  lines.push("");

  lines.push("## Trusted base");
  lines.push("");
  if (bundle.trusted_base.length === 0) {
    lines.push("- No trusted-base entries recorded.");
  } else {
    for (const entry of bundle.trusted_base) {
      lines.push(`- ${escapeInlineMarkdown(entry)}`);
    }
  }
  lines.push("");

  lines.push("## What it does not cover");
  lines.push("");
  if (bundle.not_covered.length === 0) {
    lines.push("- No coverage gaps recorded.");
  } else {
    for (const gap of bundle.not_covered) {
      lines.push(`- ${escapeInlineMarkdown(gap)}`);
    }
  }
  lines.push("");

  lines.push("## Gate findings");
  lines.push("");
  if (blockers.length === 0 && warnings.length === 0) {
    lines.push("No blocking issues or warnings.");
  } else {
    for (const reason of [...blockers, ...warnings]) {
      const prefix = reason.severity === "blocker" ? "BLOCKER" : "WARN";
      lines.push(
        `- **${prefix} ${reason.code}:** ${escapeInlineMarkdown(reason.message)}${reason.claim_id ? ` (\`${escapeInlineMarkdown(reason.claim_id)}\`)` : ""}`,
      );
    }
  }
  lines.push("");

  lines.push("## Residual decisions for the reviewer");
  lines.push("");
  const decisions = [
    ...blockers.map(
      (reason) => `Resolve: ${escapeInlineMarkdown(reason.message)}`,
    ),
    ...warnings.map(
      (reason) => `Review: ${escapeInlineMarkdown(reason.message)}`,
    ),
    ...bundle.not_covered.map(
      (gap) => `Decide coverage: ${escapeInlineMarkdown(gap)}`,
    ),
  ];
  if (decisions.length === 0) {
    lines.push("None recorded. Confirm the claims and assumptions above.");
  } else {
    decisions.forEach((decision, index) => {
      lines.push(`${index + 1}. ${decision}`);
    });
  }
  lines.push("");

  lines.push("## Rollback");
  lines.push("");
  lines.push(escapeInlineMarkdown(bundle.rollback ?? "Not declared."));
  lines.push("");

  lines.push("## Reproduce");
  lines.push("");
  lines.push("```bash");
  lines.push("vouch verify --bundle .vouch/evidence.json");
  lines.push("vouch gate");
  lines.push("```");
  lines.push("");

  return `${lines.join("\n")}\n`;
}

function statusLabel(claim: EvidenceClaim): string {
  if (claim.calibration?.status === "uncalibrated") {
    return `${claim.status} / uncalibrated`;
  }
  if (claim.calibration?.status === "error") {
    return `${claim.status} / calibration error`;
  }
  if (claim.calibration?.status === "unverified") {
    return `${claim.status} / unverified calibration`;
  }
  return claim.status;
}

function approvalLabel(approval: ClaimApproval | undefined): string {
  if (!approval) return "not evaluated";
  if (approval.status === "approved") return "approved";
  if (approval.status === "stale") return "stale";
  return "proposed";
}

function escapeCell(value: string): string {
  return escapeInlineMarkdown(value).replace(/\|/g, "\\|");
}
