ALTER TABLE run_receipts ADD COLUMN key_id TEXT;
ALTER TABLE demand_contracts ADD COLUMN key_id TEXT;
ALTER TABLE demand_contract_revisions ADD COLUMN key_id TEXT;

CREATE TABLE IF NOT EXISTS receipt_signing_keys (
  key_id TEXT PRIMARY KEY,
  issuer_id TEXT NOT NULL,
  algorithm TEXT NOT NULL CHECK(algorithm='Ed25519'),
  public_key_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL
);
