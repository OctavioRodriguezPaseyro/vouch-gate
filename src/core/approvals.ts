import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, isAbsolute, relative, resolve } from "node:path";
import { calibrationCases } from "./calibration.js";
import { hashObject, sha256File } from "./hash.js";
import {
  ClaimApprovalManifestSchema,
  type ClaimApproval,
  type ClaimApprovalManifest,
  type Claim,
  type EvidenceClaimInput,
  type Policy,
} from "../schema/index.js";

export interface ApprovalArtifact {
  path: string;
  sha256: string | null;
}

export interface ClaimSubject {
  repository_id: string;
  claim_hash: string;
  policy_hash: string;
  artifacts_hash: string;
  subject_hash: string;
  artifacts: ApprovalArtifact[];
  complete: boolean;
  gaps: string[];
}

export interface ApprovalTag {
  tag: string;
  target: string;
  manifest?: ClaimApprovalManifest;
  valid: boolean;
  signer?: string;
  error?: string;
}

export interface ApprovalIssue {
  code: string;
  message: string;
  claim_id?: string;
  tag?: string;
}

export interface ClaimApprovalReport {
  claims: ClaimApproval[];
  issues: ApprovalIssue[];
  tags: ApprovalTag[];
}

interface GitResult {
  status: number;
  stdout: string;
  stderr: string;
}

function git(repoRoot: string, args: string[]): GitResult {
  const result = spawnSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
  });
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

function normalizePath(repoRoot: string, path: string): string {
  const absolute = isAbsolute(path) ? path : resolve(repoRoot, path);
  const rel = relative(repoRoot, absolute);
  return rel.startsWith("..") ? absolute : rel.split("\\").join("/");
}

function addPath(
  repoRoot: string,
  paths: Set<string>,
  path: string | undefined,
): void {
  if (!path) return;
  paths.add(normalizePath(repoRoot, path));
}

const INTERPRETERS = new Set([
  "bash",
  "bun",
  "cmd",
  "dash",
  "deno",
  "fish",
  "ksh",
  "node",
  "nodejs",
  "perl",
  "php",
  "powershell",
  "pwsh",
  "python",
  "python2",
  "python3",
  "ruby",
  "sh",
  "ts-node",
  "tsx",
  "zsh",
]);

const NON_PATH_COMMANDS = new Set([
  "bundle",
  "cargo",
  "composer",
  "dotnet",
  "go",
  "gradle",
  "jest",
  "make",
  "mvn",
  "npm",
  "npx",
  "pip",
  "pip3",
  "pnpm",
  "poetry",
  "pytest",
  "rake",
  "tox",
  "uv",
  "vitest",
  "yarn",
]);

const VALUE_FLAGS = new Set([
  "-c",
  "-e",
  "-m",
  "-o",
  "-p",
  "-r",
  "--config",
  "--env-file",
  "--eval",
  "--experimental-loader",
  "--import",
  "--input-type",
  "--loader",
  "--out",
  "--output",
  "--print",
  "--require",
  "--test-name-pattern",
  "--test-reporter",
]);

const VALUE_FLAG_VALUES_ARE_INPUTS = new Set([
  "-r",
  "--config",
  "--env-file",
  "--experimental-loader",
  "--import",
  "--loader",
  "--require",
]);

const NO_VALUE_FLAGS = new Set([
  "--check",
  "--enable-source-maps",
  "--experimental-strip-types",
  "--experimental-transform-types",
  "--help",
  "--inspect",
  "--inspect-brk",
  "--no-warnings",
  "--prof",
  "--test",
  "--trace-events-enabled",
  "--version",
  "--watch",
  "-h",
  "-v",
]);

function isPathLike(token: string): boolean {
  return (
    token.includes("/") ||
    /\.(m?js|cjs|ts|mts|cts|py|sh|ya?ml|json|md)$/i.test(token)
  );
}

function existingFile(repoRoot: string, token: string): boolean {
  const absolute = isAbsolute(token) ? token : resolve(repoRoot, token);
  if (!existsSync(absolute)) return false;
  try {
    return statSync(absolute).isFile();
  } catch {
    return false;
  }
}

function isShellCommandFlag(interpreter: string, token: string): boolean {
  if (["bash", "dash", "fish", "ksh", "sh", "zsh"].includes(interpreter)) {
    return /^-[A-Za-z]*c[A-Za-z]*$/.test(token);
  }
  if (interpreter === "cmd") {
    return /^\/[ck]$/i.test(token);
  }
  if (interpreter === "powershell" || interpreter === "pwsh") {
    return /^-(command|c)$/i.test(token);
  }
  return false;
}

export interface CheckCommandAnalysis {
  paths: string[];
  complete: boolean;
}

function hasDynamicToken(token: string): boolean {
  return (
    token.includes("$") ||
    token.includes("`") ||
    /%[^%]+%/.test(token) ||
    /![^!]+!/.test(token) ||
    /[*?[\]]/.test(token) ||
    /[;&|(){}\n\r<>]/.test(token)
  );
}

export function analyzeCheckCommand(
  repoRoot: string,
  command: string,
  depth = 0,
): CheckCommandAnalysis {
  if (depth > 8) return { paths: [], complete: false };
  const rawTokens = command.match(/"[^"]*"|'[^']*'|[^\s]+/g) ?? [];
  const tokens = rawTokens.map((raw) => raw.replace(/^["']|["']$/g, ""));
  const paths = new Set<string>();
  let complete = !/[;&|(){}\n\r<>]/.test(command);
  const first = tokens[0] ?? "";
  const firstBase = basename(first);
  if (hasDynamicToken(first)) complete = false;
  const interpreter = INTERPRETERS.has(firstBase);
  const firstIsLocal =
    !interpreter &&
    !NON_PATH_COMMANDS.has(firstBase) &&
    existingFile(repoRoot, first);
  let scriptSeen = firstIsLocal;
  if (firstIsLocal) paths.add(normalizePath(repoRoot, first));

  for (let index = 1; index < tokens.length; index += 1) {
    let token = tokens[index]!;
    if (hasDynamicToken(token)) complete = false;
    if (isShellCommandFlag(firstBase, token)) {
      const inner = tokens[index + 1];
      if (inner !== undefined) {
        const innerAnalysis = analyzeCheckCommand(repoRoot, inner, depth + 1);
        for (const innerPath of innerAnalysis.paths) {
          paths.add(innerPath);
        }
        if (!innerAnalysis.complete) complete = false;
        index += 1;
        scriptSeen = true;
      }
      continue;
    }
    if (token.startsWith("-")) {
      const equals = token.indexOf("=");
      if (equals >= 0) {
        const flag = token.slice(0, equals);
        const value = token.slice(equals + 1);
        if (hasDynamicToken(value)) complete = false;
        if (
          VALUE_FLAG_VALUES_ARE_INPUTS.has(flag) &&
          existingFile(repoRoot, value)
        ) {
          paths.add(normalizePath(repoRoot, value));
        }
        continue;
      }
      if (VALUE_FLAGS.has(token)) {
        const value = tokens[index + 1];
        if (value !== undefined && !value.startsWith("-")) {
          if (hasDynamicToken(value)) complete = false;
          if (
            VALUE_FLAG_VALUES_ARE_INPUTS.has(token) &&
            existingFile(repoRoot, value)
          ) {
            paths.add(normalizePath(repoRoot, value));
          }
          index += 1;
        }
        continue;
      }
      if (NO_VALUE_FLAGS.has(token)) continue;
      continue;
    }
    if (!token || token.includes("://")) continue;
    if (
      firstBase === "cmd" &&
      token.startsWith("/") &&
      !isShellCommandFlag(firstBase, token)
    ) {
      continue;
    }
    if (interpreter && !scriptSeen) {
      if (existingFile(repoRoot, token) || isPathLike(token)) {
        paths.add(normalizePath(repoRoot, token));
        scriptSeen = true;
      }
      continue;
    }
    if (existingFile(repoRoot, token)) {
      paths.add(normalizePath(repoRoot, token));
      continue;
    }
    if (isPathLike(token)) {
      paths.add(normalizePath(repoRoot, token));
    }
  }
  return { paths: [...paths].sort(), complete };
}

function checkCommandTokens(repoRoot: string, command: string): string[] {
  return analyzeCheckCommand(repoRoot, command).paths;
}

function checkCommandFiles(repoRoot: string, command: string): string[] {
  const paths: string[] = [];
  for (const token of checkCommandTokens(repoRoot, command)) {
    const absolute = isAbsolute(token) ? token : resolve(repoRoot, token);
    if (!existsSync(absolute)) continue;
    try {
      if (!statSync(absolute).isFile()) continue;
    } catch {
      continue;
    }
    paths.push(normalizePath(repoRoot, token));
  }
  return paths;
}

function isOpaqueCheck(command: string): boolean {
  return /\b(npm|pnpm|yarn|npx|make|pytest|jest|vitest|node\s+--test|python\s+-m\s+pytest)\b/.test(
    command,
  );
}

function normalizeRemote(url: string): string | null {
  let value = url.trim().replace(/\.git$/i, "");
  if (!value) return null;
  if (
    value.startsWith("/") ||
    value.startsWith("./") ||
    value.startsWith("../") ||
    value.startsWith("file:")
  ) {
    return null;
  }
  value = value.replace(/^git@([^:]+):/, "$1/");
  value = value.replace(/^(https?|ssh|git):\/\//, "");
  value = value.replace(/^[^@/]+@/, "");
  value = value.replace(/\/+$/, "");
  return value ? value.toLowerCase() : null;
}

/**
 * A stable identity for the approval subject. The policy can pin it explicitly
 * for CI or mirror clones; otherwise Vouch derives it from origin and falls
 * back to the root commit. A path fallback is deliberately not portable.
 */
export function repositoryIdentity(repoRoot: string, policy: Policy): string {
  const configured = policy.approvals?.repository_id?.trim();
  if (configured) return configured;
  const remote = git(repoRoot, ["config", "--get", "remote.origin.url"]);
  if (remote.status === 0) {
    const normalized = normalizeRemote(remote.stdout);
    if (normalized) return normalized;
  }
  const root = git(repoRoot, ["rev-list", "--max-parents=0", "HEAD"]);
  if (root.status === 0) {
    const commit = root.stdout.split("\n")[0]?.trim();
    if (commit) return `root:${commit}`;
  }
  return `path:${repoRoot}`;
}

/**
 * The files that implement a claim's check. The claim JSON pins the command and
 * the declared sources/fixtures; this list pins their bytes as well.
 *
 * The check-command scan is intentionally conservative: it includes existing
 * file paths that appear as arguments. Commands that hide their implementation
 * behind an opaque runner are covered by the claim text, declared sources, and
 * the repository trust base; they cannot be hashed generically.
 */
export function collectClaimArtifacts(
  claim: Claim,
  policy: Policy,
  repoRoot: string,
): ApprovalArtifact[] {
  const paths = new Set<string>();
  addPath(repoRoot, paths, claim.source?.path);
  addPath(repoRoot, paths, claim.statement_source?.path);
  for (const source of claim.sources ?? []) {
    addPath(repoRoot, paths, source.path);
  }
  for (const path of policy.approvals?.subject_paths ?? []) {
    addPath(repoRoot, paths, path);
  }
  if (claim.calibration) {
    addPath(repoRoot, paths, claim.calibration.good);
    for (const item of calibrationCases(claim.calibration)) {
      addPath(repoRoot, paths, item.path);
      if (item.mutant && "patch" in item.mutant) {
        addPath(repoRoot, paths, item.mutant.patch);
      }
    }
  }
  for (const path of checkCommandFiles(repoRoot, claim.check)) {
    paths.add(path);
  }

  return [...paths].sort().map((path) => {
    const absolute = isAbsolute(path) ? path : resolve(repoRoot, path);
    let sha256: string | null = null;
    if (existsSync(absolute)) {
      try {
        if (statSync(absolute).isFile()) {
          sha256 = `sha256:${sha256File(absolute)}`;
        }
      } catch {
        sha256 = null;
      }
    }
    return { path, sha256 };
  });
}

/**
 * Candidate files that implement a claim's check, fixtures, or sources. Unlike
 * `collectClaimArtifacts`, this includes check-command paths that no longer
 * exist at HEAD, so a deletion or rename is still visible to the gate.
 */
export function claimInputPathsFor(
  claims: Claim[],
  policy: Policy,
  repoRoot: string,
): string[] {
  const paths = new Set<string>();
  for (const claim of claims) {
    for (const artifact of collectClaimArtifacts(claim, policy, repoRoot)) {
      paths.add(artifact.path);
    }
    for (const token of checkCommandTokens(repoRoot, claim.check)) {
      paths.add(normalizePath(repoRoot, token));
    }
  }
  return [...paths].sort();
}

/**
 * The check files, fixtures, and declared sources that a bundle must bind.
 * Stored in the bundle and recomputed by the gate.
 */
export function claimInputsFor(
  claims: Claim[],
  policy: Policy,
  repoRoot: string,
): EvidenceClaimInput[] {
  const inputs: EvidenceClaimInput[] = [];
  for (const claim of claims) {
    for (const artifact of collectClaimArtifacts(claim, policy, repoRoot)) {
      inputs.push({
        claim_id: claim.id,
        path: artifact.path,
        ...(artifact.sha256 ? { sha256: artifact.sha256 } : {}),
      });
    }
  }
  return inputs.sort((left, right) =>
    left.claim_id === right.claim_id
      ? left.path.localeCompare(right.path)
      : left.claim_id.localeCompare(right.claim_id),
  );
}

/**
 * Only the policy that governs claim authority is part of the approval
 * subject. Limits and operational settings can change without invalidating a
 * claim approval.
 */
export function approvalPolicy(policy: Policy): Record<string, unknown> {
  return {
    require: policy.require,
    claim_changes: policy.claim_changes,
    waivers: policy.waivers,
    approvals: policy.approvals ?? {},
  };
}

export function computeClaimSubject(
  claim: Claim,
  policy: Policy,
  repoRoot: string,
): ClaimSubject {
  const repositoryId = repositoryIdentity(repoRoot, policy);
  const claimHash = hashObject(claim);
  const policyHash = hashObject(approvalPolicy(policy));
  const artifacts = collectClaimArtifacts(claim, policy, repoRoot);
  const artifactsHash = hashObject(artifacts);
  const checkFiles = checkCommandFiles(repoRoot, claim.check);
  const analysis = analyzeCheckCommand(repoRoot, claim.check);
  const hasSources = (claim.sources?.length ?? 0) > 0;
  const missingArtifacts = artifacts
    .filter((artifact) => artifact.sha256 === null)
    .map((artifact) => artifact.path);
  const checkComplete =
    (analysis.complete || hasSources) &&
    (!isOpaqueCheck(claim.check) || checkFiles.length > 0 || hasSources);
  const complete = checkComplete && missingArtifacts.length === 0;
  const gaps: string[] = [];
  if (!checkComplete) {
    gaps.push(
      analysis.complete
        ? `check command is opaque (${claim.check}); declare sources[] or use a file path to cover its implementation`
        : `check command has dynamic dependencies (${claim.check}); declare sources[] to cover its implementation`,
    );
  }
  if (missingArtifacts.length > 0) {
    gaps.push(`declared artifacts are missing: ${missingArtifacts.join(", ")}`);
  }
  const subjectHash = hashObject({
    schema_version: 1,
    repository_id: repositoryId,
    claim_hash: claimHash,
    policy_hash: policyHash,
    artifacts_hash: artifactsHash,
    complete,
  });
  return {
    repository_id: repositoryId,
    claim_hash: claimHash,
    policy_hash: policyHash,
    artifacts_hash: artifactsHash,
    subject_hash: subjectHash,
    artifacts,
    complete,
    gaps,
  };
}

export function claimApprovalRequired(policy: Policy, claim: Claim): boolean {
  const mode = policy.require.claim_approval ?? "off";
  if (mode === "off") return false;
  if (mode === "all") return true;
  return claim.severity === "blocker";
}

function normalizeFingerprint(value: string): string {
  const trimmed = value.trim().replace(/^0x/i, "");
  return /^[0-9a-f]{16,}$/i.test(trimmed) ? trimmed.toUpperCase() : trimmed;
}

function verifyTag(
  repoRoot: string,
  tag: string,
  target: string,
  manifest: ClaimApprovalManifest,
  verifyCommand: string | undefined,
  allowedSigners: string[] | undefined,
): { ok: boolean; signer?: string; error?: string } {
  const manifestJson = JSON.stringify(manifest);
  if (!verifyCommand) {
    const allowed = (allowedSigners ?? [])
      .map(normalizeFingerprint)
      .filter(Boolean);
    if (allowed.length === 0) {
      return {
        ok: false,
        error:
          "no authorized approval signers: set approvals.allowed_signers or approvals.verify_command",
      };
    }
    const result = git(repoRoot, ["verify-tag", "--raw", tag]);
    const output = `${result.stdout}\n${result.stderr}`;
    const fingerprint =
      /\[GNUPG:\] VALIDSIG ([^\s]+)/.exec(output)?.[1] ??
      /Good "git" signature .* with \w+ key (SHA256:\S+)/.exec(output)?.[1];
    if (result.status !== 0 || !fingerprint) {
      return {
        ok: false,
        error:
          result.stderr.trim() ||
          result.stdout.trim() ||
          "git verify-tag did not report a valid signature",
      };
    }
    const signer = normalizeFingerprint(fingerprint);
    if (!allowed.includes(signer)) {
      return {
        ok: false,
        signer,
        error: `signer ${signer} is not in approvals.allowed_signers`,
      };
    }
    return { ok: true, signer };
  }

  const dir = mkdtempSync(resolve(tmpdir(), "vouch-approval-"));
  const manifestFile = resolve(dir, "manifest.json");
  writeFileSync(manifestFile, `${manifestJson}\n`);
  const shell = process.platform === "win32" ? "cmd.exe" : "sh";
  const shellArgs =
    process.platform === "win32"
      ? ["/d", "/s", "/c", verifyCommand]
      : ["-c", verifyCommand];
  try {
    const result = spawnSync(shell, shellArgs, {
      cwd: repoRoot,
      encoding: "utf8",
      env: {
        ...process.env,
        VOUCH_REPO_ROOT: repoRoot,
        VOUCH_APPROVAL_TAG: tag,
        VOUCH_APPROVAL_TARGET: target,
        VOUCH_APPROVAL_MANIFEST: manifestJson,
        VOUCH_APPROVAL_MANIFEST_FILE: manifestFile,
      },
    });
    if (result.status !== 0) {
      return {
        ok: false,
        error:
          result.stderr?.trim() ||
          result.stdout?.trim() ||
          `approval verifier exited ${result.status ?? "unknown"}`,
      };
    }
    let signer: string | undefined;
    try {
      const parsed = JSON.parse(result.stdout ?? "") as { signer?: unknown };
      if (typeof parsed.signer === "string" && parsed.signer.trim()) {
        signer = parsed.signer.trim();
      }
    } catch {
      // A verifier may exit 0 without a machine-readable signer.
    }
    return { ok: true, ...(signer ? { signer } : {}) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function parseTagObject(text: string): {
  target: string;
  message: string;
} | null {
  const separator = text.indexOf("\n\n");
  if (separator < 0) return null;
  const headers = text.slice(0, separator);
  const target = /^object ([0-9a-f]{40,64})$/m.exec(headers)?.[1];
  if (!target) return null;
  const message = text.slice(separator + 2);
  const signature = message.search(/\n-----BEGIN [A-Z ]+-----/);
  return {
    target,
    message: (signature >= 0 ? message.slice(0, signature) : message).trim(),
  };
}

function readApprovalTag(
  repoRoot: string,
  tag: string,
  verifyCommand: string | undefined,
  allowedSigners: string[] | undefined,
): ApprovalTag {
  const tagObject = git(repoRoot, ["cat-file", "-p", tag]);
  if (tagObject.status !== 0) {
    return {
      tag,
      target: "",
      valid: false,
      error: tagObject.stderr.trim() || "could not read approval tag",
    };
  }
  const parsed = parseTagObject(tagObject.stdout);
  if (!parsed) {
    return { tag, target: "", valid: false, error: "invalid tag object" };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(parsed.message);
  } catch {
    return {
      tag,
      target: parsed.target,
      valid: false,
      error: "approval manifest is not valid JSON",
    };
  }
  const manifest = ClaimApprovalManifestSchema.safeParse(raw);
  if (!manifest.success) {
    return {
      tag,
      target: parsed.target,
      valid: false,
      error: "approval manifest does not match schema v1",
    };
  }
  if (manifest.data.approved_commit !== parsed.target) {
    return {
      tag,
      target: parsed.target,
      manifest: manifest.data,
      valid: false,
      error: `manifest commit ${manifest.data.approved_commit.slice(0, 12)} does not match tag target ${parsed.target.slice(0, 12)}`,
    };
  }
  const verified = verifyTag(
    repoRoot,
    tag,
    parsed.target,
    manifest.data,
    verifyCommand,
    allowedSigners,
  );
  return {
    tag,
    target: parsed.target,
    manifest: manifest.data,
    valid: verified.ok,
    ...(verified.signer ? { signer: verified.signer } : {}),
    ...(verified.error ? { error: verified.error } : {}),
  };
}

export function readApprovalTags(
  repoRoot: string,
  verifyCommand?: string,
  allowedSigners?: string[],
): ApprovalTag[] {
  const listed = git(repoRoot, [
    "for-each-ref",
    "--format=%(refname:short)",
    "refs/tags/vouch-approval/",
  ]);
  if (listed.status !== 0) return [];
  return listed.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .sort()
    .map((tag) =>
      readApprovalTag(repoRoot, tag, verifyCommand, allowedSigners),
    );
}

function staleReason(
  manifest: ClaimApprovalManifest,
  subject: ClaimSubject,
): string {
  if (manifest.repository_id !== subject.repository_id) {
    return "the repository identity changed after approval";
  }
  if (manifest.claim_hash !== subject.claim_hash) {
    return "the claim definition changed after approval";
  }
  if (manifest.policy_hash !== subject.policy_hash) {
    return "the approval-relevant policy changed after approval";
  }
  if (manifest.artifacts_hash !== subject.artifacts_hash) {
    return "a check, fixture, or declared source changed after approval";
  }
  return "the approval subject changed after approval";
}

function latestTag(tags: ApprovalTag[]): ApprovalTag | undefined {
  return [...tags].sort((a, b) => {
    const aTime = a.manifest?.approved_at ?? "";
    const bTime = b.manifest?.approved_at ?? "";
    if (aTime !== bTime) return bTime.localeCompare(aTime);
    return a.tag.localeCompare(b.tag);
  })[0];
}

export function evaluateClaimApprovals(
  claims: Claim[],
  policy: Policy,
  repoRoot: string,
): ClaimApprovalReport {
  const tags = readApprovalTags(
    repoRoot,
    policy.approvals?.verify_command,
    policy.approvals?.allowed_signers,
  );
  const issues: ApprovalIssue[] = [];
  for (const tag of tags) {
    if (tag.valid) continue;
    issues.push({
      code: "APPROVAL_TAG_INVALID",
      message: `${tag.tag}: ${tag.error ?? "approval tag is not valid"}`,
      ...(tag.manifest ? { claim_id: tag.manifest.claim_id } : {}),
      tag: tag.tag,
    });
  }

  const byClaim = new Map<string, ApprovalTag[]>();
  const invalidByClaim = new Map<string, ApprovalTag[]>();
  for (const tag of tags) {
    if (!tag.manifest) continue;
    const target = tag.valid ? byClaim : invalidByClaim;
    const list = target.get(tag.manifest.claim_id) ?? [];
    list.push(tag);
    target.set(tag.manifest.claim_id, list);
  }

  const approvals = claims.map<ClaimApproval>((claim) => {
    const subject = computeClaimSubject(claim, policy, repoRoot);
    const base = {
      claim_id: claim.id,
      repository_id: subject.repository_id,
      subject_hash: subject.subject_hash,
      claim_hash: subject.claim_hash,
      policy_hash: subject.policy_hash,
      artifacts_hash: subject.artifacts_hash,
    };
    if (!subject.complete) {
      return {
        ...base,
        status: "proposed",
        reason: `approval subject is incomplete: ${subject.gaps.join("; ")}`,
      };
    }
    const candidates = byClaim.get(claim.id) ?? [];
    const matching = candidates.filter(
      (tag) => tag.manifest?.subject_hash === subject.subject_hash,
    );
    const selected = latestTag(matching);
    if (selected?.manifest) {
      return {
        ...base,
        status: "approved",
        approver: selected.manifest.approver,
        ...(selected.signer ? { signer: selected.signer } : {}),
        approved_commit: selected.manifest.approved_commit,
        approved_at: selected.manifest.approved_at,
        tag: selected.tag,
      };
    }

    const known = latestTag(candidates);
    if (known?.manifest) {
      return {
        ...base,
        status: "stale",
        approver: known.manifest.approver,
        ...(known.signer ? { signer: known.signer } : {}),
        approved_commit: known.manifest.approved_commit,
        approved_at: known.manifest.approved_at,
        tag: known.tag,
        reason: staleReason(known.manifest, subject),
      };
    }

    const invalid = latestTag(invalidByClaim.get(claim.id) ?? []);
    if (invalid) {
      return {
        ...base,
        status: "stale",
        ...(invalid.manifest
          ? {
              approver: invalid.manifest.approver,
              approved_commit: invalid.manifest.approved_commit,
              approved_at: invalid.manifest.approved_at,
            }
          : {}),
        ...(invalid.signer ? { signer: invalid.signer } : {}),
        tag: invalid.tag,
        reason: `approval tag is invalid: ${invalid.error ?? "unknown error"}`,
      };
    }

    return {
      ...base,
      status: "proposed",
      reason: "no signed approval tag for this claim",
    };
  });

  return { claims: approvals, issues, tags };
}

export interface CreatedApproval {
  tag: string;
  manifest: ClaimApprovalManifest;
  subject: ClaimSubject;
}

export function createApprovalTag(
  repoRoot: string,
  claim: Claim,
  policy: Policy,
  options: { approver: string; sign: boolean },
): CreatedApproval {
  const subject = computeClaimSubject(claim, policy, repoRoot);
  if (!subject.complete) {
    throw new Error(
      `approval subject is incomplete: ${subject.gaps.join("; ")}`,
    );
  }
  const head = git(repoRoot, ["rev-parse", "HEAD"]);
  if (head.status !== 0) {
    throw new Error("cannot approve a claim without a git HEAD");
  }
  const tag = `vouch-approval/${subject.subject_hash.replace(/^sha256:/, "")}`;
  const existing = git(repoRoot, ["rev-parse", "--verify", `refs/tags/${tag}`]);
  if (existing.status === 0) {
    throw new Error(`approval tag already exists: ${tag}`);
  }
  const manifest: ClaimApprovalManifest = {
    schema_version: 1,
    claim_id: claim.id,
    repository_id: subject.repository_id,
    subject_hash: subject.subject_hash,
    claim_hash: subject.claim_hash,
    policy_hash: subject.policy_hash,
    artifacts_hash: subject.artifacts_hash,
    approved_commit: head.stdout.trim(),
    approver: options.approver,
    approved_at: new Date().toISOString(),
  };
  const dir = mkdtempSync(resolve(tmpdir(), "vouch-approval-tag-"));
  const manifestFile = resolve(dir, "manifest.json");
  writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
  try {
    const args = options.sign
      ? ["tag", "-s", tag, "-F", manifestFile, "HEAD"]
      : ["tag", "-a", tag, "-F", manifestFile, "HEAD"];
    const created = git(repoRoot, args);
    if (created.status !== 0) {
      throw new Error(
        created.stderr.trim() ||
          created.stdout.trim() ||
          "could not create approval tag",
      );
    }
    return { tag, manifest, subject };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function deleteApprovalTag(repoRoot: string, tag: string): void {
  git(repoRoot, ["tag", "-d", tag]);
}
