import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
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
  };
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
  let acknowledged = false;
  let retried = false;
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
        id: 'queue-message-fixture',
        body: { job_id: queuedJobId },
        attempts: 1,
        timestamp: new Date(),
        ack() { acknowledged = true; },
        retry() { retried = true; },
      }],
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
  assert.equal(acknowledged, true);
  assert.equal(retried, false);
});
