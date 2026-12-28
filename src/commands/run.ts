import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import pc from "../core/colors.js";
import { runCalibration } from "../core/calibration.js";
import { claimInputsFor } from "../core/approvals.js";
import { buildBundle, writeBundle } from "../core/bundle.js";
import { loadConfig, type ConfigOptions } from "../core/config.js";
import {
  getBase,
  getBranch,
  getCommit,
  getChangedFiles,
  getDiffStats,
  getHead,
  getParentCount,
  isDirty,
} from "../core/git.js";
import { isMatch, matchesAny } from "../core/glob.js";
import { hashObject } from "../core/hash.js";
import { displayPath } from "../core/paths.js";
import { evaluateScope } from "../core/scope.js";
import { runCheckWithRetry, type RunContext } from "../core/runner.js";
import { VouchError } from "../core/errors.js";
import { oneLine } from "../core/text.js";
import {
  matchingBudgetWaiver,
  matchingScopeWaiver,
  waiverKind,
} from "../core/waivers.js";
import type {
  BudgetResult,
  Claim,
  EvidenceClaim,
  EvidenceWaiver,
  Policy,
  ScopeResult,
  Waiver,
} from "../schema/index.js";

export interface RunOptions extends ConfigOptions {
  all?: boolean;
  claims?: string[];
  base?: string;
  postMerge?: boolean;
  json?: boolean;
  silent?: boolean;
  allowMissingServices?: boolean;
}

export async function runCommand(options: RunOptions = {}): Promise<void> {
  const config = loadConfig(options);
  const logger = (message: string) => {
    if (!options.json && !options.silent) console.log(message);
    else console.error(message);
  };

  if (options.base && options.postMerge) {
    throw new VouchError("Use either --base or --post-merge, not both.", 2);
  }
  const head = await getHead(config.repoRoot);
  const base = options.postMerge
    ? await getCommit(config.repoRoot, "HEAD^1")
    : await getBase(config.repoRoot, options.base);
  if (options.postMerge && (await getParentCount(config.repoRoot)) === 1) {
    logger(
      pc.yellow(
        "--post-merge: HEAD has one parent; this is correct for a squash integration, but a fast-forward/rebase needs --base <pre-merge-main> and --expect-base <pre-merge-main>.",
      ),
    );
  }
  const branch = await getBranch(config.repoRoot);
  const dirty = await isDirty(config.repoRoot);
  const files = await getChangedFiles(config.repoRoot, base);
  const vouchDirPath = displayPath(config.repoRoot, config.vouchDir);
  const isTrustBase = (file: string): boolean =>
    file === vouchDirPath || file.startsWith(`${vouchDirPath}/`);
  const budgetFiles = files.filter(
    (file) =>
      !isTrustBase(file) &&
      !config.policy.limits.exclude.some((pattern) => isMatch(file, pattern)),
  );
  const testConfig = config.policy.limits.tests;
  const docsConfig = config.policy.limits.docs;
  const testFiles = testConfig
    ? budgetFiles.filter((file) => matchesAny(file, testConfig.include))
    : [];
  const docsFiles = docsConfig
    ? budgetFiles.filter(
        (file) =>
          !testFiles.includes(file) && matchesAny(file, docsConfig.include),
      )
    : [];
  const categorized = new Set([...testFiles, ...docsFiles]);
  const codeFiles = budgetFiles.filter((file) => !categorized.has(file));
  const stats = await getDiffStats(config.repoRoot, base, codeFiles);
  const testStats = testConfig
    ? await getDiffStats(config.repoRoot, base, testFiles)
    : null;
  const docsStats = docsConfig
    ? await getDiffStats(config.repoRoot, base, docsFiles)
    : null;
  const allStats =
    files.length === budgetFiles.length
      ? null
      : await getDiffStats(config.repoRoot, base, files);
  const countedFiles =
    stats.files + (testStats?.files ?? 0) + (docsStats?.files ?? 0);
  const countedLines =
    stats.changed_lines +
    (testStats?.changed_lines ?? 0) +
    (docsStats?.changed_lines ?? 0);
  const codeOk =
    stats.files <= config.policy.limits.max_files &&
    stats.changed_lines <= config.policy.limits.max_changed_lines;
  const testsOk =
    !testConfig ||
    (testStats !== null &&
      testStats.files <= testConfig.max_files &&
      testStats.changed_lines <= testConfig.max_changed_lines);
  const docsOk =
    !docsConfig ||
    (docsStats !== null &&
      docsStats.files <= docsConfig.max_files &&
      docsStats.changed_lines <= docsConfig.max_changed_lines);
  const scope = evaluateScope(files, config.changeFile.scope);
  const budget = {
    max_files: config.policy.limits.max_files,
    files: stats.files,
    max_changed_lines: config.policy.limits.max_changed_lines,
    changed_lines: stats.changed_lines,
    ...(testConfig && testStats
      ? {
          tests: {
            max_files: testConfig.max_files,
            files: testStats.files,
            max_changed_lines: testConfig.max_changed_lines,
            changed_lines: testStats.changed_lines,
            ok:
              testStats.files <= testConfig.max_files &&
              testStats.changed_lines <= testConfig.max_changed_lines,
          },
        }
      : {}),
    ...(docsConfig && docsStats
      ? {
          docs: {
            max_files: docsConfig.max_files,
            files: docsStats.files,
            max_changed_lines: docsConfig.max_changed_lines,
            changed_lines: docsStats.changed_lines,
            ok:
              docsStats.files <= docsConfig.max_files &&
              docsStats.changed_lines <= docsConfig.max_changed_lines,
          },
        }
      : {}),
    excluded_files: allStats
      ? allStats.files - countedFiles
      : files.length - countedFiles,
    excluded_lines: allStats ? allStats.changed_lines - countedLines : 0,
    ok: codeOk && testsOk && docsOk,
  };

  const selected = selectClaims(
    config.claimsFile.claims,
    config.changeFile.claims,
    options,
  );
  if (selected.length === 0) {
    throw new VouchError(
      "No claims selected. Add claims to .vouch/change.yaml or pass --claim <id>.",
    );
  }

  const startedAt = new Date().toISOString();
  const runId = startedAt.replace(/[:.]/g, "-");
  const artifactRoot = join(config.artifactsDir, runId);
  mkdirSync(artifactRoot, { recursive: true });
  const changedFilesPath = join(artifactRoot, "changed-files.txt");
  writeFileSync(
    changedFilesPath,
    files.length > 0 ? `${files.join("\n")}\n` : "",
  );

  const context: RunContext = {
    repoRoot: config.repoRoot,
    vouchDir: config.vouchDir,
    commit: head,
    base,
    artifactRoot,
    changedFilesPath,
  };

  const results: EvidenceClaim[] = [];
  for (const claim of selected) {
    logger(pc.dim(`RUN ${claim.id} — ${oneLine(claim.statement)}`));
    const result = await runCheckWithRetry(claim, context);
    const serviceUnavailable =
      (claim.requires_services?.length ?? 0) > 0 &&
      result.status === "error" &&
      result.code === "SERVICE_UNAVAILABLE";
    if (serviceUnavailable && options.allowMissingServices) {
      result.status = "not_applicable";
      result.summary = `required service unavailable (${claim.requires_services!.join(", ")}): ${result.summary}`;
      result.calibration = {
        good: "not_applicable",
        bad: "not_applicable",
        status: "skipped",
        cases: [],
      };
    } else if (claim.calibration) {
      result.calibration = await runCalibration(claim, context, result);
    }
    results.push(result);
    logger(
      `  ${statusColor(result.status)} ${pc.dim(`(${result.duration_ms}ms)`)} ${oneLine(result.summary)}`,
    );
    if (result.flaky) {
      logger(
        pc.yellow(
          `  flaky: ${result.attempts?.map((attempt) => attempt.status).join(", ") ?? "attempts disagree"}`,
        ),
      );
    }
    if (result.calibration) {
      const cases = result.calibration.cases ?? [];
      const badSummary =
        cases.length > 1
          ? `cases=${cases.length} (${cases.filter((item) => item.status === "fail").length} fail, ${cases.every((item) => item.reason_verified) ? "reason verified" : "reason unverified"})`
          : `bad=${result.calibration.bad}`;
      logger(
        `  calibration: ${result.calibration.status} ${pc.dim(`(good=${result.calibration.good}, ${badSummary})`)}`,
      );
      const failedCase = result.calibration.cases.find(
        (item) => item.status === "error" || !item.reason_verified,
      );
      if (failedCase) {
        logger(
          pc.red(
            `  calibration case ${oneLine(failedCase.name)}${failedCase.code ? ` ${failedCase.code}` : ""}: ${oneLine(failedCase.summary ?? failedCase.status)}`,
          ),
        );
      }
    }
  }

  const vouchOutputs = [
    `${vouchDirPath}/artifacts`,
    `${vouchDirPath}/evidence.json`,
    `${vouchDirPath}/gate.json`,
    `${vouchDirPath}/REVIEW.md`,
  ];
  const dirtyAfterChecks = await isDirty(config.repoRoot, vouchOutputs);
  if (dirtyAfterChecks && !dirty) {
    logger(
      pc.yellow(
        "a check modified the worktree after the initial status; evidence is marked dirty and cannot be attested",
      ),
    );
  }

  const bundle = buildBundle({
    commit: head,
    base,
    branch,
    task: config.changeFile.task,
    title: config.changeFile.title,
    changeFile: displayPath(config.repoRoot, config.changePath),
    catalogHash: hashObject(config.claimsFile),
    changeHash: hashObject(config.changeFile),
    policyHash: hashObject(config.policy),
    claimInputs: claimInputsFor(selected, config.policy, config.repoRoot),
    claims: results,
    scope,
    budget,
    trustedBase: config.changeFile.trusted_base,
    assumptions: config.changeFile.assumptions,
    notCovered: config.changeFile.not_covered,
    rollback: config.changeFile.rollback,
    waivers: evidenceWaivers(
      config.waiversFile.waivers,
      results,
      scope,
      budget,
      head,
      config.policy,
    ),
    waiversHash: hashObject(config.waiversFile),
    worktreeDirty: dirty || dirtyAfterChecks,
    startedAt,
    finishedAt: new Date().toISOString(),
  });

  writeBundle(config.bundlePath, bundle);

  if (options.json && !options.silent) {
    console.log(JSON.stringify(bundle, null, 2));
    return;
  }
  if (options.silent) return;

  logger("");
  logger(pc.bold("Evidence summary"));
  for (const claim of results) {
    const calibration = claim.calibration
      ? pc.dim(` calibration=${claim.calibration.status}`)
      : "";
    logger(
      `  ${statusColor(claim.status)} ${claim.id}${calibration} — ${oneLine(claim.summary)}`,
    );
  }

  if (scope.violations.length > 0) {
    logger(pc.red(`  scope violations: ${scope.violations.length}`));
    for (const violation of scope.violations) {
      logger(
        pc.red(`    ${oneLine(violation.path)}: ${oneLine(violation.reason)}`),
      );
    }
  }

  logger(
    `  ${budget.tests ? "budget (code)" : "budget"}: ${budget.files}/${budget.max_files} files, ${budget.changed_lines}/${budget.max_changed_lines} lines ${codeOk ? pc.green("ok") : pc.red("exceeded")}` +
      (budget.excluded_files
        ? pc.dim(
            ` (excluded ${budget.excluded_files} files, ${budget.excluded_lines} lines)`,
          )
        : ""),
  );
  if (budget.tests) {
    logger(
      `  budget (tests): ${budget.tests.files}/${budget.tests.max_files} files, ${budget.tests.changed_lines}/${budget.tests.max_changed_lines} lines ${budget.tests.ok ? pc.green("ok") : pc.red("exceeded")}`,
    );
  }
  if (budget.docs) {
    logger(
      `  budget (docs): ${budget.docs.files}/${budget.docs.max_files} files, ${budget.docs.changed_lines}/${budget.docs.max_changed_lines} lines ${budget.docs.ok ? pc.green("ok") : pc.red("exceeded")}`,
    );
  }
  logger("");
  logger(`Bundle written to ${config.bundlePath}`);
  logger(pc.dim("Run `vouch gate` to evaluate the policy."));
}

function evidenceWaivers(
  waivers: Waiver[],
  claims: EvidenceClaim[],
  scope: ScopeResult,
  budget: BudgetResult,
  commit: string,
  policy: Policy,
): EvidenceWaiver[] {
  const failed = new Set(
    claims.filter((claim) => claim.status === "fail").map((claim) => claim.id),
  );
  return waivers.map((waiver) => {
    const kind = waiverKind(waiver);
    let applied = false;
    if (kind === "claim") {
      applied = failed.has(waiver.claim_id ?? "");
    } else if (kind === "scope") {
      applied = scope.violations.some(
        (violation) =>
          matchingScopeWaiver([waiver], violation.path, commit) === waiver,
      );
    } else {
      const name = waiver.budget ?? "code";
      const category = name === "code" ? null : budget[name];
      const limits =
        name === "code"
          ? {
              max_files: policy.limits.max_files,
              max_changed_lines: policy.limits.max_changed_lines,
            }
          : category;
      const actualFiles = category ? category.files : budget.files;
      const actualChangedLines = category
        ? category.changed_lines
        : budget.changed_lines;
      const exceeded =
        !!limits &&
        (actualFiles > (waiver.max_files ?? limits.max_files) ||
          actualChangedLines >
            (waiver.max_changed_lines ?? limits.max_changed_lines));
      // A budget waiver is applied when it matches the commit and raises the
      // effective limit above the policy default for this bundle.
      applied =
        matchingBudgetWaiver([waiver], name, commit) === waiver &&
        (exceeded ||
          (waiver.max_files ?? 0) > (limits?.max_files ?? 0) ||
          (waiver.max_changed_lines ?? 0) > (limits?.max_changed_lines ?? 0));
    }
    return { ...waiver, status: applied ? "applied" : "unused" };
  });
}

function selectClaims(
  catalog: Claim[],
  selectedFromChange: string[],
  options: RunOptions,
): Claim[] {
  const byId = new Map(catalog.map((claim) => [claim.id, claim]));
  const ids = new Set<string>();

  if (options.claims && options.claims.length > 0) {
    for (const id of options.claims) {
      if (!byId.has(id)) {
        throw new VouchError(`Unknown claim: ${id}`);
      }
      ids.add(id);
    }
  } else if (options.all) {
    for (const claim of catalog) ids.add(claim.id);
  } else {
    for (const id of selectedFromChange) {
      if (!byId.has(id)) {
        throw new VouchError(`Unknown claim in change.yaml: ${id}`);
      }
      ids.add(id);
    }
  }

  for (const claim of catalog) {
    if (claim.always_run) ids.add(claim.id);
  }

  return [...ids].map((id) => byId.get(id)!);
}

function statusColor(status: EvidenceClaim["status"]): string {
  if (status === "pass") return pc.green("PASS");
  if (status === "fail") return pc.red("FAIL");
  if (status === "not_applicable") return pc.yellow("N/A ");
  return pc.red("ERROR");
}
