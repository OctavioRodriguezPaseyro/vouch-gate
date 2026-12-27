import { isAbsolute, resolve } from "node:path";
import { readNote, DEFAULT_NOTES_REF } from "./notes.js";
import { getCommit, isAncestor } from "./git.js";
import { verifyBundleSignature, verifyGateCoverage } from "./signature.js";
import { EvidenceAttestationSchema } from "../schema/index.js";

export interface StackBaseOptions {
  notesRef?: string;
  trustKey?: string;
  requireSignature?: boolean;
  allowOverride?: boolean;
}

export interface StackBaseVerification {
  ok: boolean;
  issues: string[];
  checked: boolean;
}

const MAIN_REFS = ["origin/main", "main", "origin/master", "master"];

/**
 * A stacked PR uses an unmerged parent commit as its base. That base is only
 * trustworthy if it is itself attested in git notes, forming a chain of
 * evidence instead of silently trusting an arbitrary ref.
 */
export async function verifyStackBase(
  repoRoot: string,
  base: string,
  options: StackBaseOptions = {},
): Promise<StackBaseVerification> {
  let onMain = false;
  let mainRefFound = false;
  for (const ref of MAIN_REFS) {
    let mainTip: string;
    try {
      mainTip = await getCommit(repoRoot, ref);
    } catch {
      continue;
    }
    mainRefFound = true;
    if (await isAncestor(repoRoot, base, mainTip)) {
      onMain = true;
      break;
    }
  }
  if (!mainRefFound || onMain) {
    return { ok: true, issues: [], checked: false };
  }

  const notesRef = options.notesRef ?? DEFAULT_NOTES_REF;
  const note = await readNote(repoRoot, notesRef, base);
  if (!note) {
    return {
      ok: false,
      checked: true,
      issues: [
        `stack base ${base.slice(0, 12)} is not an ancestor of main and has no Vouch attestation in ${notesRef}; attest the parent commit first`,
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
  const { bundle, gate, signature } = parsed.data;
  const decision = (parsed.data as { decision?: string }).decision;
  const override = (parsed.data as { override?: unknown }).override;
  const issues: string[] = [];
  if (bundle.commit !== base) {
    issues.push(
      `attestation on stack base ${base.slice(0, 12)} is bound to a different commit`,
    );
  }
  if (gate.bundle_id !== bundle.bundle_id) {
    issues.push(
      `attestation on stack base ${base.slice(0, 12)} carries a mismatched gate result`,
    );
  }
  if (decision === "human_override") {
    if (!override) {
      issues.push(
        `attestation on stack base ${base.slice(0, 12)} claims an override without a record`,
      );
    } else if (!options.allowOverride) {
      issues.push(
        `stack base ${base.slice(0, 12)} has a human override; pass --allow-override to accept it`,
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
  if (options.requireSignature && !signature) {
    issues.push(`stack base ${base.slice(0, 12)} attestation is not signed`);
  }
  if (options.trustKey && !signature) {
    issues.push(
      `a trust key was provided but stack base ${base.slice(0, 12)} is not signed`,
    );
  }
  if (signature && options.trustKey) {
    const trustKeyPath = isAbsolute(options.trustKey)
      ? options.trustKey
      : resolve(repoRoot, options.trustKey);
    const verified = verifyBundleSignature(bundle, signature, trustKeyPath);
    issues.push(...verified.issues);
    issues.push(...verifyGateCoverage(signature, gate));
  }

  return { ok: issues.length === 0, checked: true, issues };
}
