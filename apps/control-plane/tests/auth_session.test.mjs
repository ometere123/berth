import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';
import { encryptWorkspaceCredential } from '../src/workspace_crypto.ts';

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
function request(path, { method = 'GET', body, auth, requestOrigin = origin, csrf = true, sourceIp = '192.0.2.12', idempotencyKey } = {}) {
  const headers = { 'content-type': 'application/json', 'cf-connecting-ip': sourceIp };
  if (requestOrigin) headers.origin = requestOrigin;
  if (auth?.cookie) headers.cookie = auth.cookie;
  if (method !== 'GET' && auth?.csrf && csrf) headers['x-berth-csrf'] = auth.csrf;
  if (method === 'POST' && path.endsWith('/auth/register')) headers['idempotency-key'] = 'session-registration-test-key-01';
  if (idempotencyKey) headers['idempotency-key'] = idempotencyKey;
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

test('workspace export omits credential, invitation, raw job prompt and model-output canaries', async () => {
  const db = new SqliteD1();
  try {
    const registration = await call(db, '/api/v1/auth/register', { method: 'POST', body: { workspace_label: 'Export privacy fixture' } });
    assert.equal(registration.response.status, 201, JSON.stringify(registration.body));
    const workspaceId = registration.body.data.workspace.id;
    const auth = authFrom(registration.response, registration.body.data);
    const accessKey = registration.body.data.access_key;
    const recoveryCode = registration.body.data.recovery_code;

    const providerKey = 'CT_PROVIDER_KEY_CANARY_4e59d5f1';
    const privatePrompt = 'PRIVATE_JOB_PROMPT_CANARY_9c230d45';
    const privateOutput = 'PRIVATE_MODEL_OUTPUT_CANARY_0bb1b0ed';
    const rawInvitation = 'berth_mem_INVITATION_CANARY_9c09e437';
    const sealed = await encryptWorkspaceCredential(secret, workspaceId, providerKey);
    db.sqlite.prepare(`INSERT INTO workspace_cortensor_credentials(
      workspace_id,credential_fingerprint,ciphertext_b64,nonce_b64,salt_b64,
      eligible_models_json,verified_at,enabled,created_at,updated_at
    ) VALUES(?,?,?,?,?,'[]',NULL,0,?,?)`).run(
      workspaceId, 'keyed-fingerprint-canary', sealed.ciphertext_b64,
      sealed.nonce_b64, sealed.salt_b64, new Date().toISOString(), new Date().toISOString(),
    );

    const now = new Date().toISOString();
    db.sqlite.prepare(`INSERT INTO workspace_invitations(
      id,workspace_id,membership_id,principal_id,role,credential_sha256,
      idempotency_key,invited_by,created_at,expires_at
    ) VALUES(?,?,?,?,?,?,?,?,?,?)`).run(
      'invite-fixture-id', workspaceId, 'invite-fixture-membership', 'invite-fixture-principal',
      'viewer', createHash('sha256').update(`membership:v1:${rawInvitation}`).digest('hex'),
      'privacy-fixture-invite', registration.body.data.membership.id, now,
      new Date(Date.now() + 3600000).toISOString(),
    );

    db.sqlite.prepare(`INSERT INTO jobs(
      id,workspace_id,kind,state,idempotency_key,created_at,output_json,payload_json
    ) VALUES(?,?,'WORKFLOW','FAILED',?,?,?,?)`).run(
      'job-export-privacy', workspaceId, 'privacy-export-run', now,
      JSON.stringify({ answer: privateOutput }), JSON.stringify({ question: privatePrompt }),
    );

    const exported = await call(db, `/api/v1/workspaces/${workspaceId}/export`, { auth });
    assert.equal(exported.response.status, 200, JSON.stringify(exported.body));
    const serialized = JSON.stringify(exported.body);
    for (const sensitive of [providerKey, privatePrompt, privateOutput, rawInvitation, accessKey, recoveryCode, auth.cookie, auth.csrf]) {
      assert.ok(!serialized.includes(sensitive), `workspace export leaked protected value: ${sensitive.split('_')[0]}`);
    }
    assert.ok(exported.body.data.omitted.includes('provider credentials'));
    assert.ok(exported.body.data.omitted.includes('invitation tokens'));
    assert.ok(exported.body.data.omitted.includes('raw job payloads and prompts'));
    assert.ok(exported.body.data.omitted.includes('credential hashes'));
  } finally { db.close(); }
});

test('runner health requires a BERTH response and never forwards the execution token or error body', async () => {
  const db = new SqliteD1();
  const savedFetch = globalThis.fetch;
  const auth = ownerAuth(signPayload(`owner:${Date.now() + 60000}`));
  const url = '/api/v1/health';
  let reply;
  const probes = [];
  globalThis.fetch = async (destination, init) => {
    probes.push({ path: new URL(destination).pathname, auth: new Headers(init.headers).get('authorization'), redirect: init.redirect });
    if (reply instanceof Error) throw reply;
    return reply;
  };
  try {
    reply = new Response('<html>not the runner</html>', { status: 200 });
    let result = (await call(db, url, { auth })).body.data;
    assert.equal(result.runner, 'UNAVAILABLE');
    assert.equal(result.reason, 'UNEXPECTED_RESPONSE');
    assert.equal(result.http_status, 200);
    reply = new Response('upstream-canary-not-for-operator', { status: 502 });
    result = (await call(db, url, { auth })).body.data;
    assert.equal(result.runner, 'UNAVAILABLE');
    assert.equal(result.reason, 'HTTP_ERROR');
    assert.equal(result.http_status, 502);
    assert.ok(!JSON.stringify(result).includes('upstream-canary'));
    reply = new DOMException('timed out', 'TimeoutError');
    result = (await call(db, url, { auth })).body.data;
    assert.equal(result.runner, 'UNKNOWN_COLD_START_OR_NETWORK');
    assert.equal(result.reason, 'TIMEOUT');
    reply = Response.json({ ok: true, service: 'berth-fixture-runner', mode: 'FIXTURE' });
    const live = await worker.fetch(request(url, { auth }), { ...env(db), BERTH_DATA_MODE: 'LIVE' }, { waitUntil() {} });
    assert.equal((await live.json()).data.reason, 'UNEXPECTED_RESPONSE');
    const revision = 'a'.repeat(40);
    reply = Response.json({ ok: true, service: 'berth-runner', sdk: '0.1.27', source_revision: revision,
      execution_policy: { sdk_completion_timeout_seconds: 240, llmctl_max_retries: 0, provider_fallback_enabled: false, unrelated: 'canary' },
    });
    result = (await call(db, url, { auth })).body.data;
    assert.equal(result.runner, 'READY');
    assert.equal(result.source_revision, revision);
    assert.deepEqual(result.execution_policy, { sdk_completion_timeout_seconds: 240, llmctl_max_retries: 0, provider_fallback_enabled: false });
    assert.equal(probes.length, 5);
    assert.ok(probes.every(p => p.path === '/healthz' && p.auth === null && p.redirect === 'manual'));
  } finally {
    globalThis.fetch = savedFetch;
    db.close();
  }
});

test('planning routes handle cold start, invalid replies and explicit retry without side effects', async () => {
  const db = new SqliteD1(), savedFetch = globalThis.fetch;
  const auth = ownerAuth(signPayload(`owner:${Date.now() + 60000}`));
  const manifest=JSON.stringify({max_resources:[{dimension:'REQUESTS',value:1},{dimension:'TOTAL_TOKENS',value:100}]});
  db.sqlite.prepare(`INSERT INTO workloads(id,workspace_id,title,adapter_id,revision,manifest_json,created_at)
    VALUES('fixture-demand','owner','Planning fixture','docs-assistance',1,?,datetime('now'))`).run(manifest);
  db.sqlite.prepare(`INSERT INTO workload_profiles(id,workspace_id,workload_id,revision,version,status,updated_at,revision_hash,model,
    sample_count,token_p95,request_count,run_count,successful_sample_count)
    VALUES('profile-fixture','owner','fixture-demand',1,1,'MEASURED',datetime('now'),?,'oss-20b',1,90,1,1,1)`)
    .run(createHash('sha256').update(manifest).digest('hex'));
  const evidenceBody={model:'oss-20b',horizon:4,concurrency:1,workloads:[
    {workload_id:'fixture-demand',quantity:1,deadline:4,priority:1,runs_per_day:1},
  ]};
  const pending = (table) => db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
  let reply, requested=[];
  globalThis.fetch=async (url,init)=>{
    requested.push(new URL(url).pathname);
    assert.equal(init.redirect,'manual');
    if(reply instanceof Error)throw reply;
    return reply;
  };
  try{
    for (const [response, route, body, code] of [
      [new Response('<html>private-upstream-canary</html>',{status:502}),'/api/v1/plans',{},'RUNNER_HTTP_UNAVAILABLE'],
      [new Response('<html>Loading free service</html>'),'/api/v1/evidence-plans',evidenceBody,'RUNNER_INVALID_RESPONSE'],
      [new DOMException('timeout','TimeoutError'),'/api/v1/simulate',{},'RUNNER_TIMEOUT'],
      [Response.json({solver_status:'OPTIMAL',verified:true,schedule:[]}),'/api/v1/evidence-plans',evidenceBody,'RUNNER_INVALID_RESPONSE'],
      [Response.json({solver_status:'OPTIMAL',verified:true,schedule:{'fixture-demand:1':-1}}),'/api/v1/evidence-plans',evidenceBody,'RUNNER_INVALID_RESPONSE'],
      [Response.json({solver_status:'OPTIMAL',verified:true,schedule:{'different-input-job':0}}),'/api/v1/evidence-plans',evidenceBody,'RUNNER_INVALID_RESPONSE'],
    ]) {
      reply=response;
      const result=await call(db,route,{method:'POST',auth,body});
      assert.equal(result.response.status,503,JSON.stringify(result.body));
      assert.equal(result.body.code,code);
      assert.equal(result.body.retryable,true);
      assert.ok(!JSON.stringify(result.body).includes('private-upstream-canary'));
      assert.equal(pending('verified_plans'),0);
    }
    assert.deepEqual(requested,['/internal/plan','/internal/plan','/internal/simulate','/internal/plan','/internal/plan','/internal/plan']);
    reply=Response.json({detail:[{msg:'bad input',input:'do-not-echo'}]},{status:422});
    const invalid=await call(db,'/api/v1/plans',{method:'POST',auth,body:{}});
    assert.equal(invalid.response.status,422);
    assert.equal(invalid.body.retryable,false);
    assert.ok(!JSON.stringify(invalid.body).includes('do-not-echo'));
    reply=Response.json({solver_status:'OPTIMAL',verified:true,schedule:{'fixture-demand:1':0}});
    const retried=await call(db,'/api/v1/evidence-plans',{method:'POST',auth,body:evidenceBody});
    assert.equal(retried.response.status,201,JSON.stringify(retried.body));
    assert.equal(retried.body.data.state,'VERIFIED');
    assert.equal(pending('verified_plans'),1);
    assert.equal(pending('jobs'),0);
    assert.equal(pending('schedules'),0);
    assert.equal(pending('verification_attempts'),0);
  }finally{globalThis.fetch=savedFetch;db.close()}
});
