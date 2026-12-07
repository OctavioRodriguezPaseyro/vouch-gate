import {
  defineSchema,
  expectLiteral,
  expectRecord,
  INVALID,
  parserFor,
} from "./validate.js";
import {
  EvidenceBundleSchema,
  GateResultSchema,
  type EvidenceBundle,
  type GateResult,
} from "./evidence.js";

export interface EvidenceAttestation {
  schema_version: "1";
  bundle: EvidenceBundle;
  gate: GateResult;
}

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

    if (
      schemaVersion === INVALID ||
      bundle === INVALID ||
      gate === INVALID
    ) {
      return INVALID;
    }
    return { schema_version: schemaVersion, bundle, gate };
  },
);
