import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type {
  Calibration,
  CalibrationCaseResult,
  CalibrationMutant,
  CalibrationResult,
  CalibrationStatus,
  Claim,
  EvidenceClaim,
} from "../schema/index.js";
import {
  createMutantWorktree,
  mutantDescription,
  MutantApplyError,
} from "./mutant.js";
import { getChangedFiles } from "./git.js";
import { runCheck, type RunCheckOptions, type RunContext } from "./runner.js";

export interface NormalizedCalibrationCase {
  name: string;
  kind: "fixture" | "mutant";
  path?: string;
  mutant?: CalibrationMutant;
  expectCode?: string;
  expectSummary?: string;
  expectFailing?: string[];
  expectAllowExtra?: boolean;
}

/**
 * Expand the legacy `bad: path` / `bad: [paths]` fields and the newer
 * `cases` list into one ordered list. The first case is kept in the
 * `bad` field of the evidence result for schema v1 compatibility.
 */
export function calibrationCases(
  calibration: Calibration,
): NormalizedCalibrationCase[] {
  const cases: NormalizedCalibrationCase[] = [];

  if (typeof calibration.bad === "string") {
    cases.push({ name: "bad", kind: "fixture", path: calibration.bad });
  } else if (Array.isArray(calibration.bad)) {
    calibration.bad.forEach((path, index) => {
      cases.push({ name: `bad-${index + 1}`, kind: "fixture", path });
    });
  }

  for (const item of calibration.cases) {
    cases.push({
      name: item.name,
      kind: item.mutant ? "mutant" : "fixture",
      ...(item.mutant ? { mutant: item.mutant } : { path: item.bad as string }),
      expectCode: item.expect?.code,
      expectSummary: item.expect?.summary_contains,
      expectFailing: item.expect?.failing,
      expectAllowExtra: item.expect?.allow_extra,
    });
  }

  return cases;
}

export async function runCalibration(
  claim: Claim,
  context: RunContext,
  normalResult?: EvidenceClaim,
): Promise<CalibrationResult | undefined> {
  const calibration = claim.calibration;
  if (!calibration) return undefined;

  const baseDir = resolve(
    context.artifactRoot,
    `calibration-${safeName(claim.id)}`,
  );
  const runs = calibration.runs;
  const good = calibration.good
    ? aggregateRuns(
        await runRepeated(
          claim,
          context,
          {
            mode: "calibration_good",
            fixture: resolve(context.repoRoot, calibration.good),
            artifactDir: resolve(baseDir, "good"),
          },
          runs,
        ),
        runs,
      )
    : (normalResult ?? missingNormalResult(claim));

  const cases: CalibrationCaseResult[] = [];
  for (const [index, item] of calibrationCases(calibration).entries()) {
    if (item.kind === "mutant" && item.mutant) {
      const description = mutantDescription(item.mutant);
      let worktree: Awaited<ReturnType<typeof createMutantWorktree>> | null =
        null;
      try {
        worktree = await createMutantWorktree(
          context.repoRoot,
          context.commit,
          item.mutant,
          join(context.vouchDir, "mutants"),
          context.vouchDir,
        );
        mkdirSync(baseDir, { recursive: true });
        const changedFilesPath = resolve(
          baseDir,
          `mutant-${index + 1}-${safeName(item.name)}-changed-files.txt`,
        );
        const changedFiles = await getChangedFiles(worktree.dir, context.base);
        writeFileSync(changedFilesPath, `${changedFiles.join("\n")}\n`);
        const result = aggregateRuns(
          await runRepeated(
            claim,
            {
              ...context,
              repoRoot: worktree.dir,
              changedFilesPath,
            },
            {
              mode: "calibration_mutant",
              mutant: worktree.description,
              artifactDir: resolve(
                baseDir,
                `mutant-${index + 1}-${safeName(item.name)}`,
              ),
            },
            runs,
          ),
          runs,
        );

        const reason = checkExpectedReason(result, item);
        cases.push({
          name: item.name,
          path: description,
          kind: "mutant",
          mutant: worktree.description,
          mutant_hash: worktree.mutantHash,
          status: result.status,
          code: result.code,
          expected_code: item.expectCode,
          reason_verified: reason.verified,
          summary: reason.note
            ? `${result.summary} (${reason.note})`
            : result.summary,
        });
      } catch (error) {
        const code =
          error instanceof MutantApplyError ? error.code : "MUTANT_ERROR";
        cases.push({
          name: item.name,
          path: description,
          kind: "mutant",
          mutant: description,
          status: "error",
          code,
          expected_code: item.expectCode,
          reason_verified: false,
          summary: `mutant could not be applied: ${error instanceof Error ? error.message : String(error)}`,
        });
      } finally {
        await worktree?.cleanup();
      }
      continue;
    }

    const fixturePath = item.path as string;
    const fixture = resolve(context.repoRoot, fixturePath);
    if (!existsSync(fixture)) {
      cases.push({
        name: item.name,
        path: fixturePath,
        kind: "fixture",
        status: "error",
        expected_code: item.expectCode,
        reason_verified: false,
        summary: "calibration fixture is missing",
      });
      continue;
    }

    const result = aggregateRuns(
      await runRepeated(
        claim,
        context,
        {
          mode: "calibration_bad",
          fixture,
          artifactDir: resolve(
            baseDir,
            `bad-${index + 1}-${safeName(item.name)}`,
          ),
        },
        runs,
      ),
      runs,
    );

    const reason = checkExpectedReason(result, item);
    cases.push({
      name: item.name,
      path: fixturePath,
      kind: "fixture",
      status: result.status,
      code: result.code,
      expected_code: item.expectCode,
      reason_verified: reason.verified,
      summary: reason.note
        ? `${result.summary} (${reason.note})`
        : result.summary,
    });
  }

  let status: CalibrationStatus;
  if (
    good.status === "error" ||
    cases.length === 0 ||
    cases.some((item) => item.status === "error")
  ) {
    status = "error";
  } else if (
    good.status !== "pass" ||
    cases.some((item) => item.status !== "fail")
  ) {
    status = "uncalibrated";
  } else if (cases.every((item) => item.reason_verified)) {
    status = "calibrated";
  } else {
    status = "unverified";
  }

  return {
    good: good.status,
    bad: cases[0]?.status ?? "error",
    status,
    cases,
    good_summary: good.summary,
    bad_summary: cases[0]?.summary,
  };
}

function missingNormalResult(claim: Claim): EvidenceClaim {
  return {
    id: claim.id,
    statement: claim.statement,
    severity: claim.severity,
    owner: claim.owner,
    status: "error",
    code: "CALIBRATION_BASELINE_MISSING",
    summary: "calibration needs a good fixture or the normal run result",
    duration_ms: 0,
    artifacts: [],
    missing_artifacts: [],
  };
}

function checkExpectedReason(
  result: {
    status: string;
    code?: string;
    summary: string;
    failing?: string[];
  },
  expected: NormalizedCalibrationCase,
): { verified: boolean; note?: string } {
  if (
    !expected.expectCode &&
    !expected.expectSummary &&
    !expected.expectFailing
  ) {
    return { verified: true };
  }
  if (result.status !== "fail") {
    return { verified: false, note: "expected the check to fail" };
  }
  if (expected.expectCode && result.code !== expected.expectCode) {
    return {
      verified: false,
      note: `expected code ${expected.expectCode}, got ${result.code ?? "(none)"}`,
    };
  }
  if (
    expected.expectSummary &&
    !result.summary.includes(expected.expectSummary)
  ) {
    return {
      verified: false,
      note: `summary does not contain ${expected.expectSummary}`,
    };
  }
  if (expected.expectFailing) {
    const observed = result.failing ?? [];
    const observedNames = new Set(observed.map(normalizeTestName));
    const expectedNames = new Set(
      expected.expectFailing.map(normalizeTestName),
    );
    const missing = expected.expectFailing.filter(
      (name) => !observedNames.has(normalizeTestName(name)),
    );
    const unexpected = expected.expectAllowExtra
      ? []
      : observed.filter((name) => !expectedNames.has(normalizeTestName(name)));
    if (missing.length > 0 || unexpected.length > 0) {
      return {
        verified: false,
        note: `expected failing [${expected.expectFailing.join(", ")}], observed [${observed.join(", ")}]`,
      };
    }
  }
  return { verified: true };
}

function normalizeTestName(name: string): string {
  return name
    .trim()
    .replace(/\s*>\s*/g, " ")
    .replace(/\s+/g, " ");
}

async function runRepeated(
  claim: Claim,
  context: RunContext,
  options: RunCheckOptions,
  runs: number,
): Promise<EvidenceClaim[]> {
  const baseArtifactDir = options.artifactDir;
  if (!baseArtifactDir) {
    throw new Error("calibration runs require an artifact directory");
  }

  const results: EvidenceClaim[] = [];
  for (let index = 0; index < runs; index++) {
    const artifactDir =
      index === 0 ? baseArtifactDir : `${baseArtifactDir}-run-${index + 1}`;
    results.push(await runCheck(claim, context, { ...options, artifactDir }));
  }
  return results;
}

function aggregateRuns(results: EvidenceClaim[], runs: number): EvidenceClaim {
  const first = results[0];
  if (!first) {
    throw new Error("calibration produced no runs");
  }
  if (results.length === 1) return first;

  const signatures = results.map(
    (result) => `${result.status}\u0000${result.code ?? ""}`,
  );
  const artifacts = dedupeArtifacts(
    results.flatMap((result) => result.artifacts),
  );
  const missing = [
    ...new Set(results.flatMap((result) => result.missing_artifacts)),
  ];
  const duration = results.reduce((sum, result) => sum + result.duration_ms, 0);

  if (new Set(signatures).size > 1) {
    const observed = results
      .map(
        (result) => `${result.status}${result.code ? `/${result.code}` : ""}`,
      )
      .join(", ");
    return {
      ...first,
      status: "error",
      code: "CALIBRATION_FLAKY",
      summary: `flaky across ${runs} runs: ${observed}`,
      duration_ms: duration,
      artifacts,
      missing_artifacts: missing,
    };
  }

  return {
    ...first,
    duration_ms: duration,
    artifacts,
    missing_artifacts: missing,
  };
}

function dedupeArtifacts(
  artifacts: EvidenceClaim["artifacts"],
): EvidenceClaim["artifacts"] {
  const seen = new Set<string>();
  return artifacts.filter((artifact) => {
    if (seen.has(artifact.path)) return false;
    seen.add(artifact.path);
    return true;
  });
}

function safeName(id: string): string {
  return id.replace(/[^A-Za-z0-9._-]/g, "_");
}
