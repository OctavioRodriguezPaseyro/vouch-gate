# Signed evidence bundles

A hash-only bundle is tamper-evident, not tamper-proof: anyone who can write
`.vouch/evidence.json` can rewrite it and recompute `bundle_id`. Vouch can sign
a bundle with an Ed25519 key and verify that signature against a public key you
trust. Signing is opt-in; a bundle without a signature keeps the hash-only
behavior and the `provenance: hash-only` warning.

## Commands

```sh
# Generate a key pair (PKCS#8 private key, SPKI public key).
openssl genpkey -algorithm Ed25519 -out vouch-signing.pem
openssl pkey -in vouch-signing.pem -pubout -out vouch-signing.pub

# Sign after the gate, so the signature covers the gate result too.
vouch sign --key vouch-signing.pem --gate .vouch/gate.json
vouch sign --bundle .vouch/evidence.json --key vouch-signing.pem \
  --gate .vouch/gate.json --out .vouch/evidence.sig.json

# Verify the bundle and the signature against a trusted public key.
vouch verify --signature .vouch/evidence.sig.json \
  --trust-key vouch-signing.pub

# Verify before writing the git note. Attestation requires gate coverage.
vouch attest --signature .vouch/evidence.sig.json \
  --trust-key vouch-signing.pub
```

For a bundle-only signature (created without `--gate`), `vouch gate
--require-signature --signature <sig> --trust-key <pub>` fails closed when the
bundle is unsigned or the signature is invalid. That gate run writes a new
`gate.json`; do not use it in the signed-attestation flow, because the signature
would no longer cover the new gate result.

Without `--signature`, `vouch verify`, `vouch gate`, and `vouch attest` keep the
hash-only behavior and print `provenance: hash-only; not a signature`. An
unsigned `vouch gate` run also prints `WARN UNSIGNED_BUNDLE`; it is a warning,
not a failure, unless `--require-signature` is set. A signature without
`--trust-key`, or `--require-signature` without a signature, fails closed.

## What the signature covers

The detached signature is a small JSON object:

```json
{
  "schema_version": "1",
  "algorithm": "ed25519",
  "key_id": "sha256:<public-key-der-sha256>",
  "bundle_id": "sha256:<bundle-hash>",
  "commit": "<commit>",
  "signed_at": "2026-12-09T00:00:00.000Z",
  "signature": "<base64 ed25519 signature>"
}
```

The signature covers the canonical JSON of every field except `signature`.
`bundle_id` covers the bundle content; `gate_sha256`, when present, covers the
gate result. `key_id` is the SHA-256 of the DER-encoded SPKI public key, so a
trust key can be matched without a key name or email. `vouch verify` also checks
that the bundle content still recomputes to `bundle_id` and that the bundle is
bound to the same commit. `vouch attest` refuses a signature without
`gate_sha256`, and `vouch verify --notes-ref` checks the embedded gate hash.

Do **not** run `vouch sign` in a job that executed PR code, including
`install-command` or any claim check. That code can rewrite the bundle after
`vouch run` or read the signing key from the job. The composite GitHub Action
therefore does not accept signing keys. Sign only in a trusted environment that
did not execute PR code.

## Trust model

- The trust anchor is the public key passed to `--trust-key`. A signature from
  any other key is rejected, even if it is otherwise valid.
- The private key must stay outside the repository. In CI, store it as a secret
  and expose it only to the signing step.
- Distribute the signature next to the bundle, or attest it into the git note:
  `vouch attest --signature <sig> --trust-key <public.pem>` verifies the
  signature and gate coverage, then embeds both in the note. `vouch verify
--notes-ref --trust-key` verifies the embedded signature and gate hash.
  Without a trust key, the note is reported as signed but untrusted.
- Key rotation and revocation are organizational. To rotate, publish the new
  public key, re-sign the bundle, and keep the old key available only while old
  evidence is still being verified.
- Signing does not protect against a compromised signer or a runner that can
  read the private key. It raises the bar from "anyone who can rewrite the
  bundle" to "anyone who holds the signing key."

## CI sketch

```yaml
- run: vouch run --base "${{ steps.base.outputs.sha }}"
- run: vouch sign --key "$VOUCH_SIGNING_KEY_PATH"
- run: vouch gate --expect-base "${{ steps.base.outputs.sha }}"
- run: vouch sign --key "$VOUCH_SIGNING_KEY_PATH" \
    --gate .vouch/gate.json \
    --out .vouch/evidence.json.sig.json
- run: vouch verify --signature .vouch/evidence.json.sig.json \
    --trust-key .vouch/vouch-signing.pub
- run: vouch attest --signature .vouch/evidence.json.sig.json \
    --trust-key .vouch/vouch-signing.pub \
    --expect-base "${{ steps.base.outputs.sha }}"
- uses: actions/upload-artifact@...
  with:
    path: |
      .vouch/evidence.json
      .vouch/evidence.json.sig.json
      .vouch/gate.json
```

## Limits

- Only Ed25519 PEM keys are supported. RSA, ECDSA, and hardware tokens are not
  supported by this command.
- Sigstore keyless signing and in-toto export are not implemented. This is a
  detached signature with an explicit public-key trust anchor, not a
  transparency-log identity.
- A signed note is still a mutable git object. The signature binds the bundle
  and gate to the signer key, but protecting `refs/notes/vouch` from
  unauthorized writes is part of the deployment trust model.
- The gate hash covers the gate result object; it does not re-run the checks.
  Do not sign a gate result you did not produce in the same trusted run.
- The signature proves control of the private key at signing time. It does not
  prove that the claims are true, that the checks are honest, or that the
  signer is independent from the author.
