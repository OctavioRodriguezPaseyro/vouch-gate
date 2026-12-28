import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import pc from "../core/colors.js";
import { readBundle, verifyBundle } from "../core/bundle.js";
import { VouchError } from "../core/errors.js";
import { getHead } from "../core/git.js";
import { hashObject } from "../core/hash.js";
import { resolveVouchDir } from "../core/paths.js";
import { createOverride } from "../core/overrides.js";
import { formatSchemaIssues } from "../core/yaml.js";
import { GateResultSchema, type OverrideKind } from "../schema/index.js";

export interface OverrideOptions {
  cwd?: string;
  vouchDir?: string;
  bundle?: string;
  gate?: string;
  out?: string;
  id?: string;
  kind?: OverrideKind;
  reason?: string;
  approver?: string;
  expiresAt?: string;
  key?: string;
}

function defaultApprover(repoRoot: string): string {
  if (process.env.VOUCH_APPROVER) return process.env.VOUCH_APPROVER;
  const name = spawnSync("git", ["config", "user.name"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  const email = spawnSync("git", ["config", "user.email"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  const who = name.status === 0 ? name.stdout.trim() : "";
  const mail = email.status === 0 ? email.stdout.trim() : "";
  if (who && mail) return `${who} <${mail}>`;
  return who || mail;
}

export async function overrideCommand(
  options: OverrideOptions = {},
): Promise<number> {
  const { vouchDir, repoRoot } = resolveVouchDir(options);
  const bundlePath = options.bundle
    ? isAbsolute(options.bundle)
      ? options.bundle
      : resolve(repoRoot, options.bundle)
    : resolve(vouchDir, "evidence.json");
  const gatePath = options.gate
    ? isAbsolute(options.gate)
      ? options.gate
      : resolve(repoRoot, options.gate)
    : resolve(vouchDir, "gate.json");
  const outPath = options.out
    ? isAbsolute(options.out)
      ? options.out
      : resolve(repoRoot, options.out)
    : resolve(vouchDir, "override.json");
  const keyPath = options.key
    ? isAbsolute(options.key)
      ? options.key
      : resolve(repoRoot, options.key)
    : undefined;
  if (!keyPath) {
    throw new VouchError(
      "An Ed25519 signing key is required: pass --key <private.pem>. A human override must be signed.",
      2,
    );
  }
  if (!options.reason || options.reason.trim() === "") {
    throw new VouchError("A --reason is required for a human override.", 2);
  }
  const { bundle, raw } = readBundle(bundlePath);
  const verification = verifyBundle(bundle, raw, repoRoot);
  if (!verification.ok) {
    throw new VouchError(
      "Evidence bundle failed verification; refusing to create an override.",
      5,
      verification.issues,
    );
  }
  if (bundle.commit !== (await getHead(repoRoot))) {
    throw new VouchError(
      "Bundle is not bound to HEAD; check out the bundle commit and rerun vouch gate.",
      2,
    );
  }
  if (bundle.worktree_dirty) {
    throw new VouchError(
      "Refusing to override evidence produced from a dirty worktree.",
      2,
    );
  }

  let gateRaw: unknown;
  try {
    gateRaw = JSON.parse(readFileSync(gatePath, "utf8"));
  } catch {
    throw new VouchError(`Gate result is not valid JSON: ${gatePath}`, 2);
  }
  const parsedGate = GateResultSchema.safeParse(gateRaw);
  if (!parsedGate.success) {
    throw new VouchError(
      "Gate result does not match schema v1.",
      2,
      formatSchemaIssues(parsedGate.error),
    );
  }
  const gate = parsedGate.data;
  if (gate.bundle_id !== bundle.bundle_id) {
    throw new VouchError(
      "Gate result belongs to a different bundle; rerun vouch gate.",
      2,
    );
  }

  const now = new Date();
  const createdAt = now.toISOString();
  const expiresAt =
    options.expiresAt ?? new Date(now.getTime() + 86_400_000).toISOString();
  const approver = options.approver ?? defaultApprover(repoRoot);
  if (!approver || approver.trim() === "") {
    throw new VouchError(
      "An approver is required; pass --approver or configure git user.name/user.email.",
      2,
    );
  }
  const kind = options.kind ?? "human_override";
  const id =
    options.id ??
    `O-${createdAt.slice(0, 10).replace(/-/g, "")}-${bundle.commit.slice(0, 8)}`;

  const override = createOverride({
    id,
    kind,
    bundle,
    gate,
    approver,
    reason: options.reason,
    createdAt,
    expiresAt,
    keyPath,
  });
  writeFileSync(outPath, `${JSON.stringify(override, null, 2)}\n`);

  console.log(
    pc.yellow("Human override created; the gate result remains FAIL."),
  );
  console.log(`  id:      ${override.id}`);
  console.log(`  kind:    ${override.kind}`);
  console.log(`  codes:   ${override.codes.join(", ")}`);
  console.log(`  approver: ${override.approver}`);
  console.log(`  expires: ${override.expires_at}`);
  console.log(`  gate:    ${hashObject(gate)}`);
  console.log(`  file:    ${outPath}`);
  console.log("");
  console.log(
    pc.dim(
      "Attest with `vouch attest --override <file> --trust-key <pub.pem>`; deploy verifies with `vouch verify --notes-ref --trust-key <pub.pem> --allow-override`.",
    ),
  );
  return 0;
}
