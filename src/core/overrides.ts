import { canonicalJson } from "./canonical.js";
import { hashObject } from "./hash.js";
import { signEd25519Payload, verifyEd25519Payload } from "./signature.js";
import { VouchError } from "./errors.js";
import type {
  EvidenceBundle,
  GateResult,
  HumanOverride,
  OverrideKind,
} from "../schema/index.js";

/** Codes that a human may certify past the gate. Integrity and claim-diff codes are excluded. */
export const OVERRIDABLE_CODES = new Set([
  "SCOPE_VIOLATION",
  "BUDGET_EXCEEDED",
  "TEST_BUDGET_EXCEEDED",
  "DOCS_BUDGET_EXCEEDED",
  "CHANGE_FILE_CHANGED",
  "TASK_FILE_MISSING_AT_BASE",
]);

export type OverrideBody = Omit<HumanOverride, "key_id" | "signature">;

export function overridePayload(body: OverrideBody): string {
  return canonicalJson(body);
}

export function overrideBody(override: HumanOverride): OverrideBody {
  const { key_id: _keyId, signature: _signature, ...body } = override;
  return body;
}

export interface CreateOverrideInput {
  id: string;
  kind: OverrideKind;
  bundle: EvidenceBundle;
  gate: GateResult;
  approver: string;
  reason: string;
  createdAt: string;
  expiresAt: string;
  keyPath: string;
}

export function createOverride(input: CreateOverrideInput): HumanOverride {
  if (input.gate.bundle_id !== input.bundle.bundle_id) {
    throw new VouchError(
      "The gate result belongs to a different bundle; rerun vouch gate.",
      2,
    );
  }
  const blockers = [
    ...new Set(
      input.gate.reasons
        .filter((reason) => reason.severity === "blocker")
        .map((reason) => reason.code),
    ),
  ].sort();
  if (blockers.length === 0) {
    throw new VouchError(
      "The gate has no blocker findings; no human override is needed.",
      2,
    );
  }
  const forbidden = blockers.filter((code) => !OVERRIDABLE_CODES.has(code));
  if (forbidden.length > 0) {
    throw new VouchError(
      `These blockers cannot be overridden by a human decision: ${forbidden.join(", ")}. Fix them instead.`,
      2,
    );
  }
  if (!Number.isFinite(Date.parse(input.createdAt))) {
    throw new VouchError(`Invalid created_at: ${input.createdAt}`, 2);
  }
  const created = Date.parse(input.createdAt);
  const expires = Date.parse(input.expiresAt);
  if (!Number.isFinite(expires) || expires <= created) {
    throw new VouchError(
      `expires_at must be a valid timestamp after created_at: ${input.expiresAt}`,
      2,
    );
  }
  if (expires - created > 7 * 86_400_000) {
    throw new VouchError("An override cannot last longer than 7 days.", 2);
  }

  const body: OverrideBody = {
    schema_version: "1",
    id: input.id,
    kind: input.kind,
    commit: input.bundle.commit,
    base: input.bundle.base,
    bundle_id: input.bundle.bundle_id,
    gate_sha256: hashObject(input.gate),
    codes: blockers,
    approver: input.approver,
    reason: input.reason,
    created_at: input.createdAt,
    expires_at: input.expiresAt,
    signed_at: input.createdAt,
  };
  const { key_id, signature } = signEd25519Payload(
    overridePayload(body),
    input.keyPath,
  );
  return { ...body, key_id, signature };
}

export interface OverrideValidation {
  ok: boolean;
  issues: string[];
}

export function validateOverride(
  override: HumanOverride,
  bundle: EvidenceBundle,
  gate: GateResult,
  trustKeyPath: string,
  now = Date.now(),
): OverrideValidation {
  const issues: string[] = [];
  const signature = verifyEd25519Payload(
    overridePayload(overrideBody(override)),
    override.signature,
    override.key_id,
    trustKeyPath,
  );
  issues.push(...signature.issues);

  if (override.commit !== bundle.commit) {
    issues.push(
      `override commit ${override.commit.slice(0, 12)} does not match bundle commit ${bundle.commit.slice(0, 12)}`,
    );
  }
  if (override.base !== bundle.base) {
    issues.push(
      `override base ${override.base.slice(0, 12)} does not match bundle base ${bundle.base.slice(0, 12)}`,
    );
  }
  if (override.bundle_id !== bundle.bundle_id) {
    issues.push("override is bound to a different bundle_id");
  }
  const expectedGateHash = hashObject(gate);
  if (override.gate_sha256 !== expectedGateHash) {
    issues.push("override does not cover the current gate result");
  }

  const created = Date.parse(override.created_at);
  const expires = Date.parse(override.expires_at);
  if (!Number.isFinite(created) || !Number.isFinite(expires)) {
    issues.push("override has invalid timestamps");
  } else {
    if (created > now) issues.push("override starts in the future");
    if (expires <= now) issues.push("override has expired");
    if (expires - created > 7 * 86_400_000) {
      issues.push("override lifetime exceeds 7 days");
    }
  }

  const codes = new Set(override.codes);
  for (const code of override.codes) {
    if (!OVERRIDABLE_CODES.has(code)) {
      issues.push(`code ${code} is not overridable`);
    }
  }
  const blockers = [
    ...new Set(
      gate.reasons
        .filter((reason) => reason.severity === "blocker")
        .map((reason) => reason.code),
    ),
  ];
  if (blockers.length === 0) {
    issues.push(
      "gate has no blockers; an override is not valid for a passing gate",
    );
  }
  for (const code of blockers) {
    if (!codes.has(code)) {
      issues.push(`gate blocker ${code} is not covered by the override`);
    }
  }

  return { ok: issues.length === 0, issues };
}
