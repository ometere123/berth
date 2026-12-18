import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: [new URL('../src/index.ts', import.meta.url).pathname],
  bundle: true, format: 'esm', platform: 'browser', target: 'es2022', write: false,
});
const worker = (await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`)).default;
const origin = 'https://console.fixture.invalid';
const secret = 'session-fixture-secret-long-enough-for-hmac-authentication';
const admin = 'not-a-production-owner-password';

class SqliteD1 {
  constructor() {
    this.sqlite = new DatabaseSync(':memory:');
    this.sqlite.exec('PRAGMA foreign_keys=ON');
    this.batchTail = Promise.resolve();
    const dir = new URL('../migrations/', import.meta.url);
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.sql')).sort()) {
      this.sqlite.exec(readFileSync(new URL(file, dir), 'utf8'));
    }
  }
  prepare(sql) {
    return {
      first: async () => this.sqlite.prepare(sql).get() ?? null,
      bind: (...values) => ({
        first: async () => this.sqlite.prepare(sql).get(...values) ?? null,
        all: async () => ({ results: this.sqlite.prepare(sql).all(...values) }),
        run: async () => {
          const result = this.sqlite.prepare(sql).run(...values);
          return { success: true, meta: { changes: Number(result.changes) } };
        },
      }),
    };
  }
  async batch(statements) {
    const previous = this.batchTail;
    let release;
    this.batchTail = new Promise((resolve) => { release = resolve; });
    await previous;
    try {
      this.sqlite.exec('BEGIN IMMEDIATE');
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      this.sqlite.exec('COMMIT');
      return results;
    } catch (error) {
      try { this.sqlite.exec('ROLLBACK'); } catch {}
      throw error;
    } finally { release(); }
  }
  close() { this.sqlite.close(); }
}

function env(db) {
  return { DB: db, SESSION_SECRET: secret, ADMIN_PASSWORD: admin, WEB_ORIGIN: origin,
    RUNNER_TOKEN: 'fixture-runner-token', RUNNER_URL: 'http://127.0.0.1:1',
    RUNNER_CREDENTIAL_SCOPE: 'workspace-v1', BERTH_DATA_MODE: 'FIXTURE' };
}
function request(path, { method = 'GET', body, auth, requestOrigin = origin, csrf = true, sourceIp = '192.0.2.12' } = {}) {
  const headers = { 'content-type': 'application/json', 'cf-connecting-ip': sourceIp };
  if (requestOrigin) headers.origin = requestOrigin;
  if (auth?.cookie) headers.cookie = auth.cookie;
  if (method !== 'GET' && auth?.csrf && csrf) headers['x-berth-csrf'] = auth.csrf;
  if (method === 'POST' && path.endsWith('/auth/register')) headers['idempotency-key'] = 'session-registration-test-key-01';
  return new Request(`https://control.test${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
async function call(db, path, options = {}) {
  const response = await worker.fetch(request(path, options), env(db), { waitUntil() {} });
  return { response, body: await response.json() };
}
function authFrom(response, data) {
  const cookies = response.headers.getSetCookie().map((entry) => entry.split(';', 1)[0]);
  return { cookie: cookies.join('; '), csrf: data.csrf };
}
function signPayload(payload) {
  const signature = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${Buffer.from(payload).toString('base64url')}.${signature}`;
}
function ownerAuth(token, csrf = 'fixture-csrf') {
  return { cookie: `berth_session=${token}; berth_csrf=${csrf}`, csrf };
}

test('new owner session renews with CSRF and absolute expiry, then logout revokes the whole family', async () => {
  const db = new SqliteD1();
  try {
    const login = await call(db, '/api/v1/auth/login', { method: 'POST', body: { password: admin } });
    assert.equal(login.response.status, 200);
    const original = authFrom(login.response, login.body.data);
    const tokenValue = original.cookie.match(/berth_session=([^;]+)/)?.[1];
    assert.equal(Buffer.from(tokenValue.split('.')[0], 'base64url').toString().split(':').length, 5);
    assert.equal((await call(db, '/api/v1/session', { auth: original })).response.status, 200);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NULL').get().n, 1);

    assert.equal((await call(db, '/api/v1/auth/refresh', { method: 'POST', auth: original, csrf: false })).response.status, 403);
    assert.equal((await call(db, '/api/v1/auth/refresh', { method: 'POST', auth: original, requestOrigin: 'https://evil.invalid' })).response.status, 403);
    const renewed = await call(db, '/api/v1/auth/refresh', { method: 'POST', auth: original, body: {} });
    assert.equal(renewed.response.status, 200, JSON.stringify(renewed.body));
    assert.equal(renewed.body.data.workspace_id, 'owner');
    assert.equal(renewed.body.data.csrf, original.csrf);
    const renewedAuth = authFrom(renewed.response, renewed.body.data);
    assert.notEqual(renewedAuth.cookie.match(/berth_session=([^;]+)/)?.[1], tokenValue);
    assert.equal((await call(db, '/api/v1/session', { auth: renewedAuth })).response.status, 200);
    assert.equal((await call(db, '/api/v1/session', { auth: original })).response.status, 200, 'overlapping session remains valid until expiry or family logout');
    const familyCount = db.sqlite.prepare('SELECT COUNT(DISTINCT family_id) AS n FROM auth_sessions WHERE revoked_at IS NULL').get().n;
    assert.equal(familyCount, 1);

    const logout = await call(db, '/api/v1/auth/logout', { method: 'POST', auth: renewedAuth, body: {} });
    assert.equal(logout.response.status, 200);
    assert.equal(logout.body.data.server_session_revoked, true);
    assert.ok(logout.response.headers.getSetCookie().every((value) => /Max-Age=0/.test(value)));
    assert.equal((await call(db, '/api/v1/session', { auth: original })).response.status, 401);
    assert.equal((await call(db, '/api/v1/session', { auth: renewedAuth })).response.status, 401);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM auth_sessions WHERE revoked_at IS NOT NULL').get().n, 2);
  } finally { db.close(); }
});

test('tenant refresh preserves scope and role, but revoked memberships cannot refresh', async () => {
  const db = new SqliteD1();
  try {
    const registration = await call(db, '/api/v1/auth/register', { method: 'POST', body: { workspace_label: 'Session tenant' } });
    assert.equal(registration.response.status, 201, JSON.stringify(registration.body));
    const tenantAuth = authFrom(registration.response, registration.body.data);
    const original = await call(db, '/api/v1/session', { auth: tenantAuth });
    assert.equal(original.response.status, 200);
    assert.equal(original.body.data.workspace_id, registration.body.data.workspace.id);
    assert.equal(original.body.data.role, 'owner');

    const renewed = await call(db, '/api/v1/auth/refresh', { method: 'POST', auth: tenantAuth, body: {} });
    assert.equal(renewed.response.status, 200, JSON.stringify(renewed.body));
    const renewedAuth = authFrom(renewed.response, renewed.body.data);
    const scoped = await call(db, '/api/v1/session', { auth: renewedAuth });
    assert.equal(scoped.response.status, 200);
    assert.equal(scoped.body.data.workspace_id, registration.body.data.workspace.id);

    db.sqlite.prepare('UPDATE workspace_memberships SET revoked_at=datetime(\'now\') WHERE id=? AND workspace_id=?')
      .run(registration.body.data.membership.id, registration.body.data.workspace.id);
    assert.equal((await call(db, '/api/v1/auth/refresh', { method: 'POST', auth: renewedAuth, body: {} })).response.status, 401);
  } finally { db.close(); }
});

test('expired legacy sessions cannot be refreshed and late sessions cannot exceed absolute lifetime', async () => {
  const db = new SqliteD1();
  try {
    const expired = signPayload(`owner:${Date.now() - 1}`);
    assert.equal((await call(db, '/api/v1/auth/refresh', { method: 'POST', auth: ownerAuth(expired), body: {} })).response.status, 401);

    const now = Date.now(), issued = now - 23 * 60 * 60 * 1000, absolute = issued + 24 * 60 * 60 * 1000;
    const expires = now + 30 * 60 * 1000, family = crypto.randomUUID(), jti = randomBytes(32).toString('base64url');
    const sessionHash = createHash('sha256').update(`auth-session:v1:${jti}`).digest('hex');
    db.sqlite.prepare('INSERT INTO auth_sessions(session_hash,family_id,workspace_id,membership_id,session_version,issued_at_ms,expires_at_ms,absolute_expires_at_ms,created_at) VALUES(?,? ,\'owner\',NULL,1,?,?,?,?)')
      .run(sessionHash, family, issued, expires, absolute, new Date(now).toISOString());
    const lateToken = signPayload(`owner:${jti}:${issued}:${absolute}:${expires}`);
    const refreshed = await call(db, '/api/v1/auth/refresh', { method: 'POST', auth: ownerAuth(lateToken), body: {} });
    assert.equal(refreshed.response.status, 200, JSON.stringify(refreshed.body));
    const newExpiry = Date.parse(refreshed.body.data.expires_at);
    assert.ok(newExpiry > now && newExpiry <= absolute);
    assert.equal(Date.parse(refreshed.body.data.absolute_expires_at), absolute);
  } finally { db.close(); }
});

test('legacy owner session refresh and logout revoke the stateless cookie server-side', async () => {
  const db = new SqliteD1();
  try {
    const legacy = signPayload(`owner:${Date.now() + 60 * 60 * 1000}`), auth = ownerAuth(legacy);
    assert.equal((await call(db, '/api/v1/session', { auth })).response.status, 200);
    const refreshed = await call(db, '/api/v1/auth/refresh', { method: 'POST', auth, body: {} });
    assert.equal(refreshed.response.status, 200, JSON.stringify(refreshed.body));
    assert.equal((await call(db, '/api/v1/session', { auth })).response.status, 401, 'refresh revokes the prior legacy token');

    const newerLegacy = signPayload(`owner:${Date.now() + 60 * 60 * 1000}`), newerAuth = ownerAuth(newerLegacy);
    assert.equal((await call(db, '/api/v1/session', { auth: newerAuth })).response.status, 200);
    const logout = await call(db, '/api/v1/auth/logout', { method: 'POST', auth: newerAuth, body: {} });
    assert.equal(logout.response.status, 200);
    assert.equal(logout.body.data.server_session_revoked, true);
    assert.equal((await call(db, '/api/v1/session', { auth: newerAuth })).response.status, 401);
  } finally { db.close(); }
});
