import {
  defineSchema,
  expectArray,
  expectEnum,
  expectLiteral,
  expectRecord,
  expectString,
  INVALID,
  rejectUnknownKeys,
  type Context,
  type Parser,
  type Path,
} from "./validate.js";

export type OverrideKind = "human_override" | "trust_base_approval";

export interface HumanOverride {
  schema_version: "1";
  id: string;
  kind: OverrideKind;
  commit: string;
  base: string;
  bundle_id: string;
  gate_sha256: string;
  codes: string[];
  approver: string;
  reason: string;
  created_at: string;
  expires_at: string;
  key_id: string;
  signed_at: string;
  signature: string;
}

const OVERRIDE_KINDS = ["human_override", "trust_base_approval"] as const;

const expectSha256: Parser<string> = (value, path, context) =>
  expectString(value, path, context, {
    pattern: /^sha256:[a-f0-9]{64}$/,
    patternMessage: "expected sha256:<hex>",
  });

const expectNonEmptyString: Parser<string> = (value, path, context) =>
  expectString(value, path, context, { min: 1 });

const expectStringArray: Parser<string[]> = (value, path, context) =>
  expectArray(value, path, context, expectNonEmptyString);

export const HumanOverrideSchema = defineSchema<HumanOverride>(
  (value, path: Path, context: Context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(
      record,
      [
        "schema_version",
        "id",
        "kind",
        "commit",
        "base",
        "bundle_id",
        "gate_sha256",
        "codes",
        "approver",
        "reason",
        "created_at",
        "expires_at",
        "key_id",
        "signed_at",
        "signature",
      ],
      path,
      context,
    );

    const schemaVersion = expectLiteral(
      record.schema_version,
      [...path, "schema_version"],
      context,
      "1",
    );
    const id = expectNonEmptyString(record.id, [...path, "id"], context);
    const kind = expectEnum(
      record.kind,
      [...path, "kind"],
      context,
      OVERRIDE_KINDS,
    );
    const commit = expectNonEmptyString(
      record.commit,
      [...path, "commit"],
      context,
    );
    const base = expectNonEmptyString(record.base, [...path, "base"], context);
    const bundleId = expectNonEmptyString(
      record.bundle_id,
      [...path, "bundle_id"],
      context,
    );
    const gateSha256 = expectSha256(
      record.gate_sha256,
      [...path, "gate_sha256"],
      context,
    );
    const codes = expectStringArray(record.codes, [...path, "codes"], context);
    const approver = expectNonEmptyString(
      record.approver,
      [...path, "approver"],
      context,
    );
    const reason = expectNonEmptyString(
      record.reason,
      [...path, "reason"],
      context,
    );
    const createdAt = expectNonEmptyString(
      record.created_at,
      [...path, "created_at"],
      context,
    );
    const expiresAt = expectNonEmptyString(
      record.expires_at,
      [...path, "expires_at"],
      context,
    );
    const keyId = expectNonEmptyString(
      record.key_id,
      [...path, "key_id"],
      context,
    );
    const signedAt = expectNonEmptyString(
      record.signed_at,
      [...path, "signed_at"],
      context,
    );
    const signature = expectNonEmptyString(
      record.signature,
      [...path, "signature"],
      context,
    );

    if (
      schemaVersion === INVALID ||
      id === INVALID ||
      kind === INVALID ||
      commit === INVALID ||
      base === INVALID ||
      bundleId === INVALID ||
      gateSha256 === INVALID ||
      codes === INVALID ||
      approver === INVALID ||
      reason === INVALID ||
      createdAt === INVALID ||
      expiresAt === INVALID ||
      keyId === INVALID ||
      signedAt === INVALID ||
      signature === INVALID
    ) {
      return INVALID;
    }

    return {
      schema_version: schemaVersion,
      id,
      kind,
      commit,
      base,
      bundle_id: bundleId,
      gate_sha256: gateSha256,
      codes,
      approver,
      reason,
      created_at: createdAt,
      expires_at: expiresAt,
      key_id: keyId,
      signed_at: signedAt,
      signature,
    };
  },
);
