import {
  defineSchema,
  expectEnum,
  expectLiteral,
  expectRecord,
  expectString,
  INVALID,
  optionalField,
  optionalValue,
  parserFor,
  type Parser,
} from "./validate.js";

export type ClaimApprovalMode = "off" | "blockers" | "all";
export type ClaimApprovalStatus = "approved" | "proposed" | "stale";

const APPROVAL_MODES = ["off", "blockers", "all"] as const;
const APPROVAL_STATUSES = ["approved", "proposed", "stale"] as const;
const HASH_PATTERN = /^sha256:[a-f0-9]{64}$/;

export const ClaimApprovalModeSchema = defineSchema<ClaimApprovalMode>(
  (value, path, context) => expectEnum(value, path, context, APPROVAL_MODES),
);

export const ClaimApprovalStatusSchema = defineSchema<ClaimApprovalStatus>(
  (value, path, context) =>
    expectEnum(value, path, context, APPROVAL_STATUSES),
);

/**
 * The signed payload carried by a `vouch-approval/*` tag.
 *
 * The tag signature authenticates this manifest. The manifest binds the
 * approval to the exact claim definition, the approval-relevant policy, and
 * the files that implement the claim's check.
 */
export interface ClaimApprovalManifest {
  schema_version: 1;
  claim_id: string;
  repository_id: string;
  subject_hash: string;
  claim_hash: string;
  policy_hash: string;
  artifacts_hash: string;
  approved_commit: string;
  approver: string;
  approved_at: string;
}

export const ClaimApprovalManifestSchema = defineSchema<ClaimApprovalManifest>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;

    const schemaVersion = expectLiteral(
      record.schema_version,
      [...path, "schema_version"],
      context,
      1,
    );
    const claimId = expectString(record.claim_id, [...path, "claim_id"], context, {
      min: 1,
    });
    const repositoryId = expectString(
      record.repository_id,
      [...path, "repository_id"],
      context,
      { min: 1 },
    );
    const subjectHash = expectString(
      record.subject_hash,
      [...path, "subject_hash"],
      context,
      { pattern: HASH_PATTERN, patternMessage: "subject_hash must be a sha256 hash" },
    );
    const claimHash = expectString(
      record.claim_hash,
      [...path, "claim_hash"],
      context,
      { pattern: HASH_PATTERN, patternMessage: "claim_hash must be a sha256 hash" },
    );
    const policyHash = expectString(
      record.policy_hash,
      [...path, "policy_hash"],
      context,
      { pattern: HASH_PATTERN, patternMessage: "policy_hash must be a sha256 hash" },
    );
    const artifactsHash = expectString(
      record.artifacts_hash,
      [...path, "artifacts_hash"],
      context,
      {
        pattern: HASH_PATTERN,
        patternMessage: "artifacts_hash must be a sha256 hash",
      },
    );
    const approvedCommit = expectString(
      record.approved_commit,
      [...path, "approved_commit"],
      context,
      { min: 1 },
    );
    const approver = expectString(
      record.approver,
      [...path, "approver"],
      context,
      { min: 1 },
    );
    const approvedAt = expectString(
      record.approved_at,
      [...path, "approved_at"],
      context,
      { min: 1 },
    );

    if (
      schemaVersion === INVALID ||
      claimId === INVALID ||
      repositoryId === INVALID ||
      subjectHash === INVALID ||
      claimHash === INVALID ||
      policyHash === INVALID ||
      artifactsHash === INVALID ||
      approvedCommit === INVALID ||
      approver === INVALID ||
      approvedAt === INVALID
    ) {
      return INVALID;
    }

    return {
      schema_version: schemaVersion,
      claim_id: claimId,
      repository_id: repositoryId,
      subject_hash: subjectHash,
      claim_hash: claimHash,
      policy_hash: policyHash,
      artifacts_hash: artifactsHash,
      approved_commit: approvedCommit,
      approver,
      approved_at: approvedAt,
    };
  },
);

/**
 * The approval status attached to gate.json and review output. It is derived
 * from git tags, not from a field the claim author can edit.
 */
export interface ClaimApproval {
  claim_id: string;
  repository_id: string;
  status: ClaimApprovalStatus;
  subject_hash: string;
  claim_hash: string;
  policy_hash: string;
  artifacts_hash: string;
  approver?: string;
  signer?: string;
  approved_commit?: string;
  approved_at?: string;
  tag?: string;
  reason?: string;
}

const optionalString: Parser<string> = (value, path, context) =>
  expectString(value, path, context, { min: 1 });

export const ClaimApprovalSchema = defineSchema<ClaimApproval>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;

    const claimId = expectString(record.claim_id, [...path, "claim_id"], context, {
      min: 1,
    });
    const repositoryId = expectString(
      record.repository_id,
      [...path, "repository_id"],
      context,
      { min: 1 },
    );
    const status = parserFor(ClaimApprovalStatusSchema)(
      record.status,
      [...path, "status"],
      context,
    );
    const subjectHash = expectString(
      record.subject_hash,
      [...path, "subject_hash"],
      context,
      { pattern: HASH_PATTERN, patternMessage: "subject_hash must be a sha256 hash" },
    );
    const claimHash = expectString(
      record.claim_hash,
      [...path, "claim_hash"],
      context,
      { pattern: HASH_PATTERN, patternMessage: "claim_hash must be a sha256 hash" },
    );
    const policyHash = expectString(
      record.policy_hash,
      [...path, "policy_hash"],
      context,
      { pattern: HASH_PATTERN, patternMessage: "policy_hash must be a sha256 hash" },
    );
    const artifactsHash = expectString(
      record.artifacts_hash,
      [...path, "artifacts_hash"],
      context,
      {
        pattern: HASH_PATTERN,
        patternMessage: "artifacts_hash must be a sha256 hash",
      },
    );
    const approver = optionalValue(
      record.approver,
      [...path, "approver"],
      context,
      optionalString,
    );
    const signer = optionalValue(
      record.signer,
      [...path, "signer"],
      context,
      optionalString,
    );
    const approvedCommit = optionalValue(
      record.approved_commit,
      [...path, "approved_commit"],
      context,
      optionalString,
    );
    const approvedAt = optionalValue(
      record.approved_at,
      [...path, "approved_at"],
      context,
      optionalString,
    );
    const tag = optionalValue(record.tag, [...path, "tag"], context, optionalString);
    const reason = optionalValue(
      record.reason,
      [...path, "reason"],
      context,
      optionalString,
    );

    if (
      claimId === INVALID ||
      repositoryId === INVALID ||
      status === INVALID ||
      subjectHash === INVALID ||
      claimHash === INVALID ||
      policyHash === INVALID ||
      artifactsHash === INVALID ||
      approver === INVALID ||
      signer === INVALID ||
      approvedCommit === INVALID ||
      approvedAt === INVALID ||
      tag === INVALID ||
      reason === INVALID
    ) {
      return INVALID;
    }

    return {
      claim_id: claimId,
      repository_id: repositoryId,
      status,
      subject_hash: subjectHash,
      claim_hash: claimHash,
      policy_hash: policyHash,
      artifacts_hash: artifactsHash,
      ...optionalField("approver", approver),
      ...optionalField("signer", signer),
      ...optionalField("approved_commit", approvedCommit),
      ...optionalField("approved_at", approvedAt),
      ...optionalField("tag", tag),
      ...optionalField("reason", reason),
    };
  },
);
