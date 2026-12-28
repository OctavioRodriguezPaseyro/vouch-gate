import { existsSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import pc from "../core/colors.js";
import { computeBundleId, readBundle, verifyBundle } from "../core/bundle.js";
import { loadBaseConfig, type ConfigOptions } from "../core/config.js";
import { VouchError } from "../core/errors.js";
import { getCommit, getHead, getRepoRoot } from "../core/git.js";
import { DEFAULT_NOTES_REF, readNote } from "../core/notes.js";
import { displayPath } from "../core/paths.js";
import { validateOverride } from "../core/overrides.js";
import {
  verifyBundleSignature,
  verifyGateCoverage,
  verifySignatureForBundle,
} from "../core/signature.js";
import {
  EvidenceAttestationSchema,
  EvidenceBundleSchema,
} from "../schema/index.js";
import { formatSchemaIssues } from "../core/yaml.js";

export interface VerifyOptions extends ConfigOptions {
  bundle?: string;
  notesRef?: string;
  commit?: string;
  expectBase?: string;
  signature?: string;
  trustKey?: string;
  requireSignature?: boolean;
  allowOverride?: boolean;
}

export async function verifyCommand(
  options: VerifyOptions = {},
): Promise<number> {
  if (options.notesRef) {
    if (options.signature) {
      throw new VouchError(
        "Attested notes carry their own signature; omit --signature with --notes-ref.",
        2,
      );
    }
    const repoRoot = await getRepoRoot(options.cwd ?? process.cwd());
    return verifyFromNotes(options, repoRoot);
  }

  const config = loadBaseConfig(options);
  const bundlePath = options.bundle
    ? isAbsolute(options.bundle)
      ? options.bundle
      : resolve(config.repoRoot, options.bundle)
    : config.bundlePath;

  const { bundle, raw } = readBundle(bundlePath);
  const verification = verifyBundle(bundle, raw, config.repoRoot);
  const issues = [...verification.issues];
  const signature = verifySignatureForBundle(bundle, options, config.repoRoot);
  issues.push(...signature.issues);

  const expectedBase = options.expectBase
    ? await getCommit(config.repoRoot, options.expectBase)
    : undefined;
  if (expectedBase && bundle.base !== expectedBase) {
    issues.push(
      `bundle base ${bundle.base.slice(0, 12)} does not match the expected base ${expectedBase.slice(0, 12)}`,
    );
  }

  const head = await getHead(config.repoRoot);
  if (bundle.commit !== head) {
    issues.push(
      `bundle is bound to ${bundle.commit.slice(0, 12)} but HEAD is ${head.slice(0, 12)}`,
    );
  }

  if (issues.length > 0) {
    console.error(pc.red("Bundle verification failed:"));
    for (const issue of issues) {
      console.error(pc.red(`  - ${issue}`));
    }
    return 5;
  }

  console.log(pc.green("Bundle verified."));
  if (signature.ok && signature.keyId) {
    console.log(pc.green(`  provenance: signed by ${signature.keyId}`));
    console.log(
      `  signature: ${displayPath(config.repoRoot, resolve(config.repoRoot, options.signature!))}`,
    );
  } else {
    console.log(pc.dim("  provenance: hash-only; not a signature"));
  }
  console.log(`  bundle: ${bundle.bundle_id}`);
  console.log(`  commit: ${bundle.commit}`);
  console.log(`  claims: ${bundle.claims.length}`);
  return 0;
}

async function verifyFromNotes(
  options: VerifyOptions,
  repoRoot: string,
): Promise<number> {
  const notesRef = options.notesRef ?? DEFAULT_NOTES_REF;
  const target = options.commit
    ? await getCommit(repoRoot, options.commit)
    : await getHead(repoRoot);
  const note = await readNote(repoRoot, notesRef, target);
  if (!note) {
    console.error(pc.red("No Vouch evidence note found."));
    console.error(pc.red(`  notes:  ${notesRef}`));
    console.error(pc.red(`  commit: ${target}`));
    return 5;
  }

  let raw: unknown;
  try {
    raw = JSON.parse(note);
  } catch {
    console.error(pc.red("Evidence note is not valid JSON."));
    return 5;
  }
  const parsed = EvidenceAttestationSchema.safeParse(raw);
  if (!parsed.success) {
    if (EvidenceBundleSchema.safeParse(raw).success) {
      console.error(
        pc.red(
          "Evidence note is a legacy 0.11.0 note without a gate result. Re-attest with `vouch attest` 0.11.1 or later.",
        ),
      );
      return 5;
    }
    console.error(pc.red("Evidence note does not match schema v1."));
    for (const issue of formatSchemaIssues(parsed.error)) {
      console.error(pc.red(`  - ${issue}`));
    }
    return 5;
  }
  const { bundle, gate, signature, decision, override } = parsed.data;
  const issues: string[] = [];
  const trustKeyPath = options.trustKey
    ? isAbsolute(options.trustKey)
      ? options.trustKey
      : resolve(repoRoot, options.trustKey)
    : undefined;
  let signatureKeyId: string | undefined;
  let signatureTrusted = false;
  let overrideTrusted = false;

  // A signed human override is itself a trusted Ed25519 record bound to this
  // exact bundle and gate; with --trust-key it satisfies --require-signature
  // without a separate bundle signature (validated below via validateOverride).
  if (
    options.requireSignature &&
    !signature &&
    !(decision === "human_override" && override)
  ) {
    issues.push("the note does not carry a bundle signature");
  }
  if (signature) {
    signatureKeyId = signature.key_id;
    if (signature.bundle_id !== bundle.bundle_id) {
      issues.push("the note signature is for a different bundle");
    }
    if (signature.commit !== bundle.commit) {
      issues.push("the note signature is for a different commit");
    }
    if (options.requireSignature && !trustKeyPath) {
      issues.push(
        "--require-signature needs --trust-key to verify the note signature",
      );
    }
    if (trustKeyPath) {
      const signatureResult = verifyBundleSignature(
        bundle,
        signature,
        trustKeyPath,
      );
      issues.push(...signatureResult.issues);
      signatureTrusted = signatureResult.ok;
    }
    issues.push(...verifyGateCoverage(signature, gate));
  } else if (trustKeyPath && !override) {
    issues.push("a trust key was provided but the note is not signed");
  }

  const expected = computeBundleId(bundle);
  if (bundle.bundle_id !== expected) {
    issues.push(
      `bundle_id mismatch: recorded ${bundle.bundle_id}, computed ${expected}`,
    );
  }
  if (options.expectBase) {
    const expectedBase = await getCommit(repoRoot, options.expectBase);
    if (bundle.base !== expectedBase) {
      issues.push(
        `bundle base ${bundle.base.slice(0, 12)} does not match the expected base ${expectedBase.slice(0, 12)}`,
      );
    }
  }
  if (bundle.commit !== target) {
    issues.push(
      `note is bound to ${bundle.commit.slice(0, 12)} but target is ${target.slice(0, 12)}`,
    );
  }
  if (!override && bundle.verdict !== "pass") {
    issues.push(`attested bundle verdict is ${bundle.verdict}, not pass`);
  }
  if (bundle.worktree_dirty) {
    issues.push("attested bundle was produced from a dirty worktree");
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
        issues.push(
          "--trust-key is required to verify a human override in a git-notes attestation",
        );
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

  const vouchDir = options.vouchDir
    ? resolve(options.cwd ?? process.cwd(), options.vouchDir)
    : join(repoRoot, ".vouch");
  const localPath = options.bundle
    ? isAbsolute(options.bundle)
      ? options.bundle
      : resolve(repoRoot, options.bundle)
    : join(vouchDir, "evidence.json");
  if (existsSync(localPath)) {
    const local = readBundle(localPath);
    if (local.bundle.bundle_id !== bundle.bundle_id) {
      issues.push(
        `local bundle ${local.bundle.bundle_id} differs from note ${bundle.bundle_id}`,
      );
    }
  }

  if (issues.length > 0) {
    console.error(pc.red("Evidence note verification failed:"));
    for (const issue of issues) {
      console.error(pc.red(`  - ${issue}`));
    }
    return 5;
  }

  console.log(
    override
      ? pc.yellow("Evidence note verified with HUMAN OVERRIDE.")
      : pc.green("Evidence note verified."),
  );
  if (signatureTrusted && signatureKeyId) {
    console.log(pc.green(`  provenance: signed note by ${signatureKeyId}`));
  } else if (signatureKeyId) {
    console.log(
      pc.yellow(
        `  provenance: signed by ${signatureKeyId}; no trust key provided`,
      ),
    );
  } else {
    console.log(pc.dim("  provenance: hash-only; the note is not signed"));
  }
  if (override) {
    console.log(
      pc.yellow(
        `  WARN HUMAN_OVERRIDE: ${override.id} (${override.kind}) by ${override.approver} for ${override.codes.join(", ")}${overrideTrusted ? "; signature trusted" : "; signature NOT trusted"}: ${override.reason}`,
      ),
    );
  }
  console.log(`  notes:  ${notesRef}`);
  console.log(`  commit: ${target}`);
  console.log(`  bundle: ${bundle.bundle_id}`);
  console.log(`  gate:   ${override ? "fail (human override)" : "pass"}`);
  console.log(`  claims: ${bundle.claims.length}`);
  if (!existsSync(localPath)) {
    console.log(
      pc.dim("  artifacts not checked: no local evidence bundle present"),
    );
  }
  return 0;
}
