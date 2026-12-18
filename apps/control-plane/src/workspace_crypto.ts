const encoder = new TextEncoder();

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function decodeBase64Url(value: string): Uint8Array {
  let normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  normalized += '='.repeat((4 - normalized.length % 4) % 4);
  const binary = atob(normalized);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function credentialKey(sessionSecret: string, salt: Uint8Array): Promise<CryptoKey> {
  if (encoder.encode(sessionSecret).byteLength < 32) {
    throw new Error('credential encryption is unavailable');
  }
  const source = await crypto.subtle.importKey('raw', encoder.encode(sessionSecret), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: encoder.encode('BERTH workspace Cortensor credential AES-GCM v1'),
    },
    source,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function scopedEnvelopeKey(sessionSecret: string, scope: string, salt: Uint8Array): Promise<CryptoKey> {
  if (encoder.encode(sessionSecret).byteLength < 32) throw new Error('one-time response encryption is unavailable');
  const source = await crypto.subtle.importKey('raw', encoder.encode(sessionSecret), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: encoder.encode(`BERTH ${scope} AES-GCM v1`) },
    source,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptOneTimeResponse(
  sessionSecret: string,
  scope: string,
  plaintext: string,
): Promise<{ ciphertext_b64: string; nonce_b64: string; salt_b64: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const key = await scopedEnvelopeKey(sessionSecret, scope, salt);
  const aad = encoder.encode(`BERTH one-time response:${scope}:v1`);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce, additionalData: aad }, key, encoder.encode(plaintext),
  ));
  return { ciphertext_b64: encodeBase64Url(ciphertext), nonce_b64: encodeBase64Url(nonce), salt_b64: encodeBase64Url(salt) };
}

export async function decryptOneTimeResponse(
  sessionSecret: string,
  scope: string,
  encrypted: { ciphertext_b64: string; nonce_b64: string; salt_b64: string },
): Promise<string> {
  const salt = decodeBase64Url(encrypted.salt_b64);
  const nonce = decodeBase64Url(encrypted.nonce_b64);
  const ciphertext = decodeBase64Url(encrypted.ciphertext_b64);
  if (salt.byteLength !== 32 || nonce.byteLength !== 12 || ciphertext.byteLength < 17) {
    throw new Error('one-time response ciphertext is invalid');
  }
  const key = await scopedEnvelopeKey(sessionSecret, scope, salt);
  const aad = encoder.encode(`BERTH one-time response:${scope}:v1`);
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: aad }, key, ciphertext);
  return new TextDecoder().decode(plaintext);
}

export async function fingerprintWorkspaceCredential(sessionSecret: string, credential: string): Promise<string> {
  if (encoder.encode(sessionSecret).byteLength < 32 || !credential) {
    throw new Error('credential fingerprinting is unavailable');
  }
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(sessionSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = new Uint8Array(await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(`BERTH workspace credential fingerprint v1:${credential}`),
  ));
  return encodeBase64Url(digest);
}

export async function encryptWorkspaceCredential(
  sessionSecret: string,
  workspaceId: string,
  credential: string,
): Promise<{ ciphertext_b64: string; nonce_b64: string; salt_b64: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const key = await credentialKey(sessionSecret, salt);
  const aad = encoder.encode(`workspace:${workspaceId}:provider:cortensor:key:v1`);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: aad }, key, encoder.encode(credential)));
  return {
    ciphertext_b64: encodeBase64Url(ciphertext),
    nonce_b64: encodeBase64Url(nonce),
    salt_b64: encodeBase64Url(salt),
  };
}

export async function decryptWorkspaceCredential(
  sessionSecret: string,
  workspaceId: string,
  encrypted: { ciphertext_b64: string; nonce_b64: string; salt_b64: string },
): Promise<string> {
  const salt = decodeBase64Url(encrypted.salt_b64);
  const nonce = decodeBase64Url(encrypted.nonce_b64);
  const ciphertext = decodeBase64Url(encrypted.ciphertext_b64);
  if (salt.byteLength !== 32 || nonce.byteLength !== 12 || ciphertext.byteLength < 17) {
    throw new Error('workspace credential ciphertext is invalid');
  }
  const key = await credentialKey(sessionSecret, salt);
  const aad = encoder.encode(`workspace:${workspaceId}:provider:cortensor:key:v1`);
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: aad }, key, ciphertext);
  return new TextDecoder().decode(plaintext);
}
