import { loadBaseConfig, type ConfigOptions } from "../core/config.js";
import { diagnoseCiTrustBase, formatDoctor } from "../core/doctor.js";
import { resolveVouchDir } from "../core/paths.js";
import type { DoctorReport } from "../core/doctor.js";

export interface DoctorOptions extends ConfigOptions {
  json?: boolean;
  strict?: boolean;
}

export async function doctorCommand(
  options: DoctorOptions = {},
): Promise<number> {
  const { repoRoot } = resolveVouchDir(options);
  const config = loadBaseConfig({
    cwd: options.cwd,
    vouchDir: options.vouchDir,
  });
  const report: DoctorReport = await diagnoseCiTrustBase(config);

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatDoctor(report));
  }

  if (!options.strict) return 0;
  return report.diagnostics.some((item) => item.severity === "warning") ? 1 : 0;
}
