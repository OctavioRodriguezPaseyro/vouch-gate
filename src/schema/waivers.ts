import {
  defineSchema,
  expectArray,
  expectEnum,
  expectLiteral,
  expectRecord,
  expectString,
  INVALID,
  rejectUnknownKeys,
  withDefault,
  type Parser,
} from "./validate.js";

export interface Waiver {
  id: string;
  claim_id: string;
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

const EVIDENCE_WAIVER_STATUSES = ["applied", "unused"] as const;

const parseWaiver: Parser<Waiver> = (value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(
    record,
    ["id", "claim_id", "reason", "approver", "created_at", "expires_at"],
    path,
    context,
  );

  const id = expectString(record.id, [...path, "id"], context, { min: 1 });
  const claimId = expectString(record.claim_id, [...path, "claim_id"], context, {
    min: 1,
  });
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
    claimId === INVALID ||
    reason === INVALID ||
    approver === INVALID ||
    createdAt === INVALID ||
    expiresAt === INVALID
  ) {
    return INVALID;
  }

  return {
    id,
    claim_id: claimId,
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
      if (seenClaims.has(waiver.claim_id)) {
        context.add(
          [...path, "waivers", index, "claim_id"],
          `duplicate waiver for claim: ${waiver.claim_id}`,
        );
      }
      seenClaims.add(waiver.claim_id);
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
