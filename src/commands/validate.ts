import pc from "../core/colors.js";
import { validateConfig, type ConfigOptions } from "../core/config.js";
import { displayPath } from "../core/paths.js";

export function validateCommand(options: ConfigOptions = {}): number {
  const { config, issues } = validateConfig(options);

  if (issues.length > 0) {
    console.error(pc.red("Vouch configuration is invalid:"));
    for (const issue of issues) {
      console.error(pc.red(`  - ${issue}`));
    }
    return 2;
  }

  if (!config) {
    console.error(pc.red("Vouch configuration could not be loaded."));
    return 2;
  }

  const selected = new Set(config.changeFile.claims);
  const withCalibration = config.claimsFile.claims.filter(
    (claim) => claim.calibration !== undefined,
  ).length;

  console.log(pc.green("Vouch configuration is valid."));
  console.log(
    `  task file:   ${displayPath(config.repoRoot, config.changePath)}`,
  );
  console.log(`  claims:      ${config.claimsFile.claims.length}`);
  console.log(`  selected:    ${selected.size}`);
  console.log(
    `  calibration: ${withCalibration} configured (run \`vouch run\` to execute)`,
  );
  console.log(`  waivers:     ${config.waiversFile.waivers.length}`);
  console.log(`  scope:       ${config.changeFile.scope.allow.join(", ")}`);
  return 0;
}
