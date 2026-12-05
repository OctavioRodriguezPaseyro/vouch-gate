import { isAbsolute, resolve } from "node:path";
import pc from "../core/colors.js";
import { loadConfig, type ConfigOptions } from "../core/config.js";
import { readBundle, verifyBundle } from "../core/bundle.js";
import { getHead } from "../core/git.js";

export interface VerifyOptions extends ConfigOptions {
  bundle?: string;
}

export async function verifyCommand(
  options: VerifyOptions = {},
): Promise<number> {
  const config = loadConfig(options);
  const bundlePath = options.bundle
    ? isAbsolute(options.bundle)
      ? options.bundle
      : resolve(config.repoRoot, options.bundle)
    : config.bundlePath;

  const { bundle, raw } = readBundle(bundlePath);
  const verification = verifyBundle(bundle, raw, config.repoRoot);
  const issues = [...verification.issues];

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
  console.log(`  bundle: ${bundle.bundle_id}`);
  console.log(`  commit: ${bundle.commit}`);
  console.log(`  claims: ${bundle.claims.length}`);
  return 0;
}
