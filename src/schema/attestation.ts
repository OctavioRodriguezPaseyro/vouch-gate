import {
  defineSchema,
  expectEnum,
  expectLiteral,
  expectRecord,
  INVALID,
  optionalField,
  optionalValue,
  parserFor,
} from "./validate.js";
import {
  EvidenceBundleSchema,
  GateResultSchema,
  type EvidenceBundle,
  type GateResult,
} from "./evidence.js";
import {
  BundleSignatureSchema,
  type BundleSignature,
} from "./signature.js";
import { HumanOverrideSchema, type HumanOverride } from "./override.js";

export type AttestationDecision = "pass" | "human_override";

export interface EvidenceAttestation {
  schema_version: "1";
  bundle: EvidenceBundle;
  gate: GateResult;
  signature?: BundleSignature;
  decision?: AttestationDecision;
  override?: HumanOverride;
}

const DECISIONS = ["pass", "human_override"] as const;

export const EvidenceAttestationSchema = defineSchema<EvidenceAttestation>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;

    const schemaVersion = expectLiteral(
      record.schema_version,
      [...path, "schema_version"],
      context,
      "1",
    );
    const bundle = parserFor(EvidenceBundleSchema)(
      record.bundle,
      [...path, "bundle"],
      context,
    );
    const gate = parserFor(GateResultSchema)(
      record.gate,
      [...path, "gate"],
      context,
    );
    const signature = optionalValue(
      record.signature,
      [...path, "signature"],
      context,
      parserFor(BundleSignatureSchema),
    );
    const decision = optionalValue(
      record.decision,
      [...path, "decision"],
      context,
      (entry, entryPath, entryContext) =>
        expectEnum(entry, entryPath, entryContext, DECISIONS),
    );
    const override = optionalValue(
      record.override,
      [...path, "override"],
      context,
      parserFor(HumanOverrideSchema),
    );

    if (
      schemaVersion === INVALID ||
      bundle === INVALID ||
      gate === INVALID ||
      signature === INVALID ||
      decision === INVALID ||
      override === INVALID
    ) {
      return INVALID;
    }
    return {
      schema_version: schemaVersion,
      bundle,
      gate,
      ...optionalField("signature", signature),
      ...optionalField("decision", decision),
      ...optionalField("override", override),
    };
  },
);
