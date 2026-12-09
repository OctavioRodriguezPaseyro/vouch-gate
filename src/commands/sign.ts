import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import pc from "../core/colors.js";
import { readBundle, verifyBundle } from "../core/bundle.js";
import type { ConfigOptions } from "../core/config.js";
import { configPaths } from "../core/config.js";
import { VouchError } from "../core/errors.js";
import { displayPath, resolveVouchDir } from "../core/paths.js";
import { signBundle } from "../core/signature.js";
import { formatSchemaIssues } from "../core/yaml.js";
import { GateResultSchema } from "../schema/index.js";

export interface SignOptions extends ConfigOptions {
  bundle?: string;
  key?: string;
  out?: string;
  gate?: string;
}

export async function signCommand(options: SignOptions = {}): Promise<number> {
  if (!options.key) {
    throw new VouchError(
      "A signing key is required: vouch sign --key <ed25519-private-key.pem>",
      2,
    );
  }

  const { vouchDir, repoRoot } = resolveVouchDir(options);
  const paths = configPaths(repoRoot, vouchDir);
  const bundlePath = options.bundle
    ? isAbsolute(options.bundle)
      ? options.bundle
      : resolve(repoRoot, options.bundle)
    : paths.bundlePath;
  const keyPath = isAbsolute(options.key)
    ? options.key
    : resolve(repoRoot, options.key);
  const gatePath = options.gate
    ? isAbsolute(options.gate)
      ? options.gate
      : resolve(repoRoot, options.gate)
    : undefined;
  const outPath = options.out
    ? isAbsolute(options.out)
      ? options.out
      : resolve(repoRoot, options.out)
    : `${bundlePath}.sig.json`;

  const { bundle, raw } = readBundle(bundlePath);
  const verification = verifyBundle(bundle, raw, repoRoot);
  if (!verification.ok) {
    console.error(
      pc.red("Evidence bundle failed verification; refusing to sign:"),
    );
    for (const issue of verification.issues) {
      console.error(pc.red(`  - ${issue}`));
    }
    return 5;
  }

  const gate = gatePath ? readGate(gatePath) : undefined;
  const signature = signBundle(bundle, keyPath, undefined, gate);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(signature, null, 2)}\n`);

  console.log(pc.green("Bundle signed."));
  console.log(`  key:    ${signature.key_id}`);
  console.log(`  bundle: ${bundle.bundle_id}`);
  console.log(`  commit: ${bundle.commit}`);
  if (signature.gate_sha256) {
    console.log(`  gate:   ${signature.gate_sha256}`);
  }
  console.log(`  file:   ${displayPath(repoRoot, outPath)}`);
  return 0;
}

function readGate(path: string): unknown {
  if (!existsSync(path)) {
    throw new VouchError(`Gate result not found: ${path}`, 2);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new VouchError(`Gate result is not valid JSON: ${path}`, 2);
  }
  const parsed = GateResultSchema.safeParse(raw);
  if (!parsed.success) {
    throw new VouchError(
      "Gate result does not match schema v1.",
      2,
      formatSchemaIssues(parsed.error),
    );
  }
  return parsed.data;
}
