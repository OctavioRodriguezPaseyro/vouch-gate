import { existsSync, readFileSync, statSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { computeBundleId, readBundle } from "./bundle.js";
import { validateOverride } from "./overrides.js";
import { verifyBundleSignature, verifyGateCoverage } from "./signature.js";
import {
  EvidenceAttestationSchema,
  type EvidenceAttestation,
} from "../schema/index.js";

export interface AttestationValidationOptions {
  repoRoot: string;
  target: string;
  notesRef?: string;
  expectBase?: string;
  trustKey?: string;
  requireSignature?: boolean;
  allowOverride?: boolean;
  localBundlePath?: string;
  skipLocalBundle?: boolean;
}

export interface AttestationValidation {
  ok: boolean;
  issues: string[];
  signatureKeyId?: string;
  signatureTrusted: boolean;
  overrideTrusted: boolean;
}

/**
 * Single validation path for git-notes attestations and portable attestation
 * files. Both modes enforce the same binding, signature, and override rules.
 */
export function validateAttestation(
  attestation: EvidenceAttestation,
  options: AttestationValidationOptions,
): AttestationValidation {
  const { bundle, gate, signature, decision, override } = attestation;
  const issues: string[] = [];
  let signatureKeyId: string | undefined;
  let signatureTrusted = false;
  let overrideTrusted = false;

  const trustKeyPath = options.trustKey
    ? isAbsolute(options.trustKey)
      ? options.trustKey
      : resolve(options.repoRoot, options.trustKey)
    : undefined;

  // A signed human override is itself a trusted Ed25519 record bound to this
  // exact bundle and gate; with --trust-key it satisfies --require-signature
  // without a separate bundle signature (validated below via validateOverride).
  if (
    options.requireSignature &&
    !signature &&
    !(decision === "human_override" && override)
  ) {
    issues.push("the attestation does not carry a bundle signature");
  }
  if (signature) {
    signatureKeyId = signature.key_id;
    if (signature.bundle_id !== bundle.bundle_id) {
      issues.push("the signature is for a different bundle");
    }
    if (signature.commit !== bundle.commit) {
      issues.push("the signature is for a different commit");
    }
    if (options.requireSignature && !trustKeyPath) {
      issues.push(
        "--require-signature needs --trust-key to verify the signature",
      );
    }
    if (trustKeyPath) {
      const result = verifyBundleSignature(bundle, signature, trustKeyPath);
      issues.push(...result.issues);
      signatureTrusted = result.ok;
    }
    issues.push(...verifyGateCoverage(signature, gate));
  } else if (trustKeyPath && !override) {
    issues.push("a trust key was provided but the attestation is not signed");
  }

  const expected = computeBundleId(bundle);
  if (bundle.bundle_id !== expected) {
    issues.push(
      `bundle_id mismatch: recorded ${bundle.bundle_id}, computed ${expected}`,
    );
  }
  if (options.expectBase && bundle.base !== options.expectBase) {
    issues.push(
      `bundle base ${bundle.base.slice(0, 12)} does not match the expected base ${options.expectBase.slice(0, 12)}`,
    );
  }
  if (bundle.commit !== options.target) {
    issues.push(
      `attestation is bound to ${bundle.commit.slice(0, 12)} but target is ${options.target.slice(0, 12)}`,
    );
  }
  if (bundle.base === bundle.commit) {
    issues.push(
      "attestation bundle has base == commit: no diff, scope, or claim diff was evaluated",
    );
  }
  if (!override && bundle.verdict !== "pass") {
    issues.push(`attested bundle verdict is ${bundle.verdict}, not pass`);
  }
  if (bundle.worktree_dirty) {
    issues.push("attested bundle was produced from a dirty worktree");
  }
  if (bundle.claims.some((claim) => claim.code === "SERVICE_UNAVAILABLE")) {
    issues.push("attested bundle contains unavailable service claims");
  }
  if (gate.bundle_id !== bundle.bundle_id) {
    issues.push(
      `gate result is for ${gate.bundle_id || "(no bundle)"}, not ${bundle.bundle_id}`,
    );
  }
  if (decision === "human_override") {
    if (!override) {
      issues.push(
        "attestation claims a human override but carries no override record",
      );
    } else {
      if (!trustKeyPath) {
        issues.push("--trust-key is required to verify a human override");
      } else {
        const validation = validateOverride(
          override,
          bundle,
          gate,
          trustKeyPath,
        );
        issues.push(...validation.issues);
        overrideTrusted = validation.ok;
      }
      if (!options.allowOverride) {
        issues.push(
          `attestation carries a human override (${override.id} by ${override.approver} for ${override.codes.join(", ")}); review it and pass --allow-override`,
        );
      }
    }
  } else if (override) {
    issues.push(
      "attestation carries an override record without decision: human_override",
    );
  }
  if (!override && gate.verdict !== "pass") {
    issues.push(`attested gate verdict is ${gate.verdict}, not pass`);
  }
  if (
    !override &&
    gate.reasons.some((reason) => reason.severity === "blocker")
  ) {
    issues.push("attested gate result contains blocker findings");
  }
  if (!Number.isFinite(Date.parse(gate.checked_at))) {
    issues.push("attested gate result has an invalid checked_at timestamp");
  }

  const localPath =
    options.localBundlePath ??
    join(options.repoRoot, ".vouch", "evidence.json");
  if (!options.skipLocalBundle && existsSync(localPath)) {
    const local = readBundle(localPath);
    if (local.bundle.bundle_id !== bundle.bundle_id) {
      issues.push(
        `local bundle ${local.bundle.bundle_id} differs from attestation ${bundle.bundle_id}`,
      );
    }
  }

  return {
    ok: issues.length === 0,
    issues,
    signatureKeyId,
    signatureTrusted,
    overrideTrusted,
  };
}

const MAX_ATTESTATION_BYTES = 10 * 1024 * 1024;

export function readAttestationFile(
  path: string,
): EvidenceAttestation | { error: string } {
  try {
    if (statSync(path).size > MAX_ATTESTATION_BYTES) {
      return {
        error: `Attestation file is too large (limit ${MAX_ATTESTATION_BYTES / 1024 / 1024} MiB): ${path}`,
      };
    }
  } catch {
    return { error: `Attestation file not found: ${path}` };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return { error: "Attestation file is not valid JSON." };
  }
  const parsed = EvidenceAttestationSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: "Attestation file does not match schema v1." };
  }
  return parsed.data;
}
