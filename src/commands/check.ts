import { readFileSync } from "node:fs";
import { configPaths, type ConfigOptions } from "../core/config.js";
import { resolveVouchDir } from "../core/paths.js";
import { readBundle } from "../core/bundle.js";
import type { GateResult } from "../schema/index.js";
import { gateCommand } from "./gate.js";
import { runCommand } from "./run.js";

export interface CheckOptions extends ConfigOptions {
  all?: boolean;
  claims?: string[];
  base?: string;
  postMerge?: boolean;
  json?: boolean;
  allowDirty?: boolean;
  allowTrivialBase?: boolean;
  allowMissingServices?: boolean;
}

/**
 * Agent-friendly one-shot: run the selected claims and evaluate the gate.
 * It composes the existing commands; it does not change the trust model.
 */
export async function checkCommand(
  options: CheckOptions = {},
): Promise<number> {
  const { json, ...baseOptions } = options;
  const quiet = json === true;

  await runCommand({
    ...baseOptions,
    json: false,
    silent: quiet,
  });
  const exitCode = await gateCommand({
    ...baseOptions,
    silent: quiet,
  });

  if (json) {
    const { repoRoot, vouchDir } = resolveVouchDir(options);
    const paths = configPaths(repoRoot, vouchDir);
    const bundle = readBundle(paths.bundlePath).bundle;
    const gate = JSON.parse(readFileSync(paths.gatePath, "utf8")) as GateResult;
    console.log(JSON.stringify({ bundle, gate }, null, 2));
  }

  return exitCode;
}
