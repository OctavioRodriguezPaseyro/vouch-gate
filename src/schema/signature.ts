import {
  defineSchema,
  expectEnum,
  expectLiteral,
  expectRecord,
  expectString,
  optionalField,
  optionalValue,
  rejectUnknownKeys,
  INVALID,
} from "./validate.js";

export interface BundleSignature {
  schema_version: "1";
  algorithm: "ed25519";
  key_id: string;
  bundle_id: string;
  commit: string;
  signed_at: string;
  gate_sha256?: string;
  signature: string;
}

const SIGNATURE_KEYS = [
  "schema_version",
  "algorithm",
  "key_id",
  "bundle_id",
  "commit",
  "signed_at",
  "gate_sha256",
  "signature",
] as const;

const KEY_ID_PATTERN = /^sha256:[0-9a-f]{64}$/;
const BUNDLE_ID_PATTERN = /^sha256:[0-9a-f]{64}$/;
const COMMIT_PATTERN = /^[0-9a-f]{40,64}$/;
const SIGNATURE_PATTERN = /^[A-Za-z0-9+/]{86}==$/;

export const BundleSignatureSchema = defineSchema<BundleSignature>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;

    rejectUnknownKeys(record, SIGNATURE_KEYS, path, context);

    const schemaVersion = expectLiteral(
      record.schema_version,
      [...path, "schema_version"],
      context,
      "1",
    );
    const algorithm = expectEnum(
      record.algorithm,
      [...path, "algorithm"],
      context,
      ["ed25519"],
    );
    const keyId = expectString(record.key_id, [...path, "key_id"], context, {
      pattern: KEY_ID_PATTERN,
      patternMessage:
        "key_id must be sha256:<64 lowercase hex characters>",
    });
    const bundleId = expectString(
      record.bundle_id,
      [...path, "bundle_id"],
      context,
      {
        pattern: BUNDLE_ID_PATTERN,
        patternMessage:
          "bundle_id must be sha256:<64 lowercase hex characters>",
      },
    );
    const commit = expectString(record.commit, [...path, "commit"], context, {
      pattern: COMMIT_PATTERN,
      patternMessage: "commit must be a full git object id",
    });
    const signedAt = expectString(
      record.signed_at,
      [...path, "signed_at"],
      context,
      { min: 1 },
    );
    const gateSha256 = optionalValue(
      record.gate_sha256,
      [...path, "gate_sha256"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext, {
          pattern: BUNDLE_ID_PATTERN,
          patternMessage:
            "gate_sha256 must be sha256:<64 lowercase hex characters>",
        }),
    );
    const signature = expectString(
      record.signature,
      [...path, "signature"],
      context,
      {
        pattern: SIGNATURE_PATTERN,
        patternMessage:
          "signature must be a base64-encoded 64-byte Ed25519 signature",
      },
    );

    if (signedAt !== INVALID && Number.isNaN(Date.parse(signedAt))) {
      context.add([...path, "signed_at"], "expected an ISO-8601 timestamp");
    }
    if (
      signature !== INVALID &&
      Buffer.from(signature, "base64").length !== 64
    ) {
      context.add(
        [...path, "signature"],
        "expected a base64-encoded 64-byte Ed25519 signature",
      );
    }

    if (
      schemaVersion === INVALID ||
      algorithm === INVALID ||
      keyId === INVALID ||
      bundleId === INVALID ||
      commit === INVALID ||
      signedAt === INVALID ||
      gateSha256 === INVALID ||
      signature === INVALID
    ) {
      return INVALID;
    }

    return {
      schema_version: schemaVersion,
      algorithm,
      key_id: keyId,
      bundle_id: bundleId,
      commit,
      signed_at: signedAt,
      ...optionalField("gate_sha256", gateSha256),
      signature,
    };
  },
);
