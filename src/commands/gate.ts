import { existsSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import pc from "../core/colors.js";
import { configPaths, loadConfig, type ConfigOptions } from "../core/config.js";
import { readBundle, verifyBundle } from "../core/bundle.js";
import { evaluateGate } from "../core/gate.js";
import {
  getChangedFiles,
  getCommit,
  getFileAtRef,
  getHead,
  getParentCount,
  isAncestor,
} from "../core/git.js";
import { hashObject } from "../core/hash.js";
import { displayPath, resolveVouchDir } from "../core/paths.js";
import { oneLine } from "../core/text.js";
import { verifySignatureForBundle } from "../core/signature.js";
import { parseYamlText, readYamlFile } from "../core/yaml.js";
import { VouchError } from "../core/errors.js";
import {
  ChangeFileSchema,
  ClaimsFileSchema,
  type ChangeFile,
  type Claim,
  type EvidenceBundle,
  type GateResult,
} from "../schema/index.js";
import { evaluateClaimApprovals } from "../core/approvals.js";
import { verifyStackBase } from "../core/stack.js";

export interface GateOptions extends ConfigOptions {
  bundle?: string;
  allowDirty?: boolean;
  expectBase?: string;
  postMerge?: boolean;
  allowTrivialBase?: boolean;
  silent?: boolean;
  signature?: string;
  trustKey?: string;
  requireSignature?: boolean;
  notesRef?: string;
  allowOverride?: boolean;
  allowMissingServices?: boolean;
}

export async function gateCommand(options: GateOptions = {}): Promise<number> {
  const { vouchDir, repoRoot } = resolveVouchDir(options);
  const paths = configPaths(repoRoot, vouchDir);
  const bundlePath = options.bundle
    ? isAbsolute(options.bundle)
      ? options.bundle
      : resolve(repoRoot, options.bundle)
    : paths.bundlePath;

  const { bundle, raw } = readBundle(bundlePath);
  const changeFile = bundle.change_file
    ? bundle.change_file
    : existsSync(join(vouchDir, "change.yaml"))
      ? displayPath(repoRoot, join(vouchDir, "change.yaml"))
      : undefined;
  const config = loadConfig({
    ...options,
    cwd: repoRoot,
    vouchDir,
    changeFile,
  });

  const verification = verifyBundle(bundle, raw, config.repoRoot);
  if (!verification.ok) {
    if (!options.silent) {
      console.error(pc.red("Evidence bundle failed verification:"));
      for (const issue of verification.issues) {
        console.error(pc.red(`  - ${issue}`));
      }
    }
    return 5;
  }

  const signature = verifySignatureForBundle(bundle, options, config.repoRoot);
  if (!signature.ok) {
    if (!options.silent) {
      console.error(pc.red("Evidence bundle signature failed verification:"));
      for (const issue of signature.issues) {
        console.error(pc.red(`  - ${issue}`));
      }
    }
    return 5;
  }
  if (signature.signature?.gate_sha256) {
    if (!options.silent) {
      console.error(
        pc.red(
          "This signature covers a gate result; use vouch verify --signature or vouch attest instead of re-running gate.",
        ),
      );
    }
    return 5;
  }

  if (options.expectBase && options.postMerge) {
    throw new VouchError(
      "Use either --expect-base or --post-merge, not both.",
      2,
    );
  }
  const head = await getHead(config.repoRoot);
  const expectedBase = options.postMerge
    ? await getCommit(config.repoRoot, "HEAD^1")
    : options.expectBase
      ? await getCommit(config.repoRoot, options.expectBase)
      : undefined;
  const baseClaims = await loadBaseClaims(
    config.repoRoot,
    bundle.base,
    config.vouchDir,
  );
  const baseIsAncestor = await isAncestor(config.repoRoot, bundle.base, head);
  const changeRelative = displayPath(config.repoRoot, config.changePath);
  const baseChange = await loadBaseChange(
    config.repoRoot,
    bundle.base,
    changeRelative,
  );
  const taskFile =
    bundle.change_file?.startsWith(
      `${displayPath(config.repoRoot, config.vouchDir)}/changes/`,
    ) ?? false;

  const approvalMode = config.policy.require.claim_approval ?? "off";
  const approvalReport =
    approvalMode === "off"
      ? null
      : evaluateClaimApprovals(
          config.claimsFile.claims,
          config.policy,
          config.repoRoot,
        );

  const stackBase = await verifyStackBase(
    config.repoRoot,
    expectedBase ?? bundle.base,
    {
      notesRef: options.notesRef,
      trustKey: options.trustKey,
      requireSignature: options.requireSignature,
      allowOverride: options.allowOverride,
    },
  );

  const result = evaluateGate({
    bundle,
    policy: config.policy,
    currentClaims: config.claimsFile.claims,
    baseClaims,
    head,
    baseIsAncestor,
    currentCatalogHash: hashObject(config.claimsFile),
    currentChangeHash: hashObject(config.changeFile),
    currentWaivers: config.waiversFile.waivers,
    currentWaiversHash: hashObject(config.waiversFile),
    baseChangeHash: baseChange ? hashObject(baseChange) : null,
    changeFilePath: changeRelative,
    taskFileMissingAtBase: taskFile && baseChange === null,
    protectedPaths: protectedPaths(config),
    repoRoot: config.repoRoot,
    selectedClaims: config.changeFile.claims,
    changedFiles: await getChangedFiles(config.repoRoot, bundle.base),
    ...(expectedBase ? { expectedBase } : {}),
    allowTrivialBase: options.allowTrivialBase,
    claimApprovals: approvalReport?.claims,
    allowDirty: options.allowDirty,
    stackBaseIssues: stackBase.issues,
    allowMissingServices: options.allowMissingServices,
  });

  if (approvalReport && approvalReport.issues.length > 0) {
    for (const issue of approvalReport.issues) {
      if (!options.silent) {
        console.log(pc.yellow(`  WARN ${issue.code}: ${issue.message}`));
      }
    }
  }

  if (options.postMerge && (await getParentCount(repoRoot)) === 1) {
    result.reasons.push({
      code: "POST_MERGE_SINGLE_PARENT",
      severity: "warning",
      message:
        "HEAD has one parent; --post-merge assumes a merge or squash integration. A fast-forward/rebase needs --base <pre-merge-main> and --expect-base <pre-merge-main>.",
    });
  }
  writeFileSync(config.gatePath, `${JSON.stringify(result, null, 2)}\n`);

  const blockers = result.reasons.filter(
    (reason) => reason.severity === "blocker",
  );
  const warnings = result.reasons.filter(
    (reason) => reason.severity === "warning",
  );

  if (!options.silent) {
    if (result.verdict === "pass") {
      console.log(pc.green("Vouch gate passed."));
    } else {
      console.error(pc.red("Vouch gate failed."));
    }

    for (const reason of [...blockers, ...warnings]) {
      const label =
        reason.severity === "blocker" ? pc.red("BLOCKER") : pc.yellow("WARN");
      console.log(
        `  ${label} ${reason.code}${reason.claim_id ? ` [${oneLine(reason.claim_id)}]` : ""}: ${oneLine(reason.message)}`,
      );
    }
    if (result.reasons.length === 0) {
      console.log(pc.dim("  No findings."));
    }
    if (signature.keyId) {
      console.log(pc.dim(`  provenance: signed by ${signature.keyId}`));
    } else {
      console.log(
        pc.yellow(
          "  WARN UNSIGNED_BUNDLE: hash-only provenance; use --require-signature in CI",
        ),
      );
    }

    console.log(pc.dim(`Gate result written to ${config.gatePath}`));
  }
  return gateExitCode(bundle, result);
}

const STALE_GATE_CODES = new Set([
  "STALE_EVIDENCE",
  "STALE_BASE",
  "STALE_CATALOG",
  "STALE_CHANGE_FILE",
  "STALE_WAIVERS",
  "STALE_MUTANT",
]);

export function gateExitCode(
  bundle: EvidenceBundle,
  result: GateResult,
): number {
  if (result.reasons.some((reason) => STALE_GATE_CODES.has(reason.code))) {
    return 4;
  }
  if (bundle.claims.some((claim) => claim.status === "error")) {
    return 3;
  }
  return result.verdict === "pass" ? 0 : 1;
}

function protectedPaths(config: ReturnType<typeof loadConfig>): string[] {
  const vouchDir = displayPath(config.repoRoot, config.vouchDir);
  return [
    displayPath(config.repoRoot, config.claimsPath),
    displayPath(config.repoRoot, config.changePath),
    `${vouchDir}/changes/**`,
    displayPath(config.repoRoot, config.policyPath),
    displayPath(config.repoRoot, config.waiversPath),
    `${vouchDir}/checks/**`,
    `${vouchDir}/fixtures/**`,
    `${vouchDir}/mutants/**`,
    ...(config.policy.protected_paths ?? []),
  ];
}

async function loadBaseClaims(
  repoRoot: string,
  base: string,
  vouchDir: string,
): Promise<Claim[] | null> {
  const relativePath = relative(repoRoot, resolve(vouchDir, "claims.yaml"))
    .split("\\")
    .join("/");
  const text = await getFileAtRef(repoRoot, base, relativePath);
  if (!text) return null;

  try {
    const parsed = parseYamlText(
      text,
      ClaimsFileSchema,
      `${base.slice(0, 12)}:${relativePath}`,
    );
    return parsed.claims;
  } catch (error) {
    if (error instanceof VouchError) {
      throw new VouchError(
        `The claim catalog at the base commit is invalid; fix it before trusting claim diff.`,
        error.exitCode,
        error.details,
      );
    }
    throw error;
  }
}

async function loadBaseChange(
  repoRoot: string,
  base: string,
  relativePath: string,
): Promise<ChangeFile | null> {
  const text = await getFileAtRef(repoRoot, base, relativePath);
  if (!text) return null;

  try {
    return parseYamlText(
      text,
      ChangeFileSchema,
      `${base.slice(0, 12)}:${relativePath}`,
    );
  } catch (error) {
    if (error instanceof VouchError) {
      throw new VouchError(
        `The task declaration at the base commit is invalid; fix it before trusting the gate.`,
        error.exitCode,
        error.details,
      );
    }
    throw error;
  }
}
