import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, relative, resolve } from "node:path";
import { calibrationCases } from "./calibration.js";
import { hashObject, sha256File } from "./hash.js";
import {
  ClaimApprovalManifestSchema,
  type ClaimApproval,
  type ClaimApprovalManifest,
  type Claim,
  type Policy,
} from "../schema/index.js";

export interface ApprovalArtifact {
  path: string;
  sha256: string | null;
}

export interface ClaimSubject {
  claim_hash: string;
  policy_hash: string;
  artifacts_hash: string;
  subject_hash: string;
  artifacts: ApprovalArtifact[];
}

export interface ApprovalTag {
  tag: string;
  target: string;
  manifest?: ClaimApprovalManifest;
  valid: boolean;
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

function checkCommandFiles(repoRoot: string, command: string): string[] {
  const tokens = command.match(/"[^"]*"|'[^']*'|[^\s]+/g) ?? [];
  const paths: string[] = [];
  for (const raw of tokens) {
    let token = raw.replace(/^["']|["']$/g, "");
    if (token.startsWith("-")) {
      const equals = token.indexOf("=");
      if (equals < 0) continue;
      token = token.slice(equals + 1);
    }
    if (!token || token.includes("=") || token.includes("://")) continue;
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(token)) continue;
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
  repoRoot: string,
): ApprovalArtifact[] {
  const paths = new Set<string>();
  addPath(repoRoot, paths, claim.source?.path);
  addPath(repoRoot, paths, claim.statement_source?.path);
  for (const source of claim.sources ?? []) {
    addPath(repoRoot, paths, source.path);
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
    return {
      path,
      sha256: existsSync(absolute) ? `sha256:${sha256File(absolute)}` : null,
    };
  });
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
  const claimHash = hashObject(claim);
  const policyHash = hashObject(approvalPolicy(policy));
  const artifacts = collectClaimArtifacts(claim, repoRoot);
  const artifactsHash = hashObject(artifacts);
  const subjectHash = hashObject({
    schema_version: 1,
    claim_hash: claimHash,
    policy_hash: policyHash,
    artifacts_hash: artifactsHash,
  });
  return {
    claim_hash: claimHash,
    policy_hash: policyHash,
    artifacts_hash: artifactsHash,
    subject_hash: subjectHash,
    artifacts,
  };
}

export function claimApprovalRequired(policy: Policy, claim: Claim): boolean {
  const mode = policy.require.claim_approval ?? "off";
  if (mode === "off") return false;
  if (mode === "all") return true;
  return claim.severity === "blocker";
}

function verifyTag(
  repoRoot: string,
  tag: string,
  target: string,
  manifest: ClaimApprovalManifest,
  verifyCommand: string | undefined,
): { ok: boolean; error?: string } {
  const manifestJson = JSON.stringify(manifest);
  if (!verifyCommand) {
    const result = git(repoRoot, ["verify-tag", tag]);
    return result.status === 0
      ? { ok: true }
      : {
          ok: false,
          error:
            result.stderr.trim() ||
            result.stdout.trim() ||
            "git verify-tag failed",
        };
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
    if (result.status === 0) return { ok: true };
    return {
      ok: false,
      error:
        result.stderr?.trim() ||
        result.stdout?.trim() ||
        `approval verifier exited ${result.status ?? "unknown"}`,
    };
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
  );
  return {
    tag,
    target: parsed.target,
    manifest: manifest.data,
    valid: verified.ok,
    ...(verified.error ? { error: verified.error } : {}),
  };
}

export function readApprovalTags(
  repoRoot: string,
  verifyCommand?: string,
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
    .map((tag) => readApprovalTag(repoRoot, tag, verifyCommand));
}

function staleReason(
  manifest: ClaimApprovalManifest,
  subject: ClaimSubject,
): string {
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
  const tags = readApprovalTags(repoRoot, policy.approvals?.verify_command);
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
    const candidates = byClaim.get(claim.id) ?? [];
    const matching = candidates.filter(
      (tag) => tag.manifest?.subject_hash === subject.subject_hash,
    );
    const selected = latestTag(matching);
    if (selected?.manifest) {
      return {
        claim_id: claim.id,
        status: "approved",
        subject_hash: subject.subject_hash,
        claim_hash: subject.claim_hash,
        policy_hash: subject.policy_hash,
        artifacts_hash: subject.artifacts_hash,
        approver: selected.manifest.approver,
        approved_commit: selected.manifest.approved_commit,
        approved_at: selected.manifest.approved_at,
        tag: selected.tag,
      };
    }

    const known = latestTag(candidates);
    if (known?.manifest) {
      return {
        claim_id: claim.id,
        status: "stale",
        subject_hash: subject.subject_hash,
        claim_hash: subject.claim_hash,
        policy_hash: subject.policy_hash,
        artifacts_hash: subject.artifacts_hash,
        approver: known.manifest.approver,
        approved_commit: known.manifest.approved_commit,
        approved_at: known.manifest.approved_at,
        tag: known.tag,
        reason: staleReason(known.manifest, subject),
      };
    }

    const invalid = latestTag(invalidByClaim.get(claim.id) ?? []);
    if (invalid) {
      return {
        claim_id: claim.id,
        status: "stale",
        subject_hash: subject.subject_hash,
        claim_hash: subject.claim_hash,
        policy_hash: subject.policy_hash,
        artifacts_hash: subject.artifacts_hash,
        ...(invalid.manifest
          ? {
              approver: invalid.manifest.approver,
              approved_commit: invalid.manifest.approved_commit,
              approved_at: invalid.manifest.approved_at,
            }
          : {}),
        tag: invalid.tag,
        reason: `approval tag is invalid: ${invalid.error ?? "unknown error"}`,
      };
    }

    return {
      claim_id: claim.id,
      status: "proposed",
      subject_hash: subject.subject_hash,
      claim_hash: subject.claim_hash,
      policy_hash: subject.policy_hash,
      artifacts_hash: subject.artifacts_hash,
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
