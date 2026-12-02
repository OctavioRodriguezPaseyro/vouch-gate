import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(dirname(here));
const strict = process.argv.includes("--strict");
const keep = process.argv.includes("--keep");
const packageJson = JSON.parse(
  readFileSync(join(root, "package.json"), "utf8"),
);

const mutantsDir = keep
  ? join(
      root,
      "bench",
      "mutation-fixtures",
      new Date().toISOString().replace(/[:.]/g, "-"),
    )
  : mkdtempSync(join(tmpdir(), "vouch-mutants-"));
if (keep) mkdirSync(mutantsDir, { recursive: true });

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

const clone = (value) => structuredClone(value);

const roles = join(root, "bench", "sandbox");
const reconciliation = join(root, "examples", "reconciliation");

const targets = [
  {
    id: "role-integrity",
    check: join(roles, ".vouch/checks/role-integrity.mjs"),
    good: join(roles, "data/roles.json"),
    mutations: [
      {
        id: "missing-id",
        category: "semantic",
        description: "A role has no id.",
        expect: "fail",
        reason: { type: "code", value: "ROLE_ID_MISSING" },
        apply(data) {
          delete data[2].id;
          return data;
        },
      },
      {
        id: "blank-id",
        category: "semantic",
        description: "A role id is whitespace only.",
        expect: "fail",
        reason: { type: "code", value: "ROLE_ID_MISSING" },
        apply(data) {
          data[2].id = "   ";
          return data;
        },
      },
      {
        id: "duplicate-id",
        category: "semantic",
        description: "Two roles share an id.",
        expect: "fail",
        reason: { type: "code", value: "ROLE_ID_DUPLICATE" },
        apply(data) {
          data[1].id = data[0].id;
          return data;
        },
      },
      {
        id: "invalid-date-format",
        category: "semantic",
        description: "validFrom uses a non-ISO format.",
        expect: "fail",
        reason: { type: "code", value: "ROLE_DATE_INVALID" },
        apply(data) {
          data[2].validFrom = "2020/01/01";
          return data;
        },
      },
      {
        id: "impossible-calendar-date",
        category: "semantic",
        description: "validFrom is ISO-shaped but not a real date.",
        expect: "fail",
        reason: { type: "code", value: "ROLE_DATE_INVALID" },
        apply(data) {
          data[2].validFrom = "2020-13-99";
          return data;
        },
      },
      {
        id: "missing-precision",
        category: "semantic",
        description: "A role has no declared precision.",
        expect: "fail",
        reason: { type: "code", value: "ROLE_PRECISION_MISSING" },
        apply(data) {
          delete data[2].precision;
          return data;
        },
      },
      {
        id: "missing-source",
        category: "semantic",
        description: "A role has no source.",
        expect: "fail",
        reason: { type: "code", value: "ROLE_SOURCE_MISSING" },
        apply(data) {
          delete data[2].source;
          return data;
        },
      },
      {
        id: "malformed-json",
        category: "syntax",
        description: "The fixture is not valid JSON.",
        expect: "error",
        raw: "{ this is not json",
      },
    ],
  },
  {
    id: "reconciliation",
    check: join(reconciliation, ".vouch/checks/reconcile.mjs"),
    good: join(reconciliation, ".vouch/fixtures/good.json"),
    mutations: [
      {
        id: "dashboard-total-mismatch",
        category: "semantic",
        description: "Dashboard total does not match the source sum.",
        expect: "fail",
        reason: { type: "code", value: "TOTAL_MISMATCH" },
        apply(data) {
          data.dashboard.total = 101;
          return data;
        },
      },
      {
        id: "empty-source",
        category: "semantic",
        description: "Source is empty while the dashboard reports a total.",
        expect: "fail",
        reason: { type: "code", value: "SOURCE_EMPTY" },
        apply(data) {
          data.source = [];
          return data;
        },
      },
      {
        id: "missing-dashboard-total",
        category: "structural",
        description: "The dashboard total field is missing.",
        expect: "fail",
        reason: { type: "code", value: "INVALID_INPUT" },
        apply(data) {
          delete data.dashboard.total;
          return data;
        },
      },
      {
        id: "source-row-missing-amount",
        category: "structural",
        description: "A source row has no amount.",
        expect: "fail",
        reason: { type: "code", value: "INVALID_INPUT" },
        apply(data) {
          delete data.source[0].amount;
          return data;
        },
      },
      {
        id: "malformed-json",
        category: "syntax",
        description: "The fixture is not valid JSON.",
        expect: "error",
        raw: "{ this is not json",
      },
    ],
  },
];

function runCheck(check, fixturePath) {
  const resultFile = join(
    mutantsDir,
    `result-${Math.random().toString(36).slice(2)}.json`,
  );
  const result = spawnSync(process.execPath, [check], {
    env: {
      ...process.env,
      VOUCH_FIXTURE: fixturePath,
      VOUCH_RESULT_FILE: resultFile,
      VOUCH_MODE: "normal",
    },
    encoding: "utf8",
    timeout: 30_000,
  });

  if (existsSync(resultFile)) {
    try {
      const parsed = JSON.parse(readFileSync(resultFile, "utf8"));
      rmSync(resultFile, { force: true });
      return {
        status: parsed.status ?? "error",
        code: typeof parsed.code === "string" ? parsed.code : undefined,
        summary: parsed.summary ?? "",
        details: parsed.details,
      };
    } catch {
      return { status: "error", summary: "invalid check result JSON" };
    }
  }

  return {
    status: "error",
    summary:
      result.stderr?.trim() ||
      result.stdout?.trim() ||
      "check did not return JSON",
  };
}

function verifyReason(reason, result) {
  if (reason.type === "code") return result.code === reason.value;
  if (reason.type === "predicate") return reason.verify(result);
  if (reason.type === "substring") {
    const errors = Array.isArray(result.details?.errors)
      ? result.details.errors
      : [];
    return (
      errors.some((item) => String(item).includes(reason.value)) ||
      String(result.summary).includes(reason.value)
    );
  }
  return false;
}

const records = [];
for (const target of targets) {
  const original = readFileSync(target.good, "utf8");
  const checkText = readFileSync(target.check, "utf8");
  const base = JSON.parse(original);

  for (const mutation of target.mutations) {
    const mutated =
      mutation.raw ?? JSON.stringify(mutation.apply(clone(base)), null, 2);
    const fixturePath = join(mutantsDir, `${target.id}-${mutation.id}.json`);
    writeFileSync(fixturePath, mutated);
    const storedMutant = readFileSync(fixturePath, "utf8");
    const mutatedHashVerified = sha256(storedMutant) === sha256(mutated);
    const result = runCheck(target.check, fixturePath);

    let outcome;
    let reasonVerified = false;
    if (mutation.expect === "error") {
      outcome =
        result.status === "error" ? "expected_error" : "unexpected_pass";
    } else if (result.status === "error") {
      outcome = "error";
    } else if (result.status === "pass") {
      outcome = "escaped";
    } else if (result.status === "fail") {
      reasonVerified = verifyReason(mutation.reason, result);
      outcome = reasonVerified ? "detected" : "detected_unverified_reason";
    } else {
      outcome = "indeterminate";
    }
    if (!mutatedHashVerified) {
      reasonVerified = false;
      outcome = "generator_error";
    }

    records.push({
      harness_version: packageJson.version,
      target: target.id,
      mutation: mutation.id,
      category: mutation.category,
      description: mutation.description,
      expected: mutation.expect,
      expected_reason: mutation.reason
        ? (mutation.reason.value ?? mutation.reason.name)
        : null,
      reason_method: mutation.reason?.type ?? null,
      expected_code:
        mutation.reason?.type === "code" ? mutation.reason.value : null,
      observed_code: result.code ?? null,
      check: target.check.replace(`${root}/`, ""),
      check_sha256: `sha256:${sha256(checkText)}`,
      fixture: target.good.replace(`${root}/`, ""),
      fixture_sha256: `sha256:${sha256(original)}`,
      mutated_sha256: `sha256:${sha256(mutated)}`,
      mutated_hash_verified: mutatedHashVerified,
      fixture_hash_verified:
        sha256(original) === sha256(readFileSync(target.good, "utf8")),
      mutated_fixture: mutated,
      observed_status: result.status,
      observed_summary: result.summary,
      observed_details: result.details,
      reason_verified: reasonVerified,
      outcome,
    });
  }
}

const summary = {};
for (const record of records) {
  const key = `${record.target}:${record.category}`;
  summary[key] ??= {
    generated: 0,
    executed: 0,
    rejected: 0,
    expected_reason: 0,
    escaped: 0,
    error: 0,
    unverified: 0,
  };
  const row = summary[key];
  row.generated += 1;
  if (record.observed_status !== "error") row.executed += 1;
  if (record.observed_status === "fail") row.rejected += 1;
  if (record.reason_verified) row.expected_reason += 1;
  if (record.outcome === "escaped") row.escaped += 1;
  if (record.observed_status === "error") row.error += 1;
  if (record.outcome === "detected_unverified_reason") row.unverified += 1;
}

const jsonPath = join(root, "bench", "mutation-results.json");
writeFileSync(
  jsonPath,
  `${JSON.stringify(
    {
      generated_at: new Date().toISOString(),
      harness_version: packageJson.version,
      protocol_version: "1",
      node_version: process.version,
      platform: process.platform,
      arch: process.arch,
      lockfile_sha256: `sha256:${sha256(readFileSync(join(root, "package-lock.json"), "utf8"))}`,
      strict,
      summary,
      records,
    },
    null,
    2,
  )}\n`,
);

const lines = [
  "# Input mutation results",
  "",
  "Generated against the sandbox and reconciliation example. Each mutation records the",
  "check hash, fixture hash, mutated fixture, expected reason, and observed result.",
  "",
  "| Target / class | Generated | Executed | Rejected | Rejected for expected reason | Escaped | Error | Unverified reason |",
  "|---|---:|---:|---:|---:|---:|---:|---:|",
];
for (const [key, row] of Object.entries(summary).sort()) {
  lines.push(
    `| ${key} | ${row.generated} | ${row.executed} | ${row.rejected} | ${row.expected_reason} | ${row.escaped} | ${row.error} | ${row.unverified} |`,
  );
}
lines.push("", "## Individual results", "");
lines.push(
  "| Target | Mutation | Class | Expected | Observed | Reason verified | Outcome |",
);
lines.push("|---|---|---|---|---|---|---|");
for (const record of records) {
  lines.push(
    `| ${record.target} | ${record.mutation} | ${record.category} | ${record.expected} | ${record.observed_status} | ${record.reason_verified ? "yes" : "no"} | ${record.outcome} |`,
  );
}
lines.push("");
lines.push(
  "`escaped` means the check passed a fixture that should have failed. `unverified` means the check failed but not for the expected reason. `error` is not counted as detection.",
);
lines.push("");

const mdPath = join(root, "bench", "mutation-results.md");
writeFileSync(mdPath, `${lines.join("\n")}\n`);

const bad = records.filter(
  (record) =>
    record.outcome === "escaped" ||
    record.outcome === "detected_unverified_reason" ||
    record.outcome === "error",
);
console.log(lines.join("\n"));
console.log(`Wrote ${mdPath}`);
console.log(`Wrote ${jsonPath}`);
if (keep) console.log(`Kept mutants in ${mutantsDir}`);
else rmSync(mutantsDir, { recursive: true, force: true });

if (strict && bad.length > 0) {
  console.error(`${bad.length} mutation(s) escaped or were not verified.`);
  process.exit(1);
}
