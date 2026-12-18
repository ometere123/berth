import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createHash, createHmac } from 'node:crypto';
import { build } from 'esbuild';

// Bundle the actual Worker entry as Wrangler does, then exercise it with the
// D1 SQL semantics backed by SQLite and the repository's real migrations.
const bundle = await build({
  entryPoints: [new URL('../src/index.ts', import.meta.url).pathname],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  write: false,
});
const worker = (await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`)).default;

const jobId = '11111111-1111-4111-8111-111111111111';
const tenantWorkspace = '22222222-2222-4222-8222-222222222222';
const otherWorkspace = '33333333-3333-4333-8333-333333333333';
const runnerToken = 'lease-test-runner-token';

class SqliteD1 {
  constructor() {
    this.sqlite = new DatabaseSync(':memory:');
    this.sqlite.exec('PRAGMA foreign_keys=ON');
    this.batchTail = Promise.resolve();
    const migrationDirectory = new URL('../migrations/', import.meta.url);
    for (const file of readdirSync(migrationDirectory).filter((name) => name.endsWith('.sql')).sort()) {
      this.sqlite.exec(readFileSync(new URL(file, migrationDirectory), 'utf8'));
    }
  }

  prepare(sql) {
    return {
      first: async () => this.first(sql, []),
      run: async () => this.run(sql, []),
      all: async () => this.all(sql, []),
      bind: (...values) => ({
        first: async () => this.first(sql, values),
        run: async () => this.run(sql, values),
        all: async () => this.all(sql, values),
      }),
    };
  }

  async first(sql, values) {
    return this.sqlite.prepare(sql).get(...values) ?? null;
  }

  async all(sql, values) {
    return { results: this.sqlite.prepare(sql).all(...values) };
  }

  async run(sql, values) {
    const result = this.sqlite.prepare(sql).run(...values);
    return { success: true, meta: { changes: Number(result.changes) } };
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
    } finally {
      release();
    }
  }

  seedJob({ workspaceId = 'owner', fencingToken = 7, leaseModifier = '+2 minutes' } = {}) {
    if (workspaceId !== 'owner') {
      this.sqlite.prepare(`INSERT INTO workspaces(id,label,founder_principal_id,source,created_at,owner_key_confirmed_at)
        VALUES(?, 'Lease test tenant', 'tenant-principal', 'OWNER_MANAGED', datetime('now'), datetime('now'))`).run(workspaceId);
      this.sqlite.prepare(`INSERT INTO workspace_execution_budgets(
        workspace_id,request_cap,token_cap,enabled,provider_free_plan_confirmed,updated_at,updated_by,
        provider_billing_acknowledged,execution_consent_at,execution_consent_id,
        provider_plan_attestation,provider_entitlement_status
      ) VALUES(?,2,10000,1,1,datetime('now'),'test',1,datetime('now'),'consent-test','FREE','USER_ATTESTED_NOT_INDEPENDENTLY_VERIFIED')`).run(workspaceId);
      this.sqlite.prepare(`INSERT INTO workspace_provider_consents(
        id,workspace_id,principal_id,request_cap,token_cap,provider_plan_attestation,
        accepts_provider_billing_risk,consent_execution,consent_version,created_at
      ) VALUES('consent-test',?,'tenant-principal',2,10000,'FREE',1,1,'fixture-v1',datetime('now'))`).run(workspaceId);
      this.sqlite.prepare(`INSERT INTO workspace_cortensor_credentials(
        workspace_id,credential_fingerprint,ciphertext_b64,nonce_b64,salt_b64,
        eligible_models_json,verified_at,enabled,created_at,updated_at
      ) VALUES(?,'fingerprint-test','ciphertext-test','nonce-test','salt-test','["oss-20b"]',datetime('now'),1,datetime('now'),datetime('now'))`).run(workspaceId);
    }
    this.sqlite.prepare(`INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,created_at,
      lease_expires_at,fencing_token,payload_json)
      VALUES(?,?,'docs-assistance','RUNNING','job-idempotency',datetime('now'),datetime('now',?),?,?)`)
      .run(jobId, workspaceId, leaseModifier, fencingToken, JSON.stringify({ model: 'oss-20b' }));
  }

  close() { this.sqlite.close(); }
}

function env(db) {
  return {
    DB: db,
    SESSION_SECRET: 'lease-heartbeat-test-session-secret-that-is-long-enough',
    ADMIN_PASSWORD: 'unused-test-admin-password',
    RUNNER_TOKEN: runnerToken,
    RUNNER_CREDENTIAL_SCOPE: 'workspace-v1',
    WEB_ORIGIN: 'https://console.fixture.invalid',
  };
}

function ownerSessionCookie(secret) {
  const payload = `owner:${Date.now() + 60_000}`;
  const signature = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${Buffer.from(payload).toString('base64url')}.${signature}`;
}

async function ownerMutation(db, path, body) {
  const csrf = 'cancel-fixture-csrf-token';
  const request = new Request(`https://control.test${path}`, {
    method: 'POST',
    headers: {
      origin: 'https://console.fixture.invalid',
      cookie: `berth_session=${ownerSessionCookie(env(db).SESSION_SECRET)}; berth_csrf=${csrf}`,
      'x-berth-csrf': csrf,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const response = await worker.fetch(request, env(db), { waitUntil() {} });
  return { response, body: await response.json() };
}

function request({ token = runnerToken, workspaceId = 'owner', fencingToken = 7, key = 'lease-renewal-test-key-0001', id = jobId } = {}) {
  return new Request(`https://control.test/internal/jobs/${id}/lease/renew`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'idempotency-key': key },
    body: JSON.stringify({ workspace_id: workspaceId, fencing_token: fencingToken }),
  });
}

async function call(db, options) {
  const response = await worker.fetch(request(options), env(db), { waitUntil() {} });
  return { response, body: await response.json() };
}

function settlementRequest(body, token = runnerToken) {
  return new Request('https://control.test/internal/settle', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function reservationRequest(body, token = runnerToken) {
  return new Request('https://control.test/internal/reserve', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function settle(db, body) {
  const response = await worker.fetch(settlementRequest(body), env(db), { waitUntil() {} });
  return { response, body: await response.json() };
}

async function reserve(db, body) {
  const response = await worker.fetch(reservationRequest(body), env(db), { waitUntil() {} });
  return { response, body: await response.json() };
}

function seedOwnerGrant(db) {
  db.sqlite.prepare("INSERT INTO verification_grant(id,request_cap,token_cap,source) VALUES('initial-2026-12-16',30,50000,'FIXTURE')").run();
  db.sqlite.prepare("INSERT INTO verification_grant_extensions(id,grant_id,request_delta,token_delta,authorization_ref,created_at) VALUES('owner-extension-2026-12-16','initial-2026-12-16',0,50000,'Owner-authorized cumulative free-plan verification ceiling raised from 50000 to 100000 tokens; request ceiling remains 30.','fixture')").run();
}

function seedOwnerAttempt(db, id, reservedTokens = 400) {
  seedOwnerGrant(db);
  db.sqlite.prepare(`INSERT INTO verification_attempts(
    id,workspace_id,model,state,reserved_tokens,actual_tokens,http_status,started_at,job_id,workload_id,session_id
  ) VALUES(?,'owner','oss-20b','RESERVED',?,NULL,NULL,datetime('now'),?,'docs-assistance','fixture-session')`)
    .run(id, reservedTokens, jobId);
}

test('authenticated RUNNING job lease renews by no more than eight minutes in atomic SQLite batch', async () => {
  const db = new SqliteD1();
  try {
    db.seedJob();
    const old = Date.parse(db.sqlite.prepare('SELECT lease_expires_at FROM jobs WHERE id=?').get(jobId).lease_expires_at);
    const { response, body } = await call(db, {});
    assert.equal(response.status, 200, JSON.stringify(body));
    assert.equal(body.data.renewed, true);
    assert.equal(body.data.replayed, false);
    assert.equal(body.data.workspace_id, 'owner');
    const expiresAt = Date.parse(body.data.lease_expires_at);
    assert.ok(expiresAt > old);
    const bounded = db.sqlite.prepare("SELECT julianday(?)<=julianday('now','+8 minutes') AS ok").get(body.data.lease_expires_at).ok;
    assert.equal(bounded, 1, 'D1 expiry must remain within its own eight-minute bound');
    assert.equal(db.sqlite.prepare('SELECT lease_expires_at FROM jobs WHERE id=?').get(jobId).lease_expires_at, body.data.lease_expires_at);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM job_lease_renewals').get().n, 1);
  } finally { db.close(); }
});

test('expired, stale-fence, and revoked tenant leases are rejected without mutation', async () => {
  const expired = new SqliteD1();
  try {
    expired.seedJob({ leaseModifier: '-1 second' });
    assert.equal((await call(expired, {})).response.status, 409);
    assert.equal(expired.sqlite.prepare('SELECT COUNT(*) AS n FROM job_lease_renewals').get().n, 0);
  } finally { expired.close(); }

  const stale = new SqliteD1();
  try {
    stale.seedJob();
    assert.equal((await call(stale, { fencingToken: 6 })).response.status, 409);
    assert.equal(stale.sqlite.prepare('SELECT COUNT(*) AS n FROM job_lease_renewals').get().n, 0);
  } finally { stale.close(); }

  const revoked = new SqliteD1();
  try {
    revoked.seedJob({ workspaceId: tenantWorkspace });
    revoked.sqlite.prepare("UPDATE workspace_cortensor_credentials SET enabled=0,revoked_at=datetime('now') WHERE workspace_id=?").run(tenantWorkspace);
    assert.equal((await call(revoked, { workspaceId: tenantWorkspace })).response.status, 409);
    assert.equal(revoked.sqlite.prepare('SELECT COUNT(*) AS n FROM job_lease_renewals').get().n, 0);
  } finally { revoked.close(); }
});

test('service authentication and persisted tenant scope are both required', async () => {
  const unauthorized = new SqliteD1();
  try {
    unauthorized.seedJob();
    assert.equal((await call(unauthorized, { token: 'wrong-token' })).response.status, 401);
    assert.equal(unauthorized.sqlite.prepare('SELECT COUNT(*) AS n FROM job_lease_renewals').get().n, 0);
  } finally { unauthorized.close(); }

  const tenant = new SqliteD1();
  try {
    tenant.seedJob({ workspaceId: tenantWorkspace });
    assert.equal((await call(tenant, { workspaceId: otherWorkspace })).response.status, 409);
    assert.equal(tenant.sqlite.prepare('SELECT COUNT(*) AS n FROM job_lease_renewals').get().n, 0);
    const result = await call(tenant, { workspaceId: tenantWorkspace });
    assert.equal(result.response.status, 200, JSON.stringify(result.body));
    assert.equal(result.body.data.workspace_id, tenantWorkspace);
    assert.doesNotMatch(JSON.stringify(result.body), /ciphertext-test|nonce-test|fingerprint-test/);
  } finally { tenant.close(); }
});

test('idempotent retry returns the original renewal without extending or shortening later leases', async () => {
  const db = new SqliteD1();
  try {
    db.seedJob();
    const first = await call(db, { key: 'lease-renewal-idempotency-0001' });
    assert.equal(first.response.status, 200, JSON.stringify(first.body));
    const firstExpiry = first.body.data.lease_expires_at;
    const retry = await call(db, { key: 'lease-renewal-idempotency-0001' });
    assert.equal(retry.response.status, 200);
    assert.equal(retry.body.data.replayed, true);
    assert.equal(retry.body.data.lease_expires_at, firstExpiry);
    assert.equal(db.sqlite.prepare('SELECT lease_expires_at FROM jobs WHERE id=?').get(jobId).lease_expires_at, firstExpiry);

    const later = await call(db, { key: 'lease-renewal-idempotency-0002' });
    assert.equal(later.response.status, 200, JSON.stringify(later.body));
    assert.ok(Date.parse(later.body.data.lease_expires_at) >= Date.parse(firstExpiry));
    const newestExpiry = db.sqlite.prepare('SELECT lease_expires_at FROM jobs WHERE id=?').get(jobId).lease_expires_at;
    const oldReplay = await call(db, { key: 'lease-renewal-idempotency-0001' });
    assert.equal(oldReplay.response.status, 200);
    assert.equal(oldReplay.body.data.lease_expires_at, firstExpiry);
    assert.equal(db.sqlite.prepare('SELECT lease_expires_at FROM jobs WHERE id=?').get(jobId).lease_expires_at, newestExpiry);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM job_lease_renewals').get().n, 2);
  } finally { db.close(); }
});

test('concurrent retries with the same key settle one renewal and replay the same result', async () => {
  const db = new SqliteD1();
  try {
    db.seedJob();
    const opts = { key: 'lease-renewal-concurrent-0001' };
    const results = await Promise.all([call(db, opts), call(db, opts)]);
    assert.deepEqual(results.map((item) => item.response.status).sort(), [200, 200]);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM job_lease_renewals').get().n, 1);
    assert.equal(results[0].body.data.lease_expires_at, results[1].body.data.lease_expires_at);
    assert.ok(results.some((item) => item.body.data.replayed));
  } finally { db.close(); }
});

test('settlement callback retry with identical terminal fields is idempotent and conflicting replay is rejected', async () => {
  const db = new SqliteD1();
  const attemptId = 'attempt-settlement-idempotency';
  const callback = {
    id: attemptId,
    state: 'SUCCEEDED',
    actual_tokens: 128,
    http_status: 200,
    provider_request_id: 'gw-fixture-123',
    actual_model: 'oss-20b',
    provider_latency_ms: 12000,
    settlement_source: 'openminion_provider_response',
  };
  try {
    seedOwnerAttempt(db, attemptId);
    const first = await settle(db, callback);
    assert.equal(first.response.status, 200, JSON.stringify(first.body));
    assert.equal(first.body.data.replayed, false);
    const persisted = db.sqlite.prepare('SELECT state,actual_tokens,http_status,finished_at,provider_request_id,actual_model,provider_latency_ms,settlement_source FROM verification_attempts WHERE id=?').get(attemptId);
    assert.deepEqual([persisted.state,persisted.actual_tokens,persisted.http_status,persisted.provider_request_id,persisted.actual_model,persisted.provider_latency_ms,persisted.settlement_source],
      ['SUCCEEDED',128,200,'gw-fixture-123','oss-20b',12000,'openminion_provider_response']);

    const replay = await settle(db, callback);
    assert.equal(replay.response.status, 200, JSON.stringify(replay.body));
    assert.equal(replay.body.data.replayed, true);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM verification_attempts WHERE id=?').get(attemptId).n, 1);
    assert.equal(db.sqlite.prepare('SELECT finished_at FROM verification_attempts WHERE id=?').get(attemptId).finished_at, persisted.finished_at,
      'a replay must not rewrite settlement time or accounting');

    const conflict = await settle(db, { ...callback, actual_tokens: 129 });
    assert.equal(conflict.response.status, 409);
    const unchanged = db.sqlite.prepare('SELECT state,actual_tokens,http_status,provider_request_id FROM verification_attempts WHERE id=?').get(attemptId);
    assert.deepEqual({ ...unchanged }, { state:'SUCCEEDED',actual_tokens:128,http_status:200,provider_request_id:'gw-fixture-123' });
  } finally { db.close(); }
});

test('concurrent identical settlement callbacks commit once and late success cannot clear unknown hold', async () => {
  const concurrent = new SqliteD1();
  const attemptId = 'attempt-settlement-concurrent';
  const callback = {
    id: attemptId, state: 'SUCCEEDED', actual_tokens: 97,
    http_status: 200, provider_request_id: 'gw-concurrent-123', actual_model: 'oss-20b',
    provider_latency_ms: 8000, settlement_source: 'openminion_provider_response',
  };
  try {
    seedOwnerAttempt(concurrent, attemptId);
    const results = await Promise.all([settle(concurrent, callback), settle(concurrent, callback)]);
    assert.deepEqual(results.map((item) => item.response.status).sort(), [200, 200]);
    assert.equal(results.filter((item) => item.body.data.replayed).length, 1);
    assert.equal(concurrent.sqlite.prepare('SELECT COUNT(*) AS n FROM verification_attempts WHERE id=?').get(attemptId).n, 1);
    assert.equal(concurrent.sqlite.prepare('SELECT actual_tokens FROM verification_attempts WHERE id=?').get(attemptId).actual_tokens, 97);
  } finally { concurrent.close(); }

  const unknown = new SqliteD1();
  const unknownId = 'attempt-settlement-unknown';
  try {
    seedOwnerAttempt(unknown, unknownId, 2400);
    const timeout = await settle(unknown, {
      id: unknownId, state: 'UNKNOWN', actual_tokens: null,
      http_status: null, provider_request_id: 'gw-timeout-unknown', actual_model: null,
      provider_latency_ms: null, settlement_source: 'settlement_acknowledgement_unknown',
    });
    assert.equal(timeout.response.status, 200, JSON.stringify(timeout.body));
    const lateSuccess = await settle(unknown, {
      id: unknownId, state: 'SUCCEEDED', actual_tokens: 34,
      http_status: 200, provider_request_id: 'gw-timeout-unknown', actual_model: 'oss-20b',
      provider_latency_ms: 9000, settlement_source: 'openminion_provider_response',
    });
    assert.equal(lateSuccess.response.status, 409);
    assert.deepEqual({ ...unknown.sqlite.prepare('SELECT state,actual_tokens,reserved_tokens FROM verification_attempts WHERE id=?').get(unknownId) },
      { state:'UNKNOWN',actual_tokens:null,reserved_tokens:2400 });
  } finally { unknown.close(); }
});

test('exact reservation retry replays one held attempt; conflicting, settled, and unknown reuse fail closed', async () => {
  const db = new SqliteD1();
  const attemptId = 'attempt-reservation-idempotency';
  const body = { id:attemptId,model:'oss-20b',reserve_tokens:1024,job_id:jobId,workload_id:'docs-assistance',session_id:'reservation-session' };
  try {
    seedOwnerGrant(db);
    db.seedJob();
    const first = await reserve(db, body);
    assert.equal(first.response.status, 200, JSON.stringify(first.body));
    assert.equal(first.body.data.reserved, true);
    assert.equal(first.body.data.replayed, false);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM verification_attempts WHERE id=?').get(attemptId).n, 1);
    assert.equal(db.sqlite.prepare('SELECT SUM(reserved_tokens) AS n FROM verification_attempts WHERE job_id=?').get(jobId).n, 1024);

    const retry = await reserve(db, body);
    assert.equal(retry.response.status, 200, JSON.stringify(retry.body));
    assert.equal(retry.body.data.replayed, true);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM verification_attempts WHERE id=?').get(attemptId).n, 1);
    assert.equal(db.sqlite.prepare('SELECT SUM(reserved_tokens) AS n FROM verification_attempts WHERE job_id=?').get(jobId).n, 1024,
      'a lost reserve acknowledgment must not create a second hold');

    const otherJobId = '77777777-7777-4777-8777-777777777777';
    db.sqlite.prepare("INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,created_at) VALUES(?,'owner','docs-assistance','RUNNING','reservation-other-job',datetime('now'))").run(otherJobId);
    for (const changed of [
      { reserve_tokens:2048 }, { model:'qwen' }, { job_id:otherJobId },
      { workload_id:'different-workload' }, { session_id:'different-session' },
    ]) {
      const conflict = await reserve(db, { ...body, ...changed });
      assert.equal(conflict.response.status, 409, `changed reservation binding must conflict: ${JSON.stringify(changed)}`);
    }
    assert.equal((await reserve(db, { ...body, workspace_id:tenantWorkspace })).response.status, 403,
      'a workspace mismatch must be rejected before disclosing or replaying the attempt');
    assert.equal(db.sqlite.prepare('SELECT reserved_tokens FROM verification_attempts WHERE id=?').get(attemptId).reserved_tokens, 1024);

    db.sqlite.prepare("UPDATE verification_attempts SET state='UNKNOWN' WHERE id=?").run(attemptId);
    const unknownReuse = await reserve(db, body);
    assert.equal(unknownReuse.response.status, 409);
    assert.deepEqual({ ...db.sqlite.prepare('SELECT state,actual_tokens,reserved_tokens FROM verification_attempts WHERE id=?').get(attemptId) },
      { state:'UNKNOWN',actual_tokens:null,reserved_tokens:1024 });

    const settledId = 'attempt-reservation-settled';
    const settledJobId = '66666666-6666-4666-8666-666666666666';
    db.sqlite.prepare("INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,created_at) VALUES(?,'owner','docs-assistance','RUNNING','reservation-settled-job',datetime('now'))").run(settledJobId);
    const settledBody = { ...body, id:settledId, job_id:settledJobId };
    assert.equal((await reserve(db, settledBody)).response.status, 200);
    db.sqlite.prepare("UPDATE verification_attempts SET state='SUCCEEDED',actual_tokens=90,http_status=200 WHERE id=?").run(settledId);
    assert.equal((await reserve(db, settledBody)).response.status, 409,
      'a terminal attempt ID must not authorize another provider request');
    assert.equal(db.sqlite.prepare('SELECT actual_tokens FROM verification_attempts WHERE id=?').get(settledId).actual_tokens, 90);
  } finally { db.close(); }
});

test('concurrent exact reservation retries create one committed attempt and share its result', async () => {
  const db = new SqliteD1();
  const attemptId = 'attempt-reservation-concurrent';
  const body = { id:attemptId,model:'oss-20b',reserve_tokens:777,job_id:jobId,workload_id:'docs-assistance',session_id:'concurrent-reservation-session' };
  try {
    seedOwnerGrant(db);
    db.seedJob();
    const results = await Promise.all([reserve(db, body), reserve(db, body)]);
    assert.deepEqual(results.map((item) => item.response.status).sort(), [200,200]);
    assert.equal(results.filter((item) => item.body.data.replayed).length, 1);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM verification_attempts WHERE id=?').get(attemptId).n, 1);
    assert.equal(db.sqlite.prepare('SELECT SUM(reserved_tokens) AS n FROM verification_attempts WHERE job_id=?').get(jobId).n, 777);
  } finally { db.close(); }
});

test('tenant reservation replay remains isolated and is denied after credential revocation', async () => {
  const db = new SqliteD1();
  const tenantAttemptId = 'attempt-tenant-reservation-idempotency';
  const body = { id:tenantAttemptId,workspace_id:tenantWorkspace,model:'oss-20b',reserve_tokens:640,job_id:jobId,workload_id:'docs-assistance',session_id:'tenant-reservation-session' };
  try {
    db.seedJob({ workspaceId:tenantWorkspace });
    const first = await reserve(db, body);
    assert.equal(first.response.status, 200, JSON.stringify(first.body));
    assert.equal(first.body.data.accounting_scope, 'WORKSPACE_ONLY');
    const replay = await reserve(db, body);
    assert.equal(replay.response.status, 200, JSON.stringify(replay.body));
    assert.equal(replay.body.data.replayed, true);
    assert.equal(db.sqlite.prepare("SELECT COUNT(*) AS n FROM verification_attempts WHERE workspace_id=? AND id=?").get(tenantWorkspace,tenantAttemptId).n, 1);
    assert.equal(db.sqlite.prepare("SELECT COUNT(*) AS n FROM verification_attempts WHERE workspace_id='owner'").get().n, 0);

    db.sqlite.prepare("UPDATE workspace_cortensor_credentials SET enabled=0,revoked_at=datetime('now') WHERE workspace_id=?").run(tenantWorkspace);
    const afterRevocation = await reserve(db, body);
    assert.equal(afterRevocation.response.status, 409);
    assert.equal(db.sqlite.prepare("SELECT COUNT(*) AS n FROM verification_attempts WHERE workspace_id=? AND id=?").get(tenantWorkspace,tenantAttemptId).n, 1);
  } finally { db.close(); }
});

test('queue dispatch forwards the claimed fencing token to the runner', async () => {
  const db = new SqliteD1();
  const queuedJobId = '44444444-4444-4444-8444-444444444444';
  const workloadId = '55555555-5555-4555-8555-555555555555';
  const payload = {
    workload_id: workloadId,
    revision: 1,
    adapter_id: 'docs-assistance',
    question: 'Explain the fixture lease behavior',
    model: 'oss-20b',
    workload_intent: 'Verify that queue dispatch carries the active fence',
    acceptance_criteria: ['citation:berth:planning:v1'],
  };
  db.sqlite.prepare(`INSERT INTO jobs(
    id,workspace_id,kind,state,idempotency_key,created_at,payload_json,revision_hash
  ) VALUES(?, 'owner', 'docs-assistance', 'QUEUED', 'queue-lease-fixture', datetime('now'), ?, 'revision-hash')`)
    .run(queuedJobId, JSON.stringify(payload));

  const previousFetch = globalThis.fetch;
  let dispatched;
  let dispatchCount = 0;
  let acknowledgments = 0;
  let retried = false;
  globalThis.fetch = async (url, init) => {
    dispatchCount += 1;
    dispatched = { url: String(url), body: JSON.parse(String(init.body)) };
    return new Response(JSON.stringify({ detail: { code: 'FIXTURE_REJECTED' } }), {
      status: 422,
      headers: { 'content-type': 'application/json' },
    });
  };
  try {
    await worker.queue({
      queue: 'berth-executions',
      messages: ['queue-message-fixture', 'queue-message-duplicate-fixture'].map((id) => ({
        id,
        body: { job_id: queuedJobId },
        attempts: 1,
        timestamp: new Date(),
        ack() { acknowledgments += 1; },
        retry() { retried = true; },
      })),
    }, {
      ...env(db),
      RUNNER_URL: 'https://runner.fixture.invalid',
      RUNNER_TOKEN: runnerToken,
    });
  } finally {
    globalThis.fetch = previousFetch;
    db.close();
  }

  assert.equal(dispatched.url, 'https://runner.fixture.invalid/internal/execute');
  assert.equal(dispatched.body.job_id, queuedJobId);
  assert.equal(dispatched.body.fencing_token, 1);
  assert.equal(dispatchCount, 1, 'redelivery of a terminal job must not dispatch another runner request');
  assert.equal(acknowledgments, 2);
  assert.equal(retried, false);
});

test('expired leased job is safely recovered after a runner restart with a fresh fence', async () => {
  const db = new SqliteD1();
  const payload = {
    workload_id: '55555555-5555-4555-8555-555555555555',
    revision: 1,
    adapter_id: 'docs-assistance',
    question: 'Explain the recovered queue lease',
    model: 'oss-20b',
    workload_intent: 'Verify restart recovery does not reuse an expired fence',
    acceptance_criteria: ['citation:berth:planning:v1'],
  };
  db.seedJob({ fencingToken: 4, leaseModifier: '-1 second' });
  db.sqlite.prepare("UPDATE jobs SET state='LEASED',payload_json=?,revision_hash='restart-fixture-revision' WHERE id=?")
    .run(JSON.stringify(payload), jobId);
  const previousFetch = globalThis.fetch;
  let dispatched;
  let acknowledgments = 0;
  globalThis.fetch = async (url, init) => {
    dispatched = { url: String(url), body: JSON.parse(String(init.body)) };
    return new Response(JSON.stringify({ detail: { code: 'FIXTURE_REJECTED' } }), {
      status: 422,
      headers: { 'content-type': 'application/json' },
    });
  };
  try {
    await worker.queue({
      queue: 'berth-executions',
      messages: [{
        id: 'recovered-after-restart', body: { job_id: jobId }, attempts: 2,
        timestamp: new Date(), ack() { acknowledgments += 1; }, retry() { assert.fail('expired lease should be reclaimed'); },
      }],
    }, { ...env(db), RUNNER_URL: 'https://runner.fixture.invalid' });
  } finally {
    globalThis.fetch = previousFetch;
    db.close();
  }
  assert.equal(dispatched.url, 'https://runner.fixture.invalid/internal/execute');
  assert.equal(dispatched.body.fencing_token, 6, 'expired lease recovery and claim must advance the fence twice');
  assert.equal(acknowledgments, 1);
});

test('expired running job after restart becomes unknown and is never redispatched', async () => {
  const db = new SqliteD1();
  db.seedJob({ fencingToken: 8, leaseModifier: '-1 second' });
  seedOwnerAttempt(db, 'expired-lease-held-attempt', 900);
  const previousFetch = globalThis.fetch;
  let dispatchCount = 0;
  let acknowledgments = 0;
  globalThis.fetch = async () => {
    dispatchCount += 1;
    throw new Error('an expired RUNNING job must not be dispatched again');
  };
  try {
    await worker.queue({
      queue: 'berth-executions',
      messages: [{
        id: 'unknown-after-restart', body: { job_id: jobId }, attempts: 3,
        timestamp: new Date(), ack() { acknowledgments += 1; }, retry() { assert.fail('uncertain provider outcome must not be retried'); },
      }],
    }, env(db));
  } finally {
    globalThis.fetch = previousFetch;
  }
  const job = db.sqlite.prepare('SELECT state,error_code,fencing_token,lease_expires_at FROM jobs WHERE id=?').get(jobId);
  const attempt = db.sqlite.prepare('SELECT state,reserved_tokens,actual_tokens,settlement_source FROM verification_attempts WHERE id=?').get('expired-lease-held-attempt');
  db.close();
  assert.deepEqual({ ...attempt }, { state: 'UNKNOWN', reserved_tokens: 900, actual_tokens: null, settlement_source: 'LEASE_EXPIRED_OUTCOME_UNKNOWN' });
  assert.equal(dispatchCount, 0);
  assert.equal(acknowledgments, 1);
  assert.equal(job.state, 'UNKNOWN_OUTCOME');
  assert.equal(job.error_code, 'LEASE_EXPIRED_OUTCOME_UNKNOWN');
  assert.equal(job.fencing_token, 9);
  assert.equal(job.lease_expires_at, null);
});

function scheduleFixture(db, { id, dueIn = -60, approvalExpiresIn = 600, planWorkspace = 'owner' }) {
  const now = Date.now();
  const dueAt = new Date(now + dueIn * 1000).toISOString();
  const expiresAt = new Date(now + approvalExpiresIn * 1000).toISOString();
  const workloadId = `cron-workload-${id}`;
  const profileId = `cron-profile-${id}`;
  const planId = `cron-plan-${id}`;
  const planHash = `cron-hash-${id}`;
  const manifest = JSON.stringify({ fixture: id });
  const revisionHash = createHash('sha256').update(manifest).digest('hex');
  const question = 'Describe local Cron schedule recovery';
  const scope = {
    ledger: { workspace_id: 'owner', attempts: 0, accounted_tokens: 0 },
    scope: [{ workload_id: workloadId, revision_hash: revisionHash, profile_id: profileId,
      model: 'oss-20b', execution_question_sha256: createHash('sha256').update(question).digest('hex') }],
  };
  const payload = { revision: 1, revision_hash: revisionHash, adapter_id: 'docs-assistance',
    question, model: 'oss-20b', workload_intent: 'Synthetic schedule recovery',
    acceptance_criteria: ['citation:berth:planning:v1'] };
  db.sqlite.prepare(`INSERT INTO workloads(id,workspace_id,title,adapter_id,revision,manifest_json,created_at)
    VALUES(?,'owner','Cron fixture','docs-assistance',1,?,datetime('now'))`).run(workloadId, manifest);
  db.sqlite.prepare(`INSERT INTO workload_profiles(id,workspace_id,workload_id,revision,version,status,updated_at,revision_hash,model)
    VALUES(?,'owner',?,1,1,'MEASURED',datetime('now'),?,'oss-20b')`).run(profileId, workloadId, revisionHash);
  db.sqlite.prepare(`INSERT INTO verified_plans(id,workspace_id,plan_hash,input_json,result_json,scope_json,state,created_at,expires_at)
    VALUES(?,?,?,'{}','{}',?,'APPROVED',datetime('now'),?)`).run(planId, planWorkspace, planHash, JSON.stringify(scope), expiresAt);
  db.sqlite.prepare(`INSERT INTO schedules(id,workspace_id,workload_id,enabled,interval_minutes,payload_json,next_run_at,
    created_at,consented_at,verified_plan_id,verified_plan_hash,remaining_runs)
    VALUES(?,'owner',?,1,60,?,?,datetime('now'),datetime('now'),?,?,1)`).run(id, workloadId, JSON.stringify(payload), dueAt, planId, planHash);
  return { id, planId, dueAt, payload: { ...payload, workload_id: workloadId } };
}

async function cronTick(workerEnv) {
  const pending = [];
  worker.scheduled({}, workerEnv, { waitUntil(promise) { pending.push(promise); } });
  assert.equal(pending.length, 1);
  await Promise.all(pending);
}

test('Cron lease recovery atomically retains an unresolved attempt and preserves a settled attempt', async () => {
  const db = new SqliteD1();
  try {
    db.seedJob({ fencingToken: 10, leaseModifier: '-1 second' });
    seedOwnerAttempt(db, 'cron-expired-known', 500);
    const result = await settle(db, { id: 'cron-expired-known', state: 'SUCCEEDED', actual_tokens: 240, http_status: 200,
      settlement_source: 'openminion_provider_response' });
    assert.equal(result.response.status, 200);
    db.sqlite.prepare(`INSERT INTO verification_attempts(
      id,workspace_id,model,state,reserved_tokens,started_at,job_id,workload_id,session_id
    ) VALUES('cron-expired-unresolved','owner','oss-20b','RESERVED',1500,datetime('now'),?,'docs-assistance','fixture-session')`).run(jobId);
    const queued = [];
    const workerEnv = { ...env(db), EXECUTIONS: { async send(body) { queued.push(body); } } };
    await cronTick(workerEnv);
    await cronTick(workerEnv);
    const job = db.sqlite.prepare('SELECT state,fencing_token FROM jobs WHERE id=?').get(jobId);
    const pending = db.sqlite.prepare('SELECT state,reserved_tokens,actual_tokens,settlement_source FROM verification_attempts WHERE id=?').get('cron-expired-unresolved');
    const settled = db.sqlite.prepare('SELECT state,reserved_tokens,actual_tokens,settlement_source FROM verification_attempts WHERE id=?').get('cron-expired-known');
    assert.deepEqual({ ...job }, { state: 'UNKNOWN_OUTCOME', fencing_token: 11 });
    assert.deepEqual({ ...pending }, { state: 'UNKNOWN', reserved_tokens: 1500, actual_tokens: null, settlement_source: 'LEASE_EXPIRED_OUTCOME_UNKNOWN' });
    assert.deepEqual({ ...settled }, { state: 'SUCCEEDED', reserved_tokens: 500, actual_tokens: 240, settlement_source: 'openminion_provider_response' });
    assert.deepEqual(queued, []);
  } finally { db.close(); }
});

test('lease recovery rolls back on an attempt write fault and the next Cron tick can recover', async () => {
  const db = new SqliteD1();
  try {
    db.seedJob({ fencingToken: 15, leaseModifier: '-1 second' });
    seedOwnerAttempt(db, 'fault-held-attempt', 800);
    db.sqlite.exec(`CREATE TRIGGER fixture_attempt_fault BEFORE UPDATE ON verification_attempts
      WHEN NEW.id='fault-held-attempt' AND NEW.state='UNKNOWN'
      BEGIN SELECT RAISE(ABORT,'fixture attempt write failed'); END`);
    await assert.rejects(cronTick(env(db)), /fixture attempt write failed/);
    const job = () => db.sqlite.prepare('SELECT state,fencing_token FROM jobs WHERE id=?').get(jobId);
    const attempt = () => db.sqlite.prepare('SELECT state,reserved_tokens,actual_tokens FROM verification_attempts WHERE id=?').get('fault-held-attempt');
    assert.deepEqual({ ...job() }, { state: 'RUNNING', fencing_token: 15 });
    assert.deepEqual({ ...attempt() }, { state: 'RESERVED', reserved_tokens: 800, actual_tokens: null });
    db.sqlite.exec('DROP TRIGGER fixture_attempt_fault');
    await cronTick(env(db));
    assert.deepEqual({ ...job() }, { state: 'UNKNOWN_OUTCOME', fencing_token: 16 });
    assert.deepEqual({ ...attempt() }, { state: 'UNKNOWN', reserved_tokens: 800, actual_tokens: null });
  } finally { db.close(); }
});

test('a missed Cron wake emits one durable approved job, without early or expired jobs', async () => {
  const db = new SqliteD1();
  try {
    const approved = scheduleFixture(db, { id: 'due' });
    scheduleFixture(db, { id: 'future', dueIn: 300 });
    scheduleFixture(db, { id: 'expired', approvalExpiresIn: -10 });
    const queued = [];
    const workerEnv = { ...env(db), EXECUTIONS: { async send(body) { queued.push(body); } } };
    await cronTick(workerEnv);
    await cronTick(workerEnv);
    const rows = db.sqlite.prepare('SELECT id,schedule_id,state,idempotency_key FROM jobs').all();
    assert.equal(rows.length, 1);
    const [job] = rows;
    assert.equal(job.schedule_id, approved.id);
    assert.equal(job.state, 'QUEUED');
    assert.equal(job.idempotency_key, `schedule:${approved.id}:${approved.dueAt}`);
    assert.deepEqual(queued, [{ job_id: job.id }]);
    assert.equal(db.sqlite.prepare("SELECT enabled FROM schedules WHERE id='due'").get().enabled, 0);
    assert.equal(db.sqlite.prepare("SELECT enabled FROM schedules WHERE id='future'").get().enabled, 1);
    assert.equal(db.sqlite.prepare("SELECT enabled FROM schedules WHERE id='expired'").get().enabled, 0);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM verification_attempts').get().n, 0);
  } finally { db.close(); }
});

test('a delayed queue wake requires an active same-workspace plan, even after the one-run schedule is disabled', async () => {
  const db = new SqliteD1();
  const previousFetch = globalThis.fetch;
  const dispatched = [];
  const acknowledgments = [];
  try {
    for (const [key, approval] of Object.entries({
      active: {},
      expired: { approvalExpiresIn: -5 },
      revoked: {},
      foreign: { planWorkspace: otherWorkspace },
    })) {
      const fixture = scheduleFixture(db, { id: key, ...approval });
      db.sqlite.prepare("UPDATE schedules SET enabled=0,remaining_runs=0 WHERE id=?").run(fixture.id);
      if (key === 'revoked') db.sqlite.prepare("UPDATE verified_plans SET state='REVOKED' WHERE id=?").run(fixture.planId);
      db.sqlite.prepare(`INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,created_at,schedule_id,payload_json,revision_hash)
        VALUES(?,'owner','docs-assistance','QUEUED',?,datetime('now'),?,?,?)`)
        .run(key, key, fixture.id, JSON.stringify(fixture.payload), fixture.payload.revision_hash);
    }
    globalThis.fetch = async (url, init) => {
      assert.equal(String(url), 'https://runner.fixture.invalid/internal/execute');
      dispatched.push(JSON.parse(String(init.body)).job_id);
      return new Response(JSON.stringify({ detail: { code: 'FIXTURE_REJECTED' } }), { status: 422 });
    };
    const messages = ['active', 'expired', 'revoked', 'foreign'].map((id) => ({
      id, body: { job_id: id }, attempts: 1, timestamp: new Date(),
      ack() { acknowledgments.push(id); }, retry() { assert.fail(`unexpected retry: ${id}`); },
    }));
    await worker.queue({ queue: 'berth-executions', messages }, { ...env(db), RUNNER_URL: 'https://runner.fixture.invalid' });
    assert.deepEqual(dispatched, ['active']);
    assert.deepEqual(acknowledgments, ['active', 'expired', 'revoked', 'foreign']);
    for (const id of ['expired', 'revoked', 'foreign']) {
      const row = db.sqlite.prepare('SELECT state,error_code,lease_expires_at FROM jobs WHERE id=?').get(id);
      assert.equal(row.state, 'CANCELED');
      assert.equal(row.error_code, 'SCHEDULE_APPROVAL_UNAVAILABLE_BEFORE_DISPATCH');
      assert.equal(row.lease_expires_at, null);
    }
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM verification_attempts').get().n, 0);
  } finally {
    globalThis.fetch = previousFetch;
    db.close();
  }
});

test('expired scheduled approval stops new reservation and replay without releasing the held attempt', async () => {
  const db = new SqliteD1();
  try {
    seedOwnerGrant(db);
    db.seedJob();
    const fixture = scheduleFixture(db, { id: 'reserve-until-expiry' });
    db.sqlite.prepare('UPDATE jobs SET schedule_id=? WHERE id=?').run(fixture.id, jobId);
    const body = { id: 'under-active-plan', model: 'oss-20b', reserve_tokens: 400, job_id: jobId,
      workload_id: fixture.payload.workload_id, session_id: 'fixture-session' };
    const admitted = await reserve(db, body);
    assert.equal(admitted.response.status, 200);
    assert.equal(admitted.body.data.reserved, true);
    db.sqlite.prepare("UPDATE verified_plans SET expires_at=datetime('now','-1 second') WHERE id=?").run(fixture.planId);
    assert.equal((await reserve(db, body)).response.status, 409);
    assert.equal((await reserve(db, { ...body, id: 'after-expiry' })).response.status, 409);
    const attempts = db.sqlite.prepare('SELECT id,state,reserved_tokens,actual_tokens FROM verification_attempts').all();
    assert.equal(attempts.length, 1);
    assert.equal(attempts[0].id, body.id);
    assert.equal(attempts[0].state, 'RESERVED');
    assert.equal(attempts[0].reserved_tokens, 400);
    assert.equal(attempts[0].actual_tokens, null);
    const settlement = await settle(db, { id: body.id, state: 'SUCCEEDED', actual_tokens: 128,
      http_status: 200, provider_request_id: 'synthetic-completed-attempt', actual_model: 'oss-20b',
      provider_latency_ms: 12, settlement_source: 'openminion_provider_response' });
    assert.equal(settlement.response.status, 200, 'an already authorized attempt can still settle from exact evidence');
    const persisted = db.sqlite.prepare('SELECT state,actual_tokens FROM verification_attempts WHERE id=?').get(body.id);
    assert.deepEqual({ ...persisted }, { state: 'SUCCEEDED', actual_tokens: 128 });
  } finally { db.close(); }
});

test('confirmed cancellation stops an undispatched job and its delayed occurrence', async () => {
  const db = new SqliteD1();
  const scheduleId = '66666666-6666-4666-8666-666666666666';
  try {
    db.seedJob();
    db.sqlite.prepare("UPDATE jobs SET state='QUEUED',lease_expires_at=NULL,schedule_id=?,fencing_token=2 WHERE id=?")
      .run(scheduleId, jobId);
    db.sqlite.prepare(`INSERT INTO schedules(
      id,workspace_id,workload_id,enabled,interval_minutes,payload_json,next_run_at,created_at,consented_at,idempotency_key
    ) VALUES(?,'owner','fixture-workload',1,60,'{}',datetime('now','+60 minutes'),datetime('now'),datetime('now'),'cancel-schedule-key')`)
      .run(scheduleId);
    db.sqlite.prepare("INSERT INTO schedule_queue_events(schedule_id,occurrence_at,wake_at,state,created_at) VALUES(?,datetime('now','+60 minutes'),datetime('now','+60 minutes'),'SENT',datetime('now'))")
      .run(scheduleId);

    const canceled = await ownerMutation(db, `/api/v1/jobs/${jobId}/cancel`, { confirmed: true });
    assert.equal(canceled.response.status, 200, JSON.stringify(canceled.body));
    assert.equal(canceled.body.data.state, 'CANCELED');
    assert.equal(canceled.body.data.dispatch_stopped_confirmed, true);
    assert.equal(canceled.body.data.remote_outcome, 'NOT_SENT');
    assert.equal(canceled.body.data.remote_cancel_confirmed, false);
    assert.equal(db.sqlite.prepare('SELECT state,fencing_token FROM jobs WHERE id=?').get(jobId).state, 'CANCELED');
    assert.equal(db.sqlite.prepare('SELECT fencing_token FROM jobs WHERE id=?').get(jobId).fencing_token, 3);
    assert.equal(db.sqlite.prepare('SELECT enabled FROM schedules WHERE id=?').get(scheduleId).enabled, 0);
    assert.equal(db.sqlite.prepare('SELECT state FROM schedule_queue_events WHERE schedule_id=?').get(scheduleId).state, 'CANCELED');

    let dispatched = false;
    let acknowledged = false;
    const previousFetch = globalThis.fetch;
    globalThis.fetch = async () => { dispatched = true; throw new Error('canceled queue event must not dispatch'); };
    try {
      await worker.queue({ queue: 'berth-executions', messages: [{
        id: 'canceled-queue-message', body: { job_id: jobId }, attempts: 1, timestamp: new Date(),
        ack() { acknowledged = true; }, retry() { assert.fail('canceled job should be acknowledged, not retried'); },
      }] }, { ...env(db), RUNNER_URL: 'https://runner.fixture.invalid', RUNNER_TOKEN: runnerToken });
    } finally { globalThis.fetch = previousFetch; }
    assert.equal(dispatched, false);
    assert.equal(acknowledged, true);
  } finally { db.close(); }
});

test('canceling a running job retains uncertainty and fences late completion', async () => {
  const db = new SqliteD1();
  const scheduleId = '77777777-7777-4777-8777-777777777777';
  const queuedJobId = '88888888-8888-4888-8888-888888888888';
  const attemptId = 'cancel-running-attempt-01';
  try {
    db.seedJob();
    db.sqlite.prepare('UPDATE jobs SET schedule_id=?,fencing_token=4 WHERE id=?').run(scheduleId, jobId);
    db.sqlite.prepare(`INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,created_at,payload_json,fencing_token)
      VALUES(? ,?,'docs-assistance','QUEUED','queued-during-revoke',datetime('now'),'{}',1)`)
      .run(queuedJobId, 'owner');
    db.sqlite.prepare(`INSERT INTO schedules(
      id,workspace_id,workload_id,enabled,interval_minutes,payload_json,next_run_at,created_at,consented_at,idempotency_key
    ) VALUES(?,'owner','fixture-workload',1,60,'{}',datetime('now','+60 minutes'),datetime('now'),datetime('now'),'revoke-schedule-key')`)
      .run(scheduleId);
    db.sqlite.prepare("INSERT INTO schedule_queue_events(schedule_id,occurrence_at,wake_at,state,created_at) VALUES(?,datetime('now','+60 minutes'),datetime('now','+60 minutes'),'SENT',datetime('now'))")
      .run(scheduleId);
    seedOwnerAttempt(db, attemptId, 900);

    const canceled = await ownerMutation(db, `/api/v1/jobs/${jobId}/cancel`, { confirmed: true });
    assert.equal(canceled.response.status, 202, JSON.stringify(canceled.body));
    assert.equal(canceled.body.data.state, 'UNKNOWN_OUTCOME');
    assert.equal(canceled.body.data.dispatch_stopped_confirmed, true);
    assert.equal(canceled.body.data.remote_outcome, 'UNKNOWN');
    assert.equal(canceled.body.data.remote_cancel_confirmed, false);
    assert.equal(canceled.body.data.reservation_retained, true);
    const job = db.sqlite.prepare('SELECT state,fencing_token,lease_expires_at FROM jobs WHERE id=?').get(jobId);
    assert.deepEqual({ ...job }, { state: 'UNKNOWN_OUTCOME', fencing_token: 5, lease_expires_at: null });
    const attempt = db.sqlite.prepare('SELECT state,reserved_tokens,actual_tokens FROM verification_attempts WHERE id=?').get(attemptId);
    assert.deepEqual({ ...attempt }, { state: 'UNKNOWN', reserved_tokens: 900, actual_tokens: null });
    assert.equal(db.sqlite.prepare('SELECT enabled FROM schedules WHERE id=?').get(scheduleId).enabled, 0);
    assert.equal(db.sqlite.prepare('SELECT state FROM schedule_queue_events WHERE schedule_id=?').get(scheduleId).state, 'CANCELED');

    // This is the same fenced write used by the queue completion path. A late
    // SDK response cannot overwrite UNKNOWN_OUTCOME after owner cancellation.
    const lateCommit = await db.prepare("UPDATE jobs SET state='SUCCEEDED',output_json='{}' WHERE id=? AND state='RUNNING' AND fencing_token=?")
      .bind(jobId, 4).run();
    assert.equal(lateCommit.meta.changes, 0);
    const lateSettlement = await settle(db, {
      id: attemptId, state: 'SUCCEEDED', actual_tokens: 120,
      http_status: 200, provider_request_id: 'gw-late-cancel-fixture', actual_model: 'oss-20b',
      provider_latency_ms: 1000, settlement_source: 'openminion_provider_response',
    });
    assert.equal(lateSettlement.response.status, 409);
    assert.equal(db.sqlite.prepare('SELECT state,reserved_tokens,actual_tokens FROM verification_attempts WHERE id=?').get(attemptId).state, 'UNKNOWN');
  } finally { db.close(); }
});

test('running job canceled before any reservation cannot authorize a later provider attempt', async () => {
  const db = new SqliteD1();
  try {
    db.seedJob();
    seedOwnerGrant(db);
    const canceled = await ownerMutation(db, `/api/v1/jobs/${jobId}/cancel`, { confirmed: true });
    assert.equal(canceled.response.status, 200, JSON.stringify(canceled.body));
    assert.equal(canceled.body.data.state, 'CANCELED');
    assert.equal(canceled.body.data.remote_outcome, 'NOT_SENT');
    assert.equal(canceled.body.data.dispatch_stopped_confirmed, true);
    assert.equal(canceled.body.data.reservation_retained, false);
    assert.equal(db.sqlite.prepare('SELECT fencing_token FROM jobs WHERE id=?').get(jobId).fencing_token, 8);

    const blocked = await reserve(db, {
      id: 'canceled-before-reserve', model: 'oss-20b', reserve_tokens: 512,
      job_id: jobId, workload_id: 'docs-assistance', session_id: 'cancel-before-reserve',
    });
    assert.equal(blocked.response.status, 409);
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM verification_attempts WHERE job_id=?').get(jobId).n, 0);
    assert.equal(db.sqlite.prepare('SELECT state FROM jobs WHERE id=?').get(jobId).state, 'CANCELED');
  } finally { db.close(); }
});

test('known provider outcomes with missing token usage still report retained token reservations', async () => {
  for (const scenario of ['portal_failure_without_tokens', 'settled_failure_without_tokens']) {
    const db = new SqliteD1();
    const attemptId = `cancel-${scenario}`;
    const providerRequestId = `gw-${scenario}-001`;
    try {
      db.seedJob();
      seedOwnerAttempt(db, attemptId, 640);
      if (scenario === 'portal_failure_without_tokens') {
        db.sqlite.prepare("UPDATE verification_attempts SET state='UNKNOWN',provider_request_id=? WHERE id=?")
          .run(providerRequestId, attemptId);
        db.sqlite.prepare(`INSERT INTO verification_attempt_reconciliations(
          id,attempt_id,provider_request_id,configured_model,provider_outcome,actual_tokens,actual_model,
          provider_latency_ms,evidence_sha256,source,observed_at,recorded_at,actor_workspace_id,envelope_json
        ) VALUES(?,?,?,'oss-20b','FAILED',NULL,'oss-20b',920,?,'OWNER_PORTAL_DETAIL_ATTESTATION',datetime('now'),datetime('now'),'owner','{}')`)
          .run(`${attemptId}-reconciliation`, attemptId, providerRequestId, 'a'.repeat(64));
      } else {
        db.sqlite.prepare("UPDATE verification_attempts SET state='FAILED',http_status=500,provider_request_id=? WHERE id=?")
          .run(providerRequestId, attemptId);
      }

      const canceled = await ownerMutation(db, `/api/v1/jobs/${jobId}/cancel`, { confirmed: true });
      assert.equal(canceled.response.status, 202, JSON.stringify(canceled.body));
      assert.equal(canceled.body.data.remote_outcome, 'SETTLED');
      assert.equal(canceled.body.data.unsettled_reservations, 1);
      assert.equal(canceled.body.data.reservation_retained, true);
      assert.equal(db.sqlite.prepare('SELECT reserved_tokens,actual_tokens FROM verification_attempts WHERE id=?').get(attemptId).reserved_tokens, 640);
      assert.equal(db.sqlite.prepare('SELECT actual_tokens FROM verification_attempts WHERE id=?').get(attemptId).actual_tokens, null);
    } finally { db.close(); }
  }
});

test('concurrent repeated cancellation is idempotent and increments the fence once', async () => {
  const db = new SqliteD1();
  try {
    db.seedJob();
    const results = await Promise.all([
      ownerMutation(db, `/api/v1/jobs/${jobId}/cancel`, { confirmed: true }),
      ownerMutation(db, `/api/v1/jobs/${jobId}/cancel`, { confirmed: true }),
    ]);
    assert.deepEqual(results.map((result) => result.response.status).sort(), [200, 200]);
    assert.ok(results.every((result) => result.body.data.cancel_requested));
    assert.ok(results.every((result) => result.body.data.remote_outcome === 'NOT_SENT'));
    assert.equal(db.sqlite.prepare('SELECT fencing_token FROM jobs WHERE id=?').get(jobId).fencing_token, 8);
  } finally { db.close(); }
});

test('credential revocation atomically stops schedules, cancels queued jobs, and preserves running unknown holds', async () => {
  const db = new SqliteD1();
  const queuedJobId = '99999999-9999-4999-8999-999999999999';
  const scheduleId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const attemptId = 'revoke-running-attempt-01';
  try {
    db.seedJob({ workspaceId: tenantWorkspace });
    db.sqlite.prepare(`INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,created_at,payload_json,fencing_token)
      VALUES(?,?,'docs-assistance','QUEUED','queued-for-revocation',datetime('now'),'{}',1)`)
      .run(queuedJobId, tenantWorkspace);
    db.sqlite.prepare(`INSERT INTO schedules(
      id,workspace_id,workload_id,enabled,interval_minutes,payload_json,next_run_at,created_at,consented_at,idempotency_key
    ) VALUES(?,?, 'fixture-workload',1,60,'{}',datetime('now','+60 minutes'),datetime('now'),datetime('now'),'revoke-credential-schedule')`)
      .run(scheduleId, tenantWorkspace);
    db.sqlite.prepare("INSERT INTO schedule_queue_events(schedule_id,occurrence_at,wake_at,state,created_at) VALUES(?,datetime('now','+60 minutes'),datetime('now','+60 minutes'),'SENT',datetime('now'))")
      .run(scheduleId);
    const reservation = await reserve(db, {
      id: attemptId, workspace_id: tenantWorkspace, model: 'oss-20b', reserve_tokens: 700,
      job_id: jobId, workload_id: 'docs-assistance', session_id: 'revoke-session',
    });
    assert.equal(reservation.response.status, 200, JSON.stringify(reservation.body));

    const revoked = await ownerMutation(db, `/api/v1/workspaces/${tenantWorkspace}/credentials/cortensor/revoke`, {});
    assert.equal(revoked.response.status, 200, JSON.stringify(revoked.body));
    assert.equal(revoked.body.data.revoked, true);
    assert.equal(revoked.body.data.pending_jobs_canceled, true);
    assert.equal(revoked.body.data.running_jobs, 'UNKNOWN_OUTCOME');
    assert.equal(revoked.body.data.schedules_stopped, true);
    assert.equal(revoked.body.data.remote_execution_cancel_confirmed, false);
    assert.equal(db.sqlite.prepare('SELECT state,fencing_token FROM jobs WHERE id=?').get(jobId).state, 'UNKNOWN_OUTCOME');
    assert.equal(db.sqlite.prepare('SELECT state FROM jobs WHERE id=?').get(queuedJobId).state, 'CANCELED');
    assert.equal(db.sqlite.prepare('SELECT enabled,revoked_at,ciphertext_b64 FROM workspace_cortensor_credentials WHERE workspace_id=?').get(tenantWorkspace).enabled, 0);
    assert.equal(db.sqlite.prepare('SELECT enabled FROM workspace_execution_budgets WHERE workspace_id=?').get(tenantWorkspace).enabled, 0);
    assert.equal(db.sqlite.prepare('SELECT enabled,withdrawn_at FROM schedules WHERE id=?').get(scheduleId).enabled, 0);
    assert.equal(db.sqlite.prepare('SELECT state FROM schedule_queue_events WHERE schedule_id=?').get(scheduleId).state, 'CANCELED');
    assert.deepEqual({ ...db.sqlite.prepare('SELECT state,reserved_tokens,actual_tokens FROM verification_attempts WHERE id=?').get(attemptId) }, {
      state: 'UNKNOWN', reserved_tokens: 700, actual_tokens: null,
    });
    const late = await settle(db, {
      id: attemptId, workspace_id: tenantWorkspace, state: 'SUCCEEDED', actual_tokens: 80,
      http_status: 200, provider_request_id: 'gw-late-revocation-fixture', actual_model: 'oss-20b',
      provider_latency_ms: 900, settlement_source: 'openminion_provider_response',
    });
    assert.equal(late.response.status, 409);
    assert.deepEqual({ ...db.sqlite.prepare('SELECT state,reserved_tokens,actual_tokens FROM verification_attempts WHERE id=?').get(attemptId) }, {
      state: 'UNKNOWN', reserved_tokens: 700, actual_tokens: null,
    });
  } finally { db.close(); }
});
