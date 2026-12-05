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
}

const parseCalibrationExpectation: Parser<CalibrationExpectation> = (
  value,
  path,
  context,
) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;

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

  if (code === INVALID || summaryContains === INVALID) return INVALID;

  return {
    ...optionalField("code", code),
    ...optionalField("summary_contains", summaryContains),
  };
};

export const CalibrationExpectationSchema = defineSchema<CalibrationExpectation>(
  parseCalibrationExpectation,
);

export interface CalibrationCase {
  name: string;
  bad: string;
  expect?: CalibrationExpectation;
}

const parseCalibrationCase: Parser<CalibrationCase> = (value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;

  const name = expectString(record.name, [...path, "name"], context, {
    min: 1,
    minMessage: "calibration case name is required",
  });
  const bad = expectString(record.bad, [...path, "bad"], context, {
    min: 1,
    minMessage: "calibration case fixture is required",
  });
  const expectation = optionalValue(
    record.expect,
    [...path, "expect"],
    context,
    parseCalibrationExpectation,
  );

  if (name === INVALID || bad === INVALID || expectation === INVALID) {
    return INVALID;
  }

  return {
    name,
    bad,
    ...optionalField("expect", expectation),
  };
};

export const CalibrationCaseSchema = defineSchema<CalibrationCase>(
  parseCalibrationCase,
);

export interface Calibration {
  good: string;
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

  const good = expectString(record.good, [...path, "good"], context, {
    min: 1,
    minMessage: "calibration.good is required",
  });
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

  return {
    good,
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

const parseClaimSource: Parser<ClaimSource> = (value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;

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
  const hash = optionalValue(
    record.hash,
    [...path, "hash"],
    context,
    (entry, entryPath, entryContext) =>
      expectString(entry, entryPath, entryContext, {
        pattern: HASH_PATTERN,
        patternMessage: "source hash must be sha256:<hex>",
      }),
  );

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
    ...optionalField("hash", hash),
  };
};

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

  const source = parseClaimSource(value, path, context);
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

export interface Claim {
  id: ClaimId;
  statement: string;
  severity: Severity;
  owner: ClaimOwner;
  always_run: boolean;
  check: string;
  timeout_seconds: number;
  calibration?: Calibration;
  source?: ClaimSource;
  statement_source?: ClaimSource;
  sources?: ClaimEvidenceSource[];
  supersedes?: ClaimId[];
  artifacts: string[];
  tags: string[];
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

const parseClaim: Parser<Claim> = (value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;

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
  const severity = withDefault(
    record.severity,
    [...path, "severity"],
    context,
    (entry, entryPath, entryContext) =>
      expectEnum(entry, entryPath, entryContext, SEVERITIES),
    "high",
  );
  const owner = withDefault(
    record.owner,
    [...path, "owner"],
    context,
    (entry, entryPath, entryContext) =>
      expectEnum(entry, entryPath, entryContext, CLAIM_OWNERS),
    "human",
  );
  const alwaysRun = withDefault(
    record.always_run,
    [...path, "always_run"],
    context,
    expectBoolean,
    false,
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

  if (
    id === INVALID ||
    statement === INVALID ||
    severity === INVALID ||
    owner === INVALID ||
    alwaysRun === INVALID ||
    check === INVALID ||
    timeout === INVALID ||
    calibration === INVALID ||
    source === INVALID ||
    statementSource === INVALID ||
    sources === INVALID ||
    supersedes === INVALID ||
    artifacts === INVALID ||
    tags === INVALID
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
    ...optionalField("calibration", calibration),
    ...optionalField("source", source),
    ...optionalField("statement_source", statementSource),
    ...optionalField("sources", sources),
    ...optionalField("supersedes", supersedes),
    artifacts,
    tags,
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
