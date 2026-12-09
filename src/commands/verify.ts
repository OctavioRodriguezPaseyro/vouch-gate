import { existsSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import pc from "../core/colors.js";
import { computeBundleId, readBundle, verifyBundle } from "../core/bundle.js";
import { loadBaseConfig, type ConfigOptions } from "../core/config.js";
import { VouchError } from "../core/errors.js";
import { getCommit, getHead, getRepoRoot } from "../core/git.js";
import { DEFAULT_NOTES_REF, readNote } from "../core/notes.js";
import { displayPath } from "../core/paths.js";
import { verifySignatureForBundle } from "../core/signature.js";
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
}

export async function verifyCommand(
  options: VerifyOptions = {},
): Promise<number> {
  if (options.notesRef) {
    if (options.signature || options.trustKey || options.requireSignature) {
      throw new VouchError(
        "Bundle signatures are verified in bundle mode; --notes-ref notes remain hash-only.",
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
  const { bundle, gate } = parsed.data;
  const issues: string[] = [];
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

  console.log(pc.green("Evidence note verified."));
  console.log(pc.dim("  provenance: hash-only; the note is not signed"));
  console.log(`  notes:  ${notesRef}`);
  console.log(`  commit: ${target}`);
  console.log(`  bundle: ${bundle.bundle_id}`);
  console.log(`  gate:   pass`);
  console.log(`  claims: ${bundle.claims.length}`);
  if (!existsSync(localPath)) {
    console.log(
      pc.dim("  artifacts not checked: no local evidence bundle present"),
    );
  }
  return 0;
}
