import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign,
  verify,
  type KeyObject,
} from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import {
  BundleSignatureSchema,
  type BundleSignature,
  type EvidenceBundle,
} from "../schema/index.js";
import { computeBundleId } from "./bundle.js";
import { canonicalJson } from "./canonical.js";
import { VouchError } from "./errors.js";
import { hashObject } from "./hash.js";
import { formatSchemaIssues } from "./yaml.js";

const MAX_SIGNATURE_BYTES = 64 * 1024;

export interface SignatureVerification {
  ok: boolean;
  issues: string[];
  keyId?: string;
  signature?: BundleSignature;
}

export function signatureKeyId(publicKey: KeyObject): string {
  const der = publicKey.export({ type: "spki", format: "der" });
  return `sha256:${createHash("sha256").update(der).digest("hex")}`;
}

function signaturePayload(
  signature: Omit<BundleSignature, "signature">,
): string {
  return canonicalJson({
    schema_version: signature.schema_version,
    algorithm: signature.algorithm,
    key_id: signature.key_id,
    bundle_id: signature.bundle_id,
    commit: signature.commit,
    signed_at: signature.signed_at,
    ...(signature.gate_sha256 ? { gate_sha256: signature.gate_sha256 } : {}),
  });
}

export function signBundle(
  bundle: EvidenceBundle,
  privateKeyPath: string,
  signedAt = new Date().toISOString(),
  gate?: unknown,
): BundleSignature {
  const privateKey = loadPrivateKey(privateKeyPath);
  const expected = computeBundleId(bundle);
  if (bundle.bundle_id !== expected) {
    throw new VouchError(
      `Bundle id does not match its contents: recorded ${bundle.bundle_id}, computed ${expected}. Refusing to sign.`,
      2,
    );
  }
  if (Number.isNaN(Date.parse(signedAt))) {
    throw new VouchError(`Invalid signature timestamp: ${signedAt}`, 2);
  }

  const publicKey = createPublicKey(privateKey);
  const base = {
    schema_version: "1" as const,
    algorithm: "ed25519" as const,
    key_id: signatureKeyId(publicKey),
    bundle_id: bundle.bundle_id,
    commit: bundle.commit,
    signed_at: signedAt,
    ...(gate === undefined ? {} : { gate_sha256: hashObject(gate) }),
  };
  const signature = sign(
    null,
    Buffer.from(signaturePayload(base)),
    privateKey,
  ).toString("base64");

  return { ...base, signature };
}

export function readSignature(path: string): BundleSignature {
  if (!existsSync(path)) {
    throw new VouchError(`Bundle signature not found: ${path}`, 2);
  }
  try {
    if (statSync(path).size > MAX_SIGNATURE_BYTES) {
      throw new VouchError(
        `Bundle signature is too large (limit ${MAX_SIGNATURE_BYTES / 1024} KiB): ${path}`,
        2,
      );
    }
  } catch (error) {
    if (error instanceof VouchError) throw error;
    throw new VouchError(`Bundle signature is not readable: ${path}`, 2);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new VouchError(
      `Bundle signature is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
      2,
    );
  }

  const parsed = BundleSignatureSchema.safeParse(raw);
  if (!parsed.success) {
    throw new VouchError(
      "Bundle signature does not match schema v1.",
      2,
      formatSchemaIssues(parsed.error),
    );
  }
  return parsed.data;
}

export interface SignatureOptions {
  signature?: string;
  trustKey?: string;
  requireSignature?: boolean;
}

export function verifySignatureForBundle(
  bundle: EvidenceBundle,
  options: SignatureOptions,
  repoRoot: string,
): SignatureVerification {
  if (!options.signature) {
    if (options.requireSignature) {
      return {
        ok: false,
        issues: ["a bundle signature is required but none was provided"],
      };
    }
    if (options.trustKey) {
      return {
        ok: false,
        issues: ["a trust key was provided without a bundle signature"],
      };
    }
    return { ok: true, issues: [] };
  }

  if (!options.trustKey) {
    return {
      ok: false,
      issues: ["--trust-key is required to verify --signature"],
    };
  }

  const signaturePath = isAbsolute(options.signature)
    ? options.signature
    : resolve(repoRoot, options.signature);
  const trustKeyPath = isAbsolute(options.trustKey)
    ? options.trustKey
    : resolve(repoRoot, options.trustKey);
  const signature = readSignature(signaturePath);
  return verifyBundleSignature(bundle, signature, trustKeyPath);
}

export function verifyGateCoverage(
  signature: BundleSignature | undefined,
  gate: unknown,
): string[] {
  if (!signature) return [];
  if (!signature.gate_sha256) {
    return [
      "the signature does not cover the gate; rerun vouch sign --gate <gate.json>",
    ];
  }
  const expected = hashObject(gate);
  if (signature.gate_sha256 !== expected) {
    return [
      `signature gate hash ${signature.gate_sha256} does not match the gate ${expected}`,
    ];
  }
  return [];
}

export function verifyBundleSignature(
  bundle: EvidenceBundle,
  signature: BundleSignature,
  publicKeyPath: string,
): SignatureVerification {
  const publicKey = loadPublicKey(publicKeyPath);
  const keyId = signatureKeyId(publicKey);
  const issues: string[] = [];
  const computed = computeBundleId(bundle);

  if (bundle.bundle_id !== computed) {
    issues.push(
      `bundle_id mismatch: recorded ${bundle.bundle_id}, computed ${computed}`,
    );
  }
  if (signature.bundle_id !== bundle.bundle_id) {
    issues.push(
      `signature is for bundle ${signature.bundle_id}, not ${bundle.bundle_id}`,
    );
  }
  if (signature.commit !== bundle.commit) {
    issues.push(
      `signature is for commit ${signature.commit.slice(0, 12)}, not ${bundle.commit.slice(0, 12)}`,
    );
  }
  if (signature.key_id !== keyId) {
    issues.push(
      `signature key id ${signature.key_id} does not match the trust key ${keyId}`,
    );
  }

  let valid = false;
  try {
    valid = verify(
      null,
      Buffer.from(signaturePayload(signature)),
      publicKey,
      Buffer.from(signature.signature, "base64"),
    );
  } catch {
    valid = false;
  }
  if (!valid) {
    issues.push("signature does not verify with the trust key");
  }

  return {
    ok: issues.length === 0,
    issues,
    signature,
    ...(issues.length === 0 ? { keyId } : {}),
  };
}

export function signEd25519Payload(
  payload: string,
  privateKeyPath: string,
): { key_id: string; signature: string } {
  const privateKey = loadPrivateKey(privateKeyPath);
  const publicKey = createPublicKey(privateKey);
  return {
    key_id: signatureKeyId(publicKey),
    signature: sign(null, Buffer.from(payload), privateKey).toString("base64"),
  };
}

export interface PayloadVerification {
  ok: boolean;
  issues: string[];
  keyId: string;
}

export function verifyEd25519Payload(
  payload: string,
  signature: string,
  keyId: string,
  publicKeyPath: string,
): PayloadVerification {
  const publicKey = loadPublicKey(publicKeyPath);
  const trustedKeyId = signatureKeyId(publicKey);
  const issues: string[] = [];
  if (keyId !== trustedKeyId) {
    issues.push(
      `signature key id ${keyId} does not match the trust key ${trustedKeyId}`,
    );
  }
  let valid = false;
  try {
    valid = verify(
      null,
      Buffer.from(payload),
      publicKey,
      Buffer.from(signature, "base64"),
    );
  } catch {
    valid = false;
  }
  if (!valid) issues.push("signature does not verify with the trust key");
  return { ok: issues.length === 0, issues, keyId: trustedKeyId };
}

function loadPrivateKey(path: string): KeyObject {
  if (!existsSync(path)) {
    throw new VouchError(`Signing key not found: ${path}`, 2);
  }
  let key: KeyObject;
  try {
    key = createPrivateKey(readFileSync(path));
  } catch (error) {
    throw new VouchError(
      `Signing key is not a valid PEM private key: ${path}`,
      2,
      [error instanceof Error ? error.message : String(error)],
    );
  }
  if (key.asymmetricKeyType !== "ed25519") {
    throw new VouchError(
      `Signing key must be Ed25519, not ${key.asymmetricKeyType ?? "unknown"}: ${path}`,
      2,
    );
  }
  return key;
}

function loadPublicKey(path: string): KeyObject {
  if (!existsSync(path)) {
    throw new VouchError(`Trust key not found: ${path}`, 2);
  }
  let key: KeyObject;
  try {
    key = createPublicKey(readFileSync(path));
  } catch (error) {
    throw new VouchError(
      `Trust key is not a valid PEM public key: ${path}`,
      2,
      [error instanceof Error ? error.message : String(error)],
    );
  }
  if (key.asymmetricKeyType !== "ed25519") {
    throw new VouchError(
      `Trust key must be Ed25519, not ${key.asymmetricKeyType ?? "unknown"}: ${path}`,
      2,
    );
  }
  return key;
}
