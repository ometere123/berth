# Verify BERTH receipts

Run the verifier from a repository checkout with the locked Python dependencies installed:

```sh
python -m berth verify-receipt path/to/berth-receipt.json
python -m berth verify-receipt path/to/berth-receipt.json --trust-store path/to/trusted-keys.json
```

The verifier checks the exact `signed_envelope` and `run_receipt_body` schemas, UTC timestamps, unknown-value rules, success checks, RFC 8785 content hash, and (when a trusted key is supplied) the Ed25519 signature. Exit status 0 means the receipt is authentic under the supplied trust store. An unsigned or signed-but-untrusted receipt reports integrity separately and exits nonzero. A matching hash alone does not establish authenticity or truth.

Downloaded receipt bundles contain the strict envelope plus a sibling `trust` record. The sibling public key is useful for portability but is not trusted just because it is beside the receipt. Verify the key id and SHA-256 fingerprint through a separately trusted channel before adding it to a trust store. `key_id` is derived from the SPKI public key bytes so a key rotation receives a distinct id.

Trust store format:

```json
{
  "keys": [
    {
      "issuer_id": "berth-owner-workspace",
      "key_id": "berth-ed25519-<16 hex characters>",
      "algorithm": "Ed25519",
      "public_key_base64": "<base64 DER SubjectPublicKeyInfo>"
    }
  ]
}
```

The receipt body contains only a keyed input fingerprint, workload revision reference, attempt metadata, explicit quality checks, and sourced resource metrics. It does not contain the prompt, output, credentials, or provider response body. Input and output token splits remain unknown when BERTH settlement has only total-token telemetry. Reserved amounts remain visible in a diagnostic note and continue to count against the D1 grant.

The Worker signing secret is `RECEIPT_PRIVATE_KEY` (base64 PKCS#8 Ed25519 private key). `RECEIPT_PUBLIC_KEY` (base64 SPKI public key) is optional; when omitted, the Worker derives the public component and records it in D1. If both values are configured, the Worker verifies the pair before signing. If the private key is absent, receipts are explicitly unsigned. Never put private key material in frontend configuration, logs, receipt bundles, or the repository.
