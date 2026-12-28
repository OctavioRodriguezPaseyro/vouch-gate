import {
  defineSchema,
  expectArray,
  expectEnum,
  expectLiteral,
  expectNumber,
  expectRecord,
  expectString,
  INVALID,
  rejectUnknownKeys,
  withDefault,
  type Parser,
} from "./validate.js";

export type WaiverKind = "claim" | "scope" | "budget";
export type WaiverBudget = "code" | "tests" | "docs";

export interface Waiver {
  id: string;
  kind?: WaiverKind;
  claim_id?: string;
  paths?: string[];
  budget?: WaiverBudget;
  commit?: string;
  max_files?: number;
  max_changed_lines?: number;
  reason: string;
  approver: string;
  created_at: string;
  expires_at: string;
}

export interface WaiversFile {
  version: 1;
  waivers: Waiver[];
}

export type WaiverStatus = "applied" | "unused";

export interface EvidenceWaiver extends Waiver {
  status: WaiverStatus;
}

const WAIVER_KINDS = ["claim", "scope", "budget"] as const;
const WAIVER_BUDGETS = ["code", "tests", "docs"] as const;
const EVIDENCE_WAIVER_STATUSES = ["applied", "unused"] as const;

const parseStringArray: Parser<string[]> = (value, path, context) =>
  expectArray(value, path, context, (entry, entryPath, entryContext) =>
    expectString(entry, entryPath, entryContext, { min: 1 }),
  );

const parsePositiveInteger: Parser<number> = (value, path, context) =>
  expectNumber(value, path, context, { integer: true, min: 1 });

const parseWaiver: Parser<Waiver> = (value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(
    record,
    [
      "id",
      "kind",
      "claim_id",
      "paths",
      "budget",
      "commit",
      "max_files",
      "max_changed_lines",
      "reason",
      "approver",
      "created_at",
      "expires_at",
    ],
    path,
    context,
  );

  const id = expectString(record.id, [...path, "id"], context, { min: 1 });
  const kind = withDefault(
    record.kind,
    [...path, "kind"],
    context,
    (entry, entryPath, entryContext) =>
      expectEnum(entry, entryPath, entryContext, WAIVER_KINDS),
    "claim" as WaiverKind,
  );
  const claimId = withDefault(
    record.claim_id,
    [...path, "claim_id"],
    context,
    (entry, entryPath, entryContext) =>
      expectString(entry, entryPath, entryContext, { min: 1 }),
    undefined,
  );
  const paths = withDefault(
    record.paths,
    [...path, "paths"],
    context,
    parseStringArray,
    undefined,
  );
  const budget = withDefault(
    record.budget,
    [...path, "budget"],
    context,
    (entry, entryPath, entryContext) =>
      expectEnum(entry, entryPath, entryContext, WAIVER_BUDGETS),
    undefined,
  );
  const commit = withDefault(
    record.commit,
    [...path, "commit"],
    context,
    (entry, entryPath, entryContext) =>
      expectString(entry, entryPath, entryContext, { min: 1 }),
    undefined,
  );
  const maxFiles = withDefault(
    record.max_files,
    [...path, "max_files"],
    context,
    parsePositiveInteger,
    undefined,
  );
  const maxChangedLines = withDefault(
    record.max_changed_lines,
    [...path, "max_changed_lines"],
    context,
    parsePositiveInteger,
    undefined,
  );
  const reason = expectString(record.reason, [...path, "reason"], context, {
    min: 1,
  });
  const approver = withDefault(
    record.approver,
    [...path, "approver"],
    context,
    (entry, entryPath, entryContext) =>
      expectString(entry, entryPath, entryContext),
    () => "",
  );
  const createdAt = expectString(
    record.created_at,
    [...path, "created_at"],
    context,
    { min: 1 },
  );
  const expiresAt = expectString(
    record.expires_at,
    [...path, "expires_at"],
    context,
    { min: 1 },
  );

  if (
    id === INVALID ||
    kind === INVALID ||
    claimId === INVALID ||
    paths === INVALID ||
    budget === INVALID ||
    commit === INVALID ||
    maxFiles === INVALID ||
    maxChangedLines === INVALID ||
    reason === INVALID ||
    approver === INVALID ||
    createdAt === INVALID ||
    expiresAt === INVALID
  ) {
    return INVALID;
  }

  return {
    id,
    ...(kind === "claim" ? {} : { kind }),
    ...(claimId ? { claim_id: claimId } : {}),
    ...(paths ? { paths } : {}),
    ...(budget ? { budget } : {}),
    ...(commit ? { commit } : {}),
    ...(maxFiles !== undefined ? { max_files: maxFiles } : {}),
    ...(maxChangedLines !== undefined
      ? { max_changed_lines: maxChangedLines }
      : {}),
    reason,
    approver,
    created_at: createdAt,
    expires_at: expiresAt,
  };
};

export const WaiverSchema = defineSchema<Waiver>(parseWaiver);

export const WaiversFileSchema = defineSchema<WaiversFile>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(record, ["version", "waivers"], path, context);

    const version = expectLiteral(
      record.version,
      [...path, "version"],
      context,
      1,
    );
    const waivers = withDefault(
      record.waivers,
      [...path, "waivers"],
      context,
      (entry, entryPath, entryContext) =>
        expectArray(entry, entryPath, entryContext, parseWaiver),
      () => [],
    );

    if (version === INVALID || waivers === INVALID) return INVALID;

    const seenIds = new Set<string>();
    const seenClaims = new Set<string>();
    for (const [index, waiver] of waivers.entries()) {
      if (seenIds.has(waiver.id)) {
        context.add(
          [...path, "waivers", index, "id"],
          `duplicate waiver id: ${waiver.id}`,
        );
      }
      seenIds.add(waiver.id);
      if (waiver.claim_id) {
        if (seenClaims.has(waiver.claim_id)) {
          context.add(
            [...path, "waivers", index, "claim_id"],
            `duplicate waiver for claim: ${waiver.claim_id}`,
          );
        }
        seenClaims.add(waiver.claim_id);
      }
    }

    return { version, waivers };
  },
);

export const EvidenceWaiverSchema = defineSchema<EvidenceWaiver>(
  (value, path, context) => {
    const waiver = parseWaiver(value, path, context);
    if (waiver === INVALID) return INVALID;
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    const status = expectEnum(
      record.status,
      [...path, "status"],
      context,
      EVIDENCE_WAIVER_STATUSES,
    );
    if (status === INVALID) return INVALID;
    return { ...waiver, status };
  },
);
