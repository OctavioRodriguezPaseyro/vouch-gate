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

# Sign an existing bundle. The default output is <bundle>.sig.json.
vouch sign --key vouch-signing.pem
vouch sign --bundle .vouch/evidence.json --key vouch-signing.pem \
  --out .vouch/evidence.sig.json

# Verify the bundle and the signature against a trusted public key.
vouch verify --signature .vouch/evidence.sig.json \
  --trust-key vouch-signing.pub

# Fail closed in CI when the bundle is unsigned or the signature is invalid.
vouch gate --require-signature \
  --signature .vouch/evidence.sig.json \
  --trust-key vouch-signing.pub

# Verify before writing the git note.
vouch attest --signature .vouch/evidence.sig.json \
  --trust-key vouch-signing.pub
```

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
`bundle_id` covers the bundle content. `key_id` is the SHA-256 of the DER-encoded
SPKI public key, so a trust key can be matched without a key name or email.
`vouch verify` also checks that the bundle content still recomputes to
`bundle_id` and that the bundle is bound to the same commit.

The composite GitHub Action supports the same flow through `sign-key`,
`trust-key`, and `require-signature`; see
[`github-action.md`](github-action.md).

## Trust model

- The trust anchor is the public key passed to `--trust-key`. A signature from
  any other key is rejected, even if it is otherwise valid.
- The private key must stay outside the repository. In CI, store it as a secret
  and expose it only to the signing step.
- Distribute the signature next to the bundle, or attest it into the git note:
  `vouch attest --signature <sig> --trust-key <public.pem>` verifies the
  signature and embeds it in the note. `vouch verify --notes-ref --trust-key`
  then verifies the embedded signature. Without a trust key, the note is
  reported as signed but untrusted.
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
- run: vouch gate --require-signature \
    --signature .vouch/evidence.json.sig.json \
    --trust-key .vouch/vouch-signing.pub \
    --expect-base "${{ steps.base.outputs.sha }}"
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
- A signed note is still a mutable git object. The signature binds the bundle to
  the signer key, but protecting `refs/notes/vouch` from unauthorized writes is
  part of the deployment trust model.
- The signature proves control of the private key at signing time. It does not
  prove that the claims are true, that the checks are honest, or that the
  signer is independent from the author.
