import { isAbsolute, resolve } from "node:path";
import { readNote, DEFAULT_NOTES_REF } from "./notes.js";
import { getCommit, isAncestor } from "./git.js";
import { verifyBundleSignature, verifyGateCoverage } from "./signature.js";
import { validateOverride } from "./overrides.js";
import { computeBundleId } from "./bundle.js";
import { EvidenceAttestationSchema } from "../schema/index.js";

export interface StackBaseOptions {
  notesRef?: string;
  trustKey?: string;
  requireSignature?: boolean;
  allowOverride?: boolean;
  integrationBranches?: string[];
}

export interface StackBaseVerification {
  ok: boolean;
  issues: string[];
  checked: boolean;
}

const MAIN_REFS = [
  "origin/HEAD",
  "origin/main",
  "main",
  "origin/master",
  "master",
];

/**
 * A stacked PR uses an unmerged parent commit as its base. That base is only
 * trustworthy if it is itself attested in git notes, forming a chain of
 * evidence instead of silently trusting an arbitrary ref.
 *
 * Bases on the remote default branch, main/master, or a branch listed in
 * policy.integration_branches are integrated history and need no note.
 *
 * Fail closed: if the main ref cannot be resolved at all, the base is treated
 * as unmerged and must carry a valid attestation note.
 */
export async function verifyStackBase(
  repoRoot: string,
  base: string,
  options: StackBaseOptions = {},
): Promise<StackBaseVerification> {
  let onMain = false;
  const integrationRefs = (options.integrationBranches ?? []).flatMap(
    (branch) => [`refs/remotes/origin/${branch}`, `refs/heads/${branch}`],
  );
  for (const ref of [...MAIN_REFS, ...integrationRefs]) {
    let mainTip: string;
    try {
      mainTip = await getCommit(repoRoot, ref);
    } catch {
      continue;
    }
    if (await isAncestor(repoRoot, base, mainTip)) {
      onMain = true;
      break;
    }
  }
  if (onMain) {
    return { ok: true, issues: [], checked: false };
  }

  const notesRef = options.notesRef ?? DEFAULT_NOTES_REF;
  const note = await readNote(repoRoot, notesRef, base);
  if (!note) {
    return {
      ok: false,
      checked: true,
      issues: [
        `stack base ${base.slice(0, 12)} is not an ancestor of main and has no Vouch attestation in ${notesRef}; attest the parent commit first, or list the target branch in policy.integration_branches if it is not a stacked PR`,
      ],
    };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(note);
  } catch {
    return {
      ok: false,
      checked: true,
      issues: [
        `attestation note on stack base ${base.slice(0, 12)} is not valid JSON`,
      ],
    };
  }
  const parsed = EvidenceAttestationSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      checked: true,
      issues: [
        `attestation note on stack base ${base.slice(0, 12)} does not match schema v1`,
      ],
    };
  }
  const { bundle, gate, signature, decision, override } = parsed.data;
  const issues: string[] = [];
  const trustKeyPath = options.trustKey
    ? isAbsolute(options.trustKey)
      ? options.trustKey
      : resolve(repoRoot, options.trustKey)
    : undefined;

  if (bundle.commit !== base) {
    issues.push(
      `attestation on stack base ${base.slice(0, 12)} is bound to a different commit`,
    );
  }
  if (bundle.bundle_id !== computeBundleId(bundle)) {
    issues.push(
      `attestation on stack base ${base.slice(0, 12)} has a mismatched bundle_id`,
    );
  }
  if (gate.bundle_id !== bundle.bundle_id) {
    issues.push(
      `attestation on stack base ${base.slice(0, 12)} carries a mismatched gate result`,
    );
  }
  if (bundle.worktree_dirty) {
    issues.push(
      `attestation on stack base ${base.slice(0, 12)} was produced from a dirty worktree`,
    );
  }
  if (bundle.claims.some((claim) => claim.code === "SERVICE_UNAVAILABLE")) {
    issues.push(
      `attestation on stack base ${base.slice(0, 12)} contains unavailable service claims`,
    );
  }

  if (decision === "human_override" || override) {
    if (decision !== "human_override") {
      issues.push(
        `attestation on stack base ${base.slice(0, 12)} carries an override record without decision: human_override`,
      );
    }
    if (!override) {
      issues.push(
        `attestation on stack base ${base.slice(0, 12)} claims an override without a record`,
      );
    } else if (!options.allowOverride) {
      issues.push(
        `stack base ${base.slice(0, 12)} has a human override; pass --allow-override to accept it`,
      );
    }
    if (!trustKeyPath) {
      issues.push(
        `--trust-key is required to verify a human override on stack base ${base.slice(0, 12)}`,
      );
    } else if (override) {
      issues.push(
        ...validateOverride(override, bundle, gate, trustKeyPath).issues,
      );
    }
  } else if (gate.verdict !== "pass" || bundle.verdict !== "pass") {
    issues.push(
      `stack base ${base.slice(0, 12)} does not have a passing attestation`,
    );
  }
  if (
    gate.reasons.some((reason) => reason.severity === "blocker") &&
    decision !== "human_override"
  ) {
    issues.push(`stack base ${base.slice(0, 12)} has blocker findings`);
  }

  const overrideAccepted = decision === "human_override" && !!override;
  if (options.requireSignature && !signature && !overrideAccepted) {
    issues.push(`stack base ${base.slice(0, 12)} attestation is not signed`);
  }
  if (options.requireSignature && !trustKeyPath) {
    issues.push(
      `--require-signature needs --trust-key to verify stack base ${base.slice(0, 12)}`,
    );
  }
  if (options.trustKey && !signature && !overrideAccepted) {
    issues.push(
      `a trust key was provided but stack base ${base.slice(0, 12)} is not signed`,
    );
  }
  if (signature) {
    issues.push(...verifyGateCoverage(signature, gate));
    if (trustKeyPath) {
      issues.push(
        ...verifyBundleSignature(bundle, signature, trustKeyPath).issues,
      );
    }
  }

  return { ok: issues.length === 0, checked: true, issues };
}
