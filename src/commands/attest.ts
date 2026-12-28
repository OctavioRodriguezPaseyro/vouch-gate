import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import pc from "../core/colors.js";
import { readBundle, verifyBundle } from "../core/bundle.js";
import { loadBaseConfig, type ConfigOptions } from "../core/config.js";
import { VouchError } from "../core/errors.js";
import { getCommit, getHead, getParentCount } from "../core/git.js";
import { DEFAULT_NOTES_REF, writeNote } from "../core/notes.js";
import { verifyStackBase } from "../core/stack.js";
import { displayPath } from "../core/paths.js";
import { validateOverride } from "../core/overrides.js";
import {
  readAttestationFile,
  validateAttestation,
} from "../core/attestation.js";
import {
  signBundle,
  verifyGateCoverage,
  verifySignatureForBundle,
} from "../core/signature.js";
import { formatSchemaIssues } from "../core/yaml.js";
import {
  GateResultSchema,
  HumanOverrideSchema,
  type EvidenceAttestation,
  type EvidenceBundle,
  type GateResult,
  type HumanOverride,
} from "../schema/index.js";

export interface AttestOptions extends ConfigOptions {
  bundle?: string;
  notesRef?: string;
  expectBase?: string;
  postMerge?: boolean;
  signature?: string;
  trustKey?: string;
  requireSignature?: boolean;
  override?: string;
  allowOverride?: boolean;
  out?: string;
  key?: string;
  fromFile?: string;
}

export async function attestCommand(
  options: AttestOptions = {},
): Promise<number> {
  if (options.fromFile) {
    return attestFromFile(options);
  }
  const config = loadBaseConfig(options);
  const bundlePath = options.bundle
    ? isAbsolute(options.bundle)
      ? options.bundle
      : resolve(config.repoRoot, options.bundle)
    : config.bundlePath;
  const notesRef = options.notesRef ?? DEFAULT_NOTES_REF;

  if (!existsSync(bundlePath)) {
    throw new VouchError(
      `Evidence bundle not found: ${bundlePath}. Run \`vouch run\` first.`,
    );
  }

  const { bundle, raw } = readBundle(bundlePath);
  const verification = verifyBundle(bundle, raw, config.repoRoot);
  if (!verification.ok) {
    throw new VouchError(
      "Evidence bundle failed verification; refusing to attest.",
      5,
      verification.issues,
    );
  }
  // With --override and no detached bundle signature, --trust-key verifies the
  // override signature rather than a missing bundle signature. loadOverride
  // requires --trust-key and validates the override cryptographically, so the
  // override signature satisfies --require-signature in this case.
  const signatureOptions =
    !options.signature && options.override
      ? { ...options, trustKey: undefined, requireSignature: false }
      : options;
  const signature = verifySignatureForBundle(
    bundle,
    signatureOptions,
    config.repoRoot,
  );
  if (!signature.ok) {
    throw new VouchError(
      "Evidence bundle signature failed verification; refusing to attest.",
      5,
      signature.issues,
    );
  }
  if (bundle.verdict === "incomplete") {
    throw new VouchError(
      "Refusing to attest an incomplete evidence bundle.",
      2,
    );
  }
  if (bundle.worktree_dirty) {
    throw new VouchError(
      "Refusing to attest a bundle produced from a dirty worktree. Commit and rerun.",
      2,
    );
  }
  if (!options.override && bundle.verdict !== "pass") {
    throw new VouchError(
      "Refusing to attest a failed evidence bundle. Run the gate and fix the findings first, or certify an approved exception with a signed human override.",
      2,
    );
  }

  const stackBase = await verifyStackBase(config.repoRoot, bundle.base, {
    notesRef,
    trustKey: options.trustKey,
    requireSignature: options.requireSignature,
    allowOverride: options.allowOverride,
    integrationBranches: config.policy.integration_branches,
  });
  if (!stackBase.ok) {
    throw new VouchError(
      "Refusing to attest a stacked PR whose base is not attested.",
      5,
      stackBase.issues,
    );
  }
  const unavailable = bundle.claims.filter(
    (claim) => claim.code === "SERVICE_UNAVAILABLE",
  );
  if (unavailable.length > 0) {
    throw new VouchError(
      `Refusing to attest a bundle with unavailable services: ${unavailable.map((claim) => claim.id).join(", ")}. Run with the required services available.`,
      2,
    );
  }

  const gate = loadGateResult(config.gatePath, bundle.bundle_id);
  const signingKey = options.key ?? process.env.VOUCH_SIGNING_KEY;
  let embeddedSignature = signature.signature;
  if (signingKey && !embeddedSignature) {
    const keyPath = isAbsolute(signingKey)
      ? signingKey
      : resolve(config.repoRoot, signingKey);
    embeddedSignature = signBundle(bundle, keyPath, undefined, gate);
  }
  if (embeddedSignature) {
    const coverage = verifyGateCoverage(embeddedSignature, gate);
    if (coverage.length > 0) {
      throw new VouchError(
        "The bundle signature does not cover the gate result; refusing to attest.",
        5,
        coverage,
      );
    }
  }
  const gateHasBlockers = gate.reasons.some(
    (reason) => reason.severity === "blocker",
  );
  let override: HumanOverride | undefined;
  if (options.override) {
    override = loadOverride(
      options.override,
      config.repoRoot,
      bundle,
      gate,
      options.trustKey,
    );
    if (!gateHasBlockers) {
      throw new VouchError(
        "A human override was provided but the gate has no blockers; attesting normally.",
        2,
      );
    }
  } else if (gate.verdict !== "pass" || gateHasBlockers) {
    throw new VouchError(
      "Refusing to attest: the gate result is not a pass for this bundle. Run `vouch gate` and fix the findings first, or create a signed human override if a human approved an exception for this exact commit.",
      2,
    );
  }

  const head = await getHead(config.repoRoot);
  let expectedBase: string | undefined;
  if (options.postMerge && !options.expectBase) {
    if ((await getParentCount(config.repoRoot)) === 1) {
      throw new VouchError(
        "--post-merge: HEAD has one parent. A fast-forward or rebase needs an explicit pre-merge base: use --expect-base <pre-merge-main> with --post-merge.",
        2,
      );
    }
    expectedBase = await getCommit(config.repoRoot, "HEAD^1");
  } else if (options.expectBase) {
    expectedBase = await getCommit(config.repoRoot, options.expectBase);
  }
  if (expectedBase && bundle.base !== expectedBase) {
    throw new VouchError(
      `Bundle base ${bundle.base.slice(0, 12)} does not match the expected base ${expectedBase.slice(0, 12)}. Refusing to attest.`,
      2,
    );
  }
  if (bundle.base === bundle.commit) {
    throw new VouchError(
      "Refusing to attest a bundle whose base equals its commit: no diff, scope, or claim diff was evaluated.",
      2,
    );
  }
  if (bundle.commit !== head) {
    throw new VouchError(
      `Bundle is bound to ${bundle.commit.slice(0, 12)} but HEAD is ${head.slice(0, 12)}. Check out the bundle commit before attesting.`,
      2,
    );
  }

  const attestation: EvidenceAttestation = {
    schema_version: "1",
    bundle,
    gate,
    ...(embeddedSignature ? { signature: embeddedSignature } : {}),
    ...(override ? { decision: "human_override" as const, override } : {}),
  };
  const serialized = `${JSON.stringify(attestation, null, 2)}\n`;
  if (options.out) {
    const outPath = isAbsolute(options.out)
      ? options.out
      : resolve(config.repoRoot, options.out);
    writeFileSync(outPath, serialized);
  } else {
    await writeNote(config.repoRoot, notesRef, bundle.commit, serialized);
  }

  console.log(
    override
      ? pc.yellow(
          `Evidence ${options.out ? "written" : "attested"} with HUMAN OVERRIDE (${override.id} by ${override.approver}); the gate result remains FAIL.`,
        )
      : pc.green(
          options.out
            ? "Evidence attestation written to file."
            : "Evidence attested to git notes.",
        ),
  );
  if (embeddedSignature) {
    console.log(
      pc.dim(
        `  provenance: signed by ${embeddedSignature.key_id}; the attestation carries the signature`,
      ),
    );
  } else {
    console.log(
      pc.dim("  provenance: hash-only; the attestation is not signed"),
    );
  }
  if (options.out) {
    const outPath = isAbsolute(options.out)
      ? options.out
      : resolve(config.repoRoot, options.out);
    console.log(`  file:   ${displayPath(config.repoRoot, outPath)}`);
  } else {
    console.log(`  notes:  ${notesRef}`);
  }
  console.log(`  commit: ${bundle.commit}`);
  console.log(`  bundle: ${bundle.bundle_id}`);
  console.log(
    `  gate:   ${override ? "fail (overridden)" : "pass"} (${gate.reasons.length} finding(s))`,
  );
  console.log(
    pc.dim(
      `  file:   ${displayPath(config.repoRoot, bundlePath)} (not committed)`,
    ),
  );
  return 0;
}

async function attestFromFile(options: AttestOptions): Promise<number> {
  const config = loadBaseConfig(options);
  const path = isAbsolute(options.fromFile!)
    ? options.fromFile!
    : resolve(config.repoRoot, options.fromFile!);
  const loaded = readAttestationFile(path);
  if ("error" in loaded) {
    throw new VouchError(loaded.error, 5);
  }
  const head = await getHead(config.repoRoot);
  const expectedBase = options.expectBase
    ? await getCommit(config.repoRoot, options.expectBase)
    : undefined;
  const validation = validateAttestation(loaded, {
    repoRoot: config.repoRoot,
    target: head,
    expectBase: expectedBase,
    trustKey: options.trustKey,
    requireSignature: options.requireSignature,
    allowOverride: options.allowOverride,
    localBundlePath: join(config.repoRoot, ".vouch", "evidence.json"),
  });
  const stackBase = await verifyStackBase(config.repoRoot, loaded.bundle.base, {
    notesRef: options.notesRef,
    trustKey: options.trustKey,
    requireSignature: options.requireSignature,
    allowOverride: options.allowOverride,
    integrationBranches: config.policy.integration_branches,
  });
  if (!validation.ok || !stackBase.ok) {
    throw new VouchError(
      "Portable attestation failed verification; refusing to publish it.",
      5,
      [...validation.issues, ...stackBase.issues],
    );
  }
  const attestation: EvidenceAttestation = { ...loaded };
  if (options.key) {
    if (attestation.signature) {
      throw new VouchError(
        "Refusing to re-sign a portable attestation that already carries a signature.",
        2,
      );
    }
    const keyPath = isAbsolute(options.key)
      ? options.key
      : resolve(config.repoRoot, options.key);
    attestation.signature = signBundle(
      attestation.bundle,
      keyPath,
      undefined,
      attestation.gate,
    );
  }
  const serialized = `${JSON.stringify(attestation, null, 2)}\n`;
  if (options.out) {
    const outPath = isAbsolute(options.out)
      ? options.out
      : resolve(config.repoRoot, options.out);
    writeFileSync(outPath, serialized);
  } else {
    await writeNote(
      config.repoRoot,
      options.notesRef ?? DEFAULT_NOTES_REF,
      head,
      serialized,
    );
  }
  const override =
    attestation.decision === "human_override"
      ? attestation.override
      : undefined;
  console.log(
    override
      ? pc.yellow(
          `Portable attestation ${options.out ? "copied to file" : "written to git notes"} with HUMAN OVERRIDE (${override.id} by ${override.approver}); the gate result remains FAIL.`,
        )
      : pc.green(
          options.out
            ? "Portable attestation copied to file."
            : "Portable attestation written to git notes.",
        ),
  );
  if (override) {
    console.log(
      pc.yellow(
        `  WARN HUMAN_OVERRIDE: ${override.id} for ${override.codes.join(", ")}: ${override.reason}`,
      ),
    );
  }
  if (attestation.signature) {
    console.log(
      pc.dim(
        `  provenance: signed by ${attestation.signature.key_id}; ${validation.signatureTrusted ? "signature trusted" : "signature NOT trusted"}`,
      ),
    );
  }
  console.log(`  commit: ${head}`);
  console.log(`  bundle: ${attestation.bundle.bundle_id}`);
  console.log(
    `  gate:   ${override ? "fail (human override)" : "pass"} (${attestation.gate.reasons.length} finding(s))`,
  );
  return 0;
}

function loadOverride(
  overridePath: string,
  repoRoot: string,
  bundle: EvidenceBundle,
  gate: GateResult,
  trustKey?: string,
): HumanOverride {
  const absolute = isAbsolute(overridePath)
    ? overridePath
    : resolve(repoRoot, overridePath);
  if (!trustKey) {
    throw new VouchError(
      "--trust-key is required to verify a signed human override.",
      2,
    );
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(absolute, "utf8"));
  } catch {
    throw new VouchError(`Human override is not valid JSON: ${absolute}`, 2);
  }
  const parsed = HumanOverrideSchema.safeParse(raw);
  if (!parsed.success) {
    throw new VouchError(
      "Human override does not match schema v1.",
      2,
      formatSchemaIssues(parsed.error),
    );
  }
  const trustKeyPath = isAbsolute(trustKey)
    ? trustKey
    : resolve(repoRoot, trustKey);
  const validation = validateOverride(parsed.data, bundle, gate, trustKeyPath);
  if (!validation.ok) {
    throw new VouchError(
      "Human override is invalid; refusing to attest.",
      5,
      validation.issues,
    );
  }
  return parsed.data;
}

function loadGateResult(gatePath: string, bundleId: string): GateResult {
  if (!existsSync(gatePath)) {
    throw new VouchError(
      `Gate result not found: ${gatePath}. Run \`vouch gate\` before \`vouch attest\`.`,
      2,
    );
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(gatePath, "utf8"));
  } catch {
    throw new VouchError(`Gate result is not valid JSON: ${gatePath}`, 2);
  }
  const parsed = GateResultSchema.safeParse(raw);
  if (!parsed.success) {
    throw new VouchError(
      "Gate result does not match schema v1.",
      2,
      formatSchemaIssues(parsed.error),
    );
  }
  if (parsed.data.bundle_id !== bundleId) {
    throw new VouchError(
      `Gate result belongs to ${parsed.data.bundle_id ?? "(no bundle)"}, not ${bundleId}. Run \`vouch gate\` for the current bundle.`,
      2,
    );
  }
  return parsed.data;
}
