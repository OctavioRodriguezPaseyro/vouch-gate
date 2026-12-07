import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import pc from "../core/colors.js";
import { loadBaseConfig, type ConfigOptions } from "../core/config.js";
import { readBundle, verifyBundle } from "../core/bundle.js";
import { renderReview } from "../core/review.js";
import { VouchError } from "../core/errors.js";
import { formatSchemaIssues } from "../core/yaml.js";
import { GateResultSchema, type GateResult } from "../schema/index.js";

export interface ReviewOptions extends ConfigOptions {
  bundle?: string;
  out?: string;
}

export function reviewCommand(options: ReviewOptions = {}): number {
  const config = loadBaseConfig(options);
  const bundlePath = options.bundle
    ? isAbsolute(options.bundle)
      ? options.bundle
      : resolve(config.repoRoot, options.bundle)
    : config.bundlePath;

  const { bundle, raw } = readBundle(bundlePath);
  const verification = verifyBundle(bundle, raw, config.repoRoot);
  if (!verification.ok) {
    console.error(pc.red("Evidence bundle failed verification:"));
    for (const issue of verification.issues) {
      console.error(pc.red(`  - ${issue}`));
    }
    return 5;
  }

  if (!existsSync(config.gatePath)) {
    throw new VouchError(
      "Gate result not found. Run `vouch gate` before `vouch review`.",
    );
  }

  const gate = parseGateResult(readFileSync(config.gatePath, "utf8"));
  if (gate.bundle_id !== bundle.bundle_id) {
    throw new VouchError(
      "Gate result belongs to a different evidence bundle. Rerun `vouch gate`.",
    );
  }

  const markdown = renderReview(bundle, gate);

  if (options.out && options.out !== "-") {
    const outPath = isAbsolute(options.out)
      ? options.out
      : resolve(config.repoRoot, options.out);
    writeFileSync(outPath, markdown);
    console.log(pc.green(`Review written to ${outPath}`));
  } else {
    process.stdout.write(markdown);
  }

  return 0;
}

function parseGateResult(text: string): GateResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new VouchError(
      `Gate result is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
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
