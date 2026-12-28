import { existsSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import pc from "../core/colors.js";
import { readBundle, verifyBundle } from "../core/bundle.js";
import {
  readAttestationFile,
  validateAttestation,
  type AttestationValidation,
} from "../core/attestation.js";
import { loadBaseConfig, type ConfigOptions } from "../core/config.js";
import { VouchError } from "../core/errors.js";
import {
  getCommit,
  getHead,
  getRepoRoot,
  isAncestor,
  listCommits,
  requireFullHistory,
} from "../core/git.js";
import { DEFAULT_NOTES_REF, readNote } from "../core/notes.js";
import { verifyStackBase } from "../core/stack.js";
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
  type EvidenceAttestation,
} from "../schema/index.js";
import { formatSchemaIssues } from "../core/yaml.js";

export interface VerifyOptions extends ConfigOptions {
  bundle?: string;
  notesRef?: string;
  commit?: string;
  since?: string;
  silent?: boolean;
  skipLocalBundle?: boolean;
  expectBase?: string;
  signature?: string;
  trustKey?: string;
  requireSignature?: boolean;
  allowOverride?: boolean;
  attestation?: string;
}

export async function verifyCommand(
  options: VerifyOptions = {},
): Promise<number> {
  if (options.attestation) {
    if (options.notesRef || options.since || options.bundle) {
      throw new VouchError(
        "--attestation is standalone; omit --notes-ref, --since, and --bundle (--commit is allowed to bind the file to a deployed commit).",
        2,
      );
    }
    const repoRoot = await getRepoRoot(options.cwd ?? process.cwd());
    return verifyAttestationFile(options, repoRoot);
  }

  if (options.since) {
    if (options.bundle) {
      throw new VouchError(
        "--since verifies git-notes attestations; omit --bundle.",
        2,
      );
    }
    if (options.commit) {
      throw new VouchError("Use either --since or --commit, not both.", 2);
    }
    if (options.signature) {
      throw new VouchError(
        "--signature is for a single bundle; use --trust-key/--require-signature with --since.",
        2,
      );
    }
    const repoRoot = await getRepoRoot(options.cwd ?? process.cwd());
    return verifyFromNotesRange(options, repoRoot);
  }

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
  const expectedBase = options.expectBase
    ? await getCommit(repoRoot, options.expectBase)
    : undefined;
  const vouchDir = options.vouchDir
    ? resolve(options.cwd ?? process.cwd(), options.vouchDir)
    : join(repoRoot, ".vouch");
  const localPath = options.bundle
    ? isAbsolute(options.bundle)
      ? options.bundle
      : resolve(repoRoot, options.bundle)
    : join(vouchDir, "evidence.json");
  const validation = validateAttestation(parsed.data, {
    repoRoot,
    target,
    expectBase: expectedBase,
    trustKey: options.trustKey,
    requireSignature: options.requireSignature,
    allowOverride: options.allowOverride,
    localBundlePath: localPath,
    skipLocalBundle: options.skipLocalBundle,
  });

  if (validation.issues.length > 0) {
    console.error(pc.red("Evidence note verification failed:"));
    if (options.silent) console.error(pc.red(`  commit: ${target}`));
    for (const issue of validation.issues) {
      console.error(pc.red(`  - ${issue}`));
    }
    return 5;
  }

  if (options.silent) {
    const { override } = parsed.data;
    if (override) {
      console.log(
        pc.yellow(
          `  WARN HUMAN_OVERRIDE ${target.slice(0, 12)}: ${override.id} (${override.kind}) by ${override.approver} for ${override.codes.join(", ")}: ${override.reason}`,
        ),
      );
    }
    return 0;
  }
  printAttestationVerification(
    parsed.data,
    validation,
    `  notes:  ${notesRef}`,
    !existsSync(localPath),
  );
  return 0;
}

function printAttestationVerification(
  attestation: EvidenceAttestation,
  validation: AttestationValidation,
  sourceLine: string,
  noLocalBundle: boolean,
): void {
  const { bundle, override } = attestation;
  console.log(
    override
      ? pc.yellow("Evidence verified with HUMAN OVERRIDE.")
      : pc.green("Evidence verified."),
  );
  if (validation.signatureTrusted && validation.signatureKeyId) {
    console.log(
      pc.green(`  provenance: signed by ${validation.signatureKeyId}`),
    );
  } else if (validation.signatureKeyId) {
    console.log(
      pc.yellow(
        `  provenance: signed by ${validation.signatureKeyId}; no trust key provided`,
      ),
    );
  } else {
    console.log(pc.dim("  provenance: hash-only; not signed"));
  }
  if (override) {
    console.log(
      pc.yellow(
        `  WARN HUMAN_OVERRIDE: ${override.id} (${override.kind}) by ${override.approver} for ${override.codes.join(", ")}${validation.overrideTrusted ? "; signature trusted" : "; signature NOT trusted"}: ${override.reason}`,
      ),
    );
  }
  console.log(sourceLine);
  console.log(`  commit: ${bundle.commit}`);
  console.log(`  bundle: ${bundle.bundle_id}`);
  console.log(`  gate:   ${override ? "fail (human override)" : "pass"}`);
  console.log(`  claims: ${bundle.claims.length}`);
  if (noLocalBundle) {
    console.log(
      pc.dim("  artifacts not checked: no local evidence bundle present"),
    );
  }
}

async function verifyAttestationFile(
  options: VerifyOptions,
  repoRoot: string,
): Promise<number> {
  const path = isAbsolute(options.attestation!)
    ? options.attestation!
    : resolve(options.cwd ?? process.cwd(), options.attestation!);
  const loaded = readAttestationFile(path);
  if ("error" in loaded) {
    console.error(pc.red(loaded.error));
    return 5;
  }
  const expectedBase = options.expectBase
    ? await getCommit(repoRoot, options.expectBase)
    : undefined;
  const target = options.commit
    ? await getCommit(repoRoot, options.commit)
    : await getHead(repoRoot);
  const validation = validateAttestation(loaded, {
    repoRoot,
    target,
    expectBase: expectedBase,
    trustKey: options.trustKey,
    requireSignature: options.requireSignature,
    allowOverride: options.allowOverride,
    skipLocalBundle: true,
  });
  const stackBase = await verifyStackBase(repoRoot, loaded.bundle.base, {
    notesRef: options.notesRef,
    trustKey: options.trustKey,
    requireSignature: options.requireSignature,
    allowOverride: options.allowOverride,
  });
  const issues = [...validation.issues, ...stackBase.issues];
  if (issues.length > 0) {
    console.error(pc.red("Attestation file verification failed:"));
    for (const issue of issues) {
      console.error(pc.red(`  - ${issue}`));
    }
    return 5;
  }
  printAttestationVerification(
    loaded,
    validation,
    `  file:   ${displayPath(repoRoot, path)}`,
    true,
  );
  return 0;
}

async function readCatalogHash(
  repoRoot: string,
  notesRef: string,
  commit: string,
): Promise<string | null> {
  const note = await readNote(repoRoot, notesRef, commit);
  if (!note) return null;
  try {
    const parsed = EvidenceAttestationSchema.safeParse(JSON.parse(note));
    return parsed.success ? parsed.data.bundle.catalog_hash : null;
  } catch {
    return null;
  }
}

async function verifyFromNotesRange(
  options: VerifyOptions,
  repoRoot: string,
): Promise<number> {
  const notesRef = options.notesRef ?? DEFAULT_NOTES_REF;
  const since = await getCommit(repoRoot, options.since!);
  const head = await getHead(repoRoot);
  await requireFullHistory(repoRoot);
  if (!(await isAncestor(repoRoot, since, head))) {
    console.error(
      pc.red(
        `--since ${since.slice(0, 12)} is not an ancestor of HEAD ${head.slice(0, 12)}.`,
      ),
    );
    return 5;
  }
  const commits = await listCommits(repoRoot, `${since}..${head}`);
  if (commits.length === 0) {
    console.log(
      pc.green(
        `Evidence range is empty: ${since.slice(0, 12)}..${head.slice(0, 12)}.`,
      ),
    );
    return 0;
  }

  const failed: string[] = [];
  const catalogHashes: Array<{ commit: string; hash: string | null }> = [];
  for (const commit of commits) {
    const code = await verifyFromNotes(
      {
        ...options,
        notesRef,
        commit,
        since: undefined,
        silent: true,
        skipLocalBundle: true,
      },
      repoRoot,
    );
    if (code === 0) {
      catalogHashes.push({
        commit,
        hash: await readCatalogHash(repoRoot, notesRef, commit),
      });
      if (!options.silent) console.log(`  ok ${commit.slice(0, 12)}`);
    } else {
      failed.push(commit);
    }
  }

  // A net diff cannot see a claim deleted in one commit and restored in the
  // next. The catalog hash must stay constant across every attested commit.
  const continuityIssues: string[] = [];
  const sinceHash = await readCatalogHash(repoRoot, notesRef, since);
  let previous: { commit: string; hash: string | null } | undefined = sinceHash
    ? { commit: since, hash: sinceHash }
    : undefined;
  for (const current of catalogHashes) {
    if (
      previous &&
      previous.hash &&
      current.hash &&
      previous.hash !== current.hash
    ) {
      continuityIssues.push(
        `CLAIM_CATALOG_CHANGED_IN_RANGE: catalog hash changed from ${previous.hash.slice(0, 18)} at ${previous.commit.slice(0, 12)} to ${current.hash.slice(0, 18)} at ${current.commit.slice(0, 12)}; a claim may have been removed, downgraded, or altered in an intermediate commit`,
      );
    }
    previous = current.hash ? current : previous;
  }

  if (failed.length > 0 || continuityIssues.length > 0) {
    console.error(
      pc.red(
        `Evidence range failed for ${failed.length} of ${commits.length} commit(s):`,
      ),
    );
    for (const commit of failed) {
      console.error(pc.red(`  - ${commit}`));
    }
    for (const issue of continuityIssues) {
      console.error(pc.red(`  - ${issue}`));
    }
    console.error(
      pc.red(
        `Range: ${since.slice(0, 12)}..${head.slice(0, 12)}; notes: ${notesRef}`,
      ),
    );
    return 5;
  }

  console.log(
    pc.green(
      `Evidence range verified: ${commits.length} commit(s) from ${since.slice(0, 12)}..${head.slice(0, 12)}.`,
    ),
  );
  console.log(`  notes: ${notesRef}`);
  return 0;
}
