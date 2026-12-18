import test from 'node:test';
import assert from 'node:assert/strict';
import { decryptWorkspaceCredential, encryptWorkspaceCredential, fingerprintWorkspaceCredential } from '../src/workspace_crypto.ts';

const secret = 'session-secret-for-tests-with-at-least-thirty-two-bytes';

test('workspace Cortensor credentials round-trip using randomized authenticated encryption', async () => {
  const first = await encryptWorkspaceCredential(secret, 'workspace-a', 'ct-test-secret-value');
  const second = await encryptWorkspaceCredential(secret, 'workspace-a', 'ct-test-secret-value');
  assert.equal(await decryptWorkspaceCredential(secret, 'workspace-a', first), 'ct-test-secret-value');
  assert.notEqual(first.nonce_b64, second.nonce_b64);
  assert.notEqual(first.salt_b64, second.salt_b64);
  assert.equal(Object.hasOwn(first, 'plaintext'), false);
});

test('workspace identity is authenticated and ciphertext tampering is rejected', async () => {
  const encrypted = await encryptWorkspaceCredential(secret, 'workspace-a', 'ct-test-secret-value');
  await assert.rejects(() => decryptWorkspaceCredential(secret, 'workspace-b', encrypted));
  const bytes = Buffer.from(encrypted.ciphertext_b64.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  bytes[0] ^= 0x01;
  const tampered = { ...encrypted, ciphertext_b64: bytes.toString('base64url') };
  await assert.rejects(() => decryptWorkspaceCredential(secret, 'workspace-a', tampered));
});

test('credential encryption rejects weak session secret and malformed envelope sizes', async () => {
  await assert.rejects(() => encryptWorkspaceCredential('short', 'workspace-a', 'ct-test-secret-value'));
  await assert.rejects(() => decryptWorkspaceCredential(secret, 'workspace-a', {
    ciphertext_b64: 'YQ', nonce_b64: 'YQ', salt_b64: 'YQ',
  }));
});

test('workspace credential fingerprints are stable, keyed and identify reuse across tenants', async () => {
  const left = await fingerprintWorkspaceCredential(secret, 'provider-key-for-isolated-tenant-012345');
  const repeated = await fingerprintWorkspaceCredential(secret, 'provider-key-for-isolated-tenant-012345');
  const differentKey = await fingerprintWorkspaceCredential(secret, 'another-provider-key-012345678901');
  const differentSecret = await fingerprintWorkspaceCredential(secret + 'x', 'provider-key-for-isolated-tenant-012345');
  assert.equal(left, repeated);
  assert.notEqual(left, differentKey);
  assert.notEqual(left, differentSecret);
  assert.doesNotMatch(left, /provider-key/);
});
