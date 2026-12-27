import { existsSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import pc from "../core/colors.js";
import { computeBundleId, readBundle, verifyBundle } from "../core/bundle.js";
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
import { displayPath } from "../core/paths.js";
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
  since?: string;
  silent?: boolean;
  skipLocalBundle?: boolean;
  expectBase?: string;
  signature?: string;
  trustKey?: string;
  requireSignature?: boolean;
}

export async function verifyCommand(
  options: VerifyOptions = {},
): Promise<number> {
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
  const log = options.silent ? () => {} : console.log;
  const error = options.silent ? () => {} : console.error;
  const target = options.commit
    ? await getCommit(repoRoot, options.commit)
    : await getHead(repoRoot);
  const note = await readNote(repoRoot, notesRef, target);
  if (!note) {
    error(pc.red("No Vouch evidence note found."));
    error(pc.red(`  notes:  ${notesRef}`));
    error(pc.red(`  commit: ${target}`));
    return 5;
  }

  let raw: unknown;
  try {
    raw = JSON.parse(note);
  } catch {
    error(pc.red("Evidence note is not valid JSON."));
    return 5;
  }
  const parsed = EvidenceAttestationSchema.safeParse(raw);
  if (!parsed.success) {
    if (EvidenceBundleSchema.safeParse(raw).success) {
      error(
        pc.red(
          "Evidence note is a legacy 0.11.0 note without a gate result. Re-attest with `vouch attest` 0.11.1 or later.",
        ),
      );
      return 5;
    }
    error(pc.red("Evidence note does not match schema v1."));
    for (const issue of formatSchemaIssues(parsed.error)) {
      error(pc.red(`  - ${issue}`));
    }
    return 5;
  }
  const { bundle, gate, signature } = parsed.data;
  const issues: string[] = [];
  const trustKeyPath = options.trustKey
    ? isAbsolute(options.trustKey)
      ? options.trustKey
      : resolve(repoRoot, options.trustKey)
    : undefined;
  let signatureKeyId: string | undefined;
  let signatureTrusted = false;

  if (options.requireSignature && !signature) {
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
  } else if (trustKeyPath) {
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
  if (bundle.verdict !== "pass") {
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
  if (gate.verdict !== "pass") {
    issues.push(`attested gate verdict is ${gate.verdict}, not pass`);
  }
  if (gate.reasons.some((reason) => reason.severity === "blocker")) {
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
  if (!options.skipLocalBundle && existsSync(localPath)) {
    const local = readBundle(localPath);
    if (local.bundle.bundle_id !== bundle.bundle_id) {
      issues.push(
        `local bundle ${local.bundle.bundle_id} differs from note ${bundle.bundle_id}`,
      );
    }
  }

  if (issues.length > 0) {
    error(pc.red("Evidence note verification failed:"));
    for (const issue of issues) {
      error(pc.red(`  - ${issue}`));
    }
    return 5;
  }

  log(pc.green("Evidence note verified."));
  if (signatureTrusted && signatureKeyId) {
    log(pc.green(`  provenance: signed note by ${signatureKeyId}`));
  } else if (signatureKeyId) {
    log(
      pc.yellow(
        `  provenance: signed by ${signatureKeyId}; no trust key provided`,
      ),
    );
  } else {
    log(pc.dim("  provenance: hash-only; the note is not signed"));
  }
  log(`  notes:  ${notesRef}`);
  log(`  commit: ${target}`);
  log(`  bundle: ${bundle.bundle_id}`);
  log(`  gate:   pass`);
  log(`  claims: ${bundle.claims.length}`);
  if (!existsSync(localPath)) {
    log(pc.dim("  artifacts not checked: no local evidence bundle present"));
  }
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
