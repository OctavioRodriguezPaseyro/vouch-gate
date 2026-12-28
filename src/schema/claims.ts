import {
  anyOf,
  defineSchema,
  expectArray,
  expectBoolean,
  expectEnum,
  expectLiteral,
  expectNumber,
  expectRecord,
  expectString,
  INVALID,
  optionalField,
  optionalValue,
  rejectUnknownKeys,
  withDefault,
  type Parser,
} from "./validate.js";

export type Severity = "blocker" | "high" | "medium" | "low";
export type ClaimOwner = "human" | "agent";
export type ClaimSourceKind =
  | "catalog"
  | "test"
  | "adr"
  | "manual"
  | "code"
  | "schema"
  | "migration"
  | "openapi"
  | "contract"
  | "ci";
export type ClaimSourceRelation =
  | "derived_from"
  | "verified_by"
  | "implemented_in";

const SEVERITIES = ["blocker", "high", "medium", "low"] as const;
const CLAIM_OWNERS = ["human", "agent"] as const;
const CLAIM_SOURCE_KINDS = [
  "catalog",
  "test",
  "adr",
  "manual",
  "code",
  "schema",
  "migration",
  "openapi",
  "contract",
  "ci",
] as const;
const CLAIM_SOURCE_RELATIONS = [
  "derived_from",
  "verified_by",
  "implemented_in",
] as const;
const CLAIM_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/;
const HASH_PATTERN = /^sha256:[a-f0-9]{64}$/;

export const SeveritySchema = defineSchema<Severity>((value, path, context) =>
  expectEnum(value, path, context, SEVERITIES),
);

export const ClaimOwnerSchema = defineSchema<ClaimOwner>(
  (value, path, context) => expectEnum(value, path, context, CLAIM_OWNERS),
);

export const ClaimSourceKindSchema = defineSchema<ClaimSourceKind>(
  (value, path, context) =>
    expectEnum(value, path, context, CLAIM_SOURCE_KINDS),
);

export const ClaimSourceRelationSchema = defineSchema<ClaimSourceRelation>(
  (value, path, context) =>
    expectEnum(value, path, context, CLAIM_SOURCE_RELATIONS),
);

export interface CalibrationExpectation {
  code?: string;
  summary_contains?: string;
  failing?: string[];
  allow_extra?: boolean;
}

const parseCalibrationExpectation: Parser<CalibrationExpectation> = (
  value,
  path,
  context,
) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(
    record,
    ["code", "summary_contains", "failing", "allow_extra"],
    path,
    context,
  );

  const code = optionalValue(
    record.code,
    [...path, "code"],
    context,
    (entry, entryPath, entryContext) =>
      expectString(entry, entryPath, entryContext, { min: 1 }),
  );
  const summaryContains = optionalValue(
    record.summary_contains,
    [...path, "summary_contains"],
    context,
    (entry, entryPath, entryContext) =>
      expectString(entry, entryPath, entryContext, { min: 1 }),
  );
  const failing = optionalValue(
    record.failing,
    [...path, "failing"],
    context,
    (entry, entryPath, entryContext) =>
      expectArray(
        entry,
        entryPath,
        entryContext,
        (item, itemPath, itemContext) =>
          expectString(item, itemPath, itemContext, { min: 1 }),
        {
          min: 1,
          minMessage: "expect.failing must contain at least one test name",
        },
      ),
  );

  const allowExtra = optionalValue(
    record.allow_extra,
    [...path, "allow_extra"],
    context,
    expectBoolean,
  );

  if (
    code === INVALID ||
    summaryContains === INVALID ||
    failing === INVALID ||
    allowExtra === INVALID
  ) {
    return INVALID;
  }
  if (allowExtra === true && failing === undefined) {
    context.add(
      [...path, "allow_extra"],
      "allow_extra requires expect.failing",
    );
    return INVALID;
  }

  return {
    ...optionalField("code", code),
    ...optionalField("summary_contains", summaryContains),
    ...optionalField("failing", failing),
    ...optionalField("allow_extra", allowExtra),
  };
};

export const CalibrationExpectationSchema = defineSchema<CalibrationExpectation>(
  parseCalibrationExpectation,
);

export type CalibrationMutant =
  | { revert: string; paths: string[] }
  | { patch: string };

const parseCalibrationMutant: Parser<CalibrationMutant> = (
  value,
  path,
  context,
) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(record, ["revert", "paths", "patch"], path, context);

  const revert = optionalValue(
    record.revert,
    [...path, "revert"],
    context,
    (entry, entryPath, entryContext) =>
      expectString(entry, entryPath, entryContext, { min: 1 }),
  );
  const paths = optionalValue(
    record.paths,
    [...path, "paths"],
    context,
    (entry, entryPath, entryContext) =>
      expectArray(
        entry,
        entryPath,
        entryContext,
        (item, itemPath, itemContext) =>
          expectString(item, itemPath, itemContext, { min: 1 }),
        { min: 1, minMessage: "mutant.paths must contain at least one path" },
      ),
  );
  const patch = optionalValue(
    record.patch,
    [...path, "patch"],
    context,
    (entry, entryPath, entryContext) =>
      expectString(entry, entryPath, entryContext, { min: 1 }),
  );

  if (revert === INVALID || paths === INVALID || patch === INVALID) {
    return INVALID;
  }

  const hasRevert = revert !== undefined || paths !== undefined;
  if (patch !== undefined && hasRevert) {
    context.add(
      path,
      "mutant must define either revert/paths or patch, not both",
    );
    return INVALID;
  }
  if (patch !== undefined) return { patch };
  if (revert !== undefined && paths !== undefined) return { revert, paths };

  context.add(path, "mutant must define patch or revert with paths");
  return INVALID;
};

export const CalibrationMutantSchema =
  defineSchema<CalibrationMutant>(parseCalibrationMutant);

export interface CalibrationCase {
  name: string;
  bad?: string;
  mutant?: CalibrationMutant;
  expect?: CalibrationExpectation;
}

const parseCalibrationCase: Parser<CalibrationCase> = (value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(record, ["name", "bad", "mutant", "expect"], path, context);

  const name = expectString(record.name, [...path, "name"], context, {
    min: 1,
    minMessage: "calibration case name is required",
  });
  const bad = optionalValue(
    record.bad,
    [...path, "bad"],
    context,
    (entry, entryPath, entryContext) =>
      expectString(entry, entryPath, entryContext, { min: 1 }),
  );
  const mutant = optionalValue(
    record.mutant,
    [...path, "mutant"],
    context,
    parseCalibrationMutant,
  );
  const expectation = optionalValue(
    record.expect,
    [...path, "expect"],
    context,
    parseCalibrationExpectation,
  );

  if (
    name === INVALID ||
    bad === INVALID ||
    mutant === INVALID ||
    expectation === INVALID
  ) {
    return INVALID;
  }
  if (bad !== undefined && mutant !== undefined) {
    context.add(
      path,
      "calibration case must define either bad or mutant, not both",
    );
    return INVALID;
  }
  if (bad === undefined && mutant === undefined) {
    context.add(path, "calibration case must define bad or mutant");
    return INVALID;
  }

  return {
    name,
    ...optionalField("bad", bad),
    ...optionalField("mutant", mutant),
    ...optionalField("expect", expectation),
  };
};

export const CalibrationCaseSchema = defineSchema<CalibrationCase>(
  parseCalibrationCase,
);

export interface Calibration {
  good?: string;
  bad?: string | string[];
  cases: CalibrationCase[];
  runs: number;
}

const parseNonEmptyString: Parser<string> = (value, path, context) =>
  expectString(value, path, context, { min: 1 });

const parseBadFixture: Parser<string | string[]> = (value, path, context) =>
  anyOf<string | string[]>(value, path, context, [
    parseNonEmptyString,
    (entry, entryPath, entryContext) =>
      expectArray(
        entry,
        entryPath,
        entryContext,
        parseNonEmptyString,
        { min: 1 },
      ),
  ]);

const parseCalibration: Parser<Calibration> = (value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(record, ["good", "bad", "cases", "runs"], path, context);

  const good = optionalValue(
    record.good,
    [...path, "good"],
    context,
    (entry, entryPath, entryContext) =>
      expectString(entry, entryPath, entryContext, { min: 1 }),
  );
  const bad = optionalValue(
    record.bad,
    [...path, "bad"],
    context,
    parseBadFixture,
  );
  const cases = withDefault(
    record.cases,
    [...path, "cases"],
    context,
    (entry, entryPath, entryContext) =>
      expectArray(entry, entryPath, entryContext, parseCalibrationCase),
    () => [],
  );
  const runs = withDefault(
    record.runs,
    [...path, "runs"],
    context,
    (entry, entryPath, entryContext) =>
      expectNumber(entry, entryPath, entryContext, {
        integer: true,
        min: 1,
        max: 10,
      }),
    1,
  );

  if (good === INVALID || bad === INVALID || cases === INVALID || runs === INVALID) {
    return INVALID;
  }
  if (bad === undefined && cases.length === 0) {
    context.add(
      [...path, "cases"],
      "calibration.bad or calibration.cases is required",
    );
    return INVALID;
  }
  if (good === undefined && !cases.some((item) => item.mutant)) {
    context.add(
      [...path, "good"],
      "calibration.good is required unless a mutant case provides the baseline",
    );
    return INVALID;
  }

  return {
    ...optionalField("good", good),
    ...optionalField("bad", bad),
    cases,
    runs,
  };
};

export const CalibrationSchema = defineSchema<Calibration>(parseCalibration);

export interface ClaimSource {
  kind: ClaimSourceKind;
  path: string;
  locator?: string;
  hash?: string;
}

function parseClaimSourceFields(
  value: unknown,
  path: Parameters<Parser<ClaimSource>>[1],
  context: Parameters<Parser<ClaimSource>>[2],
  extraKeys: string[] = [],
): ClaimSource | typeof INVALID {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(
    record,
    ["kind", "path", "locator", "hash", ...extraKeys],
    path,
    context,
  );

  const kind = withDefault(
    record.kind,
    [...path, "kind"],
    context,
    (entry, entryPath, entryContext) =>
      expectEnum(entry, entryPath, entryContext, CLAIM_SOURCE_KINDS),
    "manual",
  );
  const sourcePath = expectString(record.path, [...path, "path"], context, {
    min: 1,
  });
  const locator = optionalValue(
    record.locator,
    [...path, "locator"],
    context,
    (entry, entryPath, entryContext) =>
      expectString(entry, entryPath, entryContext),
  );
  const hash = expectString(record.hash, [...path, "hash"], context, {
    pattern: HASH_PATTERN,
    patternMessage: "source hash must be sha256:<hex>",
  });

  if (
    kind === INVALID ||
    sourcePath === INVALID ||
    locator === INVALID ||
    hash === INVALID
  ) {
    return INVALID;
  }

  return {
    kind,
    path: sourcePath,
    ...optionalField("locator", locator),
    hash,
  };
}

const parseClaimSource: Parser<ClaimSource> = (value, path, context) =>
  parseClaimSourceFields(value, path, context);

export const ClaimSourceSchema = defineSchema<ClaimSource>(parseClaimSource);

export interface ClaimEvidenceSource extends ClaimSource {
  relation: ClaimSourceRelation;
}

const parseClaimEvidenceSource: Parser<ClaimEvidenceSource> = (
  value,
  path,
  context,
) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;

  const source = parseClaimSourceFields(value, path, context, ["relation"]);
  const relation = expectEnum(
    record.relation,
    [...path, "relation"],
    context,
    CLAIM_SOURCE_RELATIONS,
  );

  if (source === INVALID || relation === INVALID) return INVALID;
  return { ...source, relation };
};

export const ClaimEvidenceSourceSchema = defineSchema<ClaimEvidenceSource>(
  parseClaimEvidenceSource,
);

export type ClaimId = string;

export const ClaimIdSchema = defineSchema<ClaimId>((value, path, context) =>
  expectString(value, path, context, {
    min: 1,
    pattern: CLAIM_ID_PATTERN,
    patternMessage: "claim id must be a stable slug",
  }),
);

export type RetryStatus = "fail" | "error";

export interface ClaimRetry {
  attempts: number;
  required_passes: number;
  on: RetryStatus[];
}

const RETRY_STATUSES = ["fail", "error"] as const;

const parseRetry: Parser<ClaimRetry> = (value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(
    record,
    ["attempts", "required_passes", "on"],
    path,
    context,
  );

  const attempts = expectNumber(record.attempts, [...path, "attempts"], context, {
    integer: true,
    min: 1,
    max: 10,
  });
  const requiredPasses = expectNumber(
    record.required_passes,
    [...path, "required_passes"],
    context,
    { integer: true, min: 1, max: 10 },
  );
  const on = expectArray(
    record.on,
    [...path, "on"],
    context,
    (entry, entryPath, entryContext) =>
      expectEnum(entry, entryPath, entryContext, RETRY_STATUSES),
    { min: 1, minMessage: "retry.on must contain at least one status" },
  );

  if (
    attempts === INVALID ||
    requiredPasses === INVALID ||
    on === INVALID
  ) {
    return INVALID;
  }
  if (requiredPasses > attempts) {
    context.add(
      [...path, "required_passes"],
      "required_passes cannot exceed attempts",
    );
    return INVALID;
  }
  return { attempts, required_passes: requiredPasses, on };
};

export interface Claim {
  id: ClaimId;
  statement: string;
  severity: Severity;
  owner: ClaimOwner;
  always_run: boolean;
  check: string;
  timeout_seconds: number;
  retry?: ClaimRetry;
  calibration?: Calibration;
  source?: ClaimSource;
  statement_source?: ClaimSource;
  sources?: ClaimEvidenceSource[];
  supersedes?: ClaimId[];
  artifacts: string[];
  tags: string[];
  env?: Record<string, string>;
  requires_services?: string[];
}

const parseClaimIdArray: Parser<ClaimId[]> = (value, path, context) =>
  expectArray(value, path, context, (entry, entryPath, entryContext) =>
    expectString(entry, entryPath, entryContext, {
      min: 1,
      pattern: CLAIM_ID_PATTERN,
      patternMessage: "claim id must be a stable slug",
    }),
  );

const parseStringArray: Parser<string[]> = (value, path, context) =>
  expectArray(value, path, context, parseNonEmptyString);

const ENV_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

const parseEnv: Parser<Record<string, string>> = (value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;

  const env: Record<string, string> = {};
  for (const [key, entry] of Object.entries(record)) {
    if (!ENV_NAME_PATTERN.test(key)) {
      context.add([...path, key], "invalid environment variable name");
      return INVALID;
    }
    const parsed = expectString(entry, [...path, key], context);
    if (parsed === INVALID) return INVALID;
    env[key] = parsed;
  }
  return env;
};

const parseClaim: Parser<Claim> = (value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(
    record,
    [
      "id",
      "statement",
      "severity",
      "owner",
      "always_run",
      "check",
      "timeout_seconds",
      "retry",
      "calibration",
      "source",
      "statement_source",
      "sources",
      "supersedes",
      "artifacts",
      "tags",
      "env",
      "requires_services",
    ],
    path,
    context,
  );

  const id = expectString(record.id, [...path, "id"], context, {
    min: 1,
    pattern: CLAIM_ID_PATTERN,
    patternMessage: "claim id must be a stable slug",
  });
  const statement = expectString(record.statement, [...path, "statement"], context, {
    min: 10,
    minMessage:
      "statement must be falsifiable and specific (at least 10 characters)",
  });
  const severity = expectEnum(
    record.severity,
    [...path, "severity"],
    context,
    SEVERITIES,
  );
  const owner = expectEnum(
    record.owner,
    [...path, "owner"],
    context,
    CLAIM_OWNERS,
  );
  const alwaysRun = expectBoolean(
    record.always_run,
    [...path, "always_run"],
    context,
  );
  const check = expectString(record.check, [...path, "check"], context, {
    min: 1,
    minMessage: "check command is required",
  });
  const timeout = withDefault(
    record.timeout_seconds,
    [...path, "timeout_seconds"],
    context,
    (entry, entryPath, entryContext) =>
      expectNumber(entry, entryPath, entryContext, {
        integer: true,
        min: 1,
        max: 3600,
      }),
    120,
  );
  const retry = optionalValue(
    record.retry,
    [...path, "retry"],
    context,
    parseRetry,
  );
  const calibration = optionalValue(
    record.calibration,
    [...path, "calibration"],
    context,
    parseCalibration,
  );
  const source = optionalValue(
    record.source,
    [...path, "source"],
    context,
    parseClaimSource,
  );
  const statementSource = optionalValue(
    record.statement_source,
    [...path, "statement_source"],
    context,
    parseClaimSource,
  );
  const sources = optionalValue(
    record.sources,
    [...path, "sources"],
    context,
    (entry, entryPath, entryContext) =>
      expectArray(
        entry,
        entryPath,
        entryContext,
        parseClaimEvidenceSource,
      ),
  );
  const supersedes = optionalValue(
    record.supersedes,
    [...path, "supersedes"],
    context,
    parseClaimIdArray,
  );
  const artifacts = withDefault(
    record.artifacts,
    [...path, "artifacts"],
    context,
    parseStringArray,
    () => [],
  );
  const tags = withDefault(
    record.tags,
    [...path, "tags"],
    context,
    parseStringArray,
    () => [],
  );
  const env = optionalValue(
    record.env,
    [...path, "env"],
    context,
    parseEnv,
  );
  const requiresServices = optionalValue(
    record.requires_services,
    [...path, "requires_services"],
    context,
    parseStringArray,
  );

  if (
    id === INVALID ||
    statement === INVALID ||
    severity === INVALID ||
    owner === INVALID ||
    alwaysRun === INVALID ||
    check === INVALID ||
    timeout === INVALID ||
    retry === INVALID ||
    calibration === INVALID ||
    source === INVALID ||
    statementSource === INVALID ||
    sources === INVALID ||
    supersedes === INVALID ||
    artifacts === INVALID ||
    tags === INVALID ||
    env === INVALID ||
    requiresServices === INVALID
  ) {
    return INVALID;
  }

  return {
    id,
    statement,
    severity,
    owner,
    always_run: alwaysRun,
    check,
    timeout_seconds: timeout,
    ...optionalField("retry", retry),
    ...optionalField("calibration", calibration),
    ...optionalField("source", source),
    ...optionalField("statement_source", statementSource),
    ...optionalField("sources", sources),
    ...optionalField("supersedes", supersedes),
    artifacts,
    tags,
    ...optionalField("env", env),
    ...optionalField("requires_services", requiresServices),
  };
};

export const ClaimSchema = defineSchema<Claim>(parseClaim);

export interface ClaimsFile {
  version: 1;
  claims: Claim[];
}

export const ClaimsFileSchema = defineSchema<ClaimsFile>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["version", "claims"], path, context);

    const version = expectLiteral(
      record.version,
      [...path, "version"],
      context,
      1,
    );
    const claims = expectArray(
      record.claims,
      [...path, "claims"],
      context,
      parseClaim,
      { min: 1, minMessage: "at least one claim is required" },
    );

    if (version === INVALID || claims === INVALID) return INVALID;

    const seen = new Set<string>();
    for (const [index, claim] of claims.entries()) {
      if (seen.has(claim.id)) {
        context.add(
          [...path, "claims", index, "id"],
          `duplicate claim id: ${claim.id}`,
        );
      }
      seen.add(claim.id);
    }

    return { version, claims };
  },
);
